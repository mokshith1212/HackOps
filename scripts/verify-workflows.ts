import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { computeLeaderboard, calculateWeightedTotal } from "../src/lib/scoring";
import { decryptQrToken, encryptQrToken, hashQrToken } from "../src/lib/crypto";

const prisma = new PrismaClient();

async function main() {
  console.log("Running HackOps workflow & invariant verification...");

  // 1. QR Encryption & Hashing invariant
  const secretToken = "hkop_test_token_123456";
  const sealed = encryptQrToken(secretToken);
  assert.notEqual(sealed, secretToken, "Encrypted token must differ from raw token");
  assert.equal(decryptQrToken(sealed), secretToken, "Decrypted token must match original");
  assert.equal(hashQrToken(secretToken).length, 64, "SHA-256 hash must be 64 hex chars");
  console.log("  [PASS] QR encryption & SHA-256 hashing roundtrip");

  // 2. Database seed & entity integrity
  const event = await prisma.event.findUnique({
    where: { slug: "meridian-hack-2026" },
    include: {
      tracks: true,
      registrations: true,
      teams: { include: { track: true, submission: true } },
      scores: { include: { judge: true } },
      sponsors: true,
      budgetItems: true,
    },
  });
  assert.ok(event, "Primary seeded event must exist");
  assert.ok(event.registrations.length >= 10, "Should have seeded registrations");
  assert.ok(event.teams.length >= 4, "Should have seeded teams");
  assert.ok(event.tracks.length === 4, "Should have 4 tracks");
  console.log("  [PASS] Seeded relational entities verified");

  // 3. Unique QR redemption constraint check (duplicate blocked)
  const existingCheckIn = await prisma.checkIn.findFirst({ where: { eventId: event.id } });
  assert.ok(existingCheckIn, "Seeded check-in must exist");
  let duplicateBlocked = false;
  try {
    await prisma.checkIn.create({
      data: {
        registrationId: existingCheckIn.registrationId,
        eventId: existingCheckIn.eventId,
        type: existingCheckIn.type,
        scannedById: existingCheckIn.scannedById,
      },
    });
  } catch {
    duplicateBlocked = true;
  }
  assert.equal(duplicateBlocked, true, "Duplicate check-in entitlement must be rejected by DB unique constraint");
  console.log("  [PASS] Duplicate QR entitlement blocked by unique constraint");

  // 4. Atomic Mentor Ticket Claim race-condition simulation
  const pendingTicket = await prisma.mentorTicket.findFirst({
    where: { eventId: event.id, status: "PENDING" },
  });
  const mentors = await prisma.user.findMany({ where: { role: "MENTOR" }, take: 2 });
  assert.ok(pendingTicket && mentors.length === 2, "Need pending ticket & 2 mentors");

  const claimResults = await Promise.all([
    prisma.mentorTicket.updateMany({
      where: { id: pendingTicket.id, status: "PENDING", claimedById: null },
      data: { status: "CLAIMED", claimedById: mentors[0].id, claimedAt: new Date() },
    }),
    prisma.mentorTicket.updateMany({
      where: { id: pendingTicket.id, status: "PENDING", claimedById: null },
      data: { status: "CLAIMED", claimedById: mentors[1].id, claimedAt: new Date() },
    }),
  ]);
  const totalWinners = claimResults.reduce((s, r) => s + r.count, 0);
  assert.equal(totalWinners, 1, "Exactly one mentor must win concurrent ticket claim");
  // Restore ticket to PENDING for clean demo state
  await prisma.mentorTicket.update({
    where: { id: pendingTicket.id },
    data: { status: "PENDING", claimedById: null, claimedAt: null },
  });
  console.log("  [PASS] Atomic mentor ticket claim prevents double-claiming");

  // 5. Weighted scoring, z-score normalization & tie detection
  const total = calculateWeightedTotal(
    [
      { id: "a", weight: 30, maxScore: 10 },
      { id: "b", weight: 30, maxScore: 10 },
      { id: "c", weight: 20, maxScore: 10 },
      { id: "d", weight: 20, maxScore: 10 },
    ],
    { a: 8, b: 9, c: 7, d: 10 }
  );
  assert.equal(total, 85, "Weighted score should equal 85.00");

  const lb = computeLeaderboard(
    event.teams,
    event.scores.map((s) => ({
      id: s.id,
      judgeId: s.judgeId,
      judgeName: s.judge.name,
      teamId: s.teamId,
      weightedTotal: s.weightedTotal,
      status: s.status,
      criterionScoresJson: s.criterionScoresJson,
      notes: s.notes,
      submittedAt: s.submittedAt,
    }))
  );
  assert.ok(lb.tiedCount >= 2, `Expected seeded tie between top teams, got tiedCount=${lb.tiedCount}`);
  console.log(`  [PASS] Z-score normalization & tie detection verified (${lb.tiedCount} teams tied)`);

  // 6. Financial reconciliation
  const income = event.sponsors
    .filter((s) => s.status === "CONFIRMED")
    .reduce((sum, s) => sum + s.amount, 0);
  const spend = event.budgetItems
    .filter((b) => b.type === "EXPENSE")
    .reduce((sum, b) => sum + b.amount, 0);
  assert.equal(income, 38000, "Confirmed sponsor income should be $38,000");
  assert.equal(spend, 33450, "Recorded expenses should be $33,450");
  console.log("  [PASS] Sponsor & budget reconciliation verified ($4,550 remaining)");

  console.log("\nAll HackOps core workflow invariants passed.");
}

main()
  .catch((err) => {
    console.error("Verification failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
