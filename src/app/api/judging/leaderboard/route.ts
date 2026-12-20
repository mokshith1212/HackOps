import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireApiSession } from "@/lib/auth";
import { computeLeaderboard } from "@/lib/scoring";
import { z } from "zod";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("PUBLISH"),
    eventId: z.string().min(1),
    publish: z.boolean(),
  }),
  z.object({
    action: z.literal("REVIEW_TIE"),
    eventId: z.string().min(1),
    teamId: z.string().min(1),
    note: z.string().min(3).max(500),
    manualRankOffset: z.coerce.number().int().min(-10).max(10).default(0),
  }),
]);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId");
  if (!eventId) return NextResponse.json({ error: "eventId is required" }, { status: 400 });

  const session = await getSession();
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

  const isOrganizer = session?.role === "ORGANIZER" && event.organizerId === session.userId;
  if (!isOrganizer && !event.leaderboardPublished) {
    return NextResponse.json({
      published: false,
      entries: [],
      message: "Final leaderboard has not been published by the organizer yet.",
    });
  }

  const [teams, scores] = await Promise.all([
    prisma.team.findMany({
      where: { eventId },
      include: {
        track: { select: { name: true, colorHex: true } },
        submission: { select: { title: true } },
      },
    }),
    prisma.score.findMany({
      where: { eventId },
      include: {
        judge: { select: { id: true, name: true } },
      },
    }),
  ]);

  const result = computeLeaderboard(
    teams,
    scores.map((s) => ({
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

  // Public/non-organizer view strips individual judge notes
  const safeEntries = isOrganizer
    ? result.entries
    : result.entries.map((e) => ({
        ...e,
        judgeBreakdowns: [],
      }));

  return NextResponse.json({
    published: event.leaderboardPublished,
    publishedAt: event.leaderboardPublishedAt,
    eventTitle: event.title,
    methodology: "Z-score normalization per judge across submitted evaluations; raw scores remain immutable.",
    ...result,
    entries: safeEntries,
  });
}

export async function POST(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid leaderboard action" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const event = await prisma.event.findUnique({ where: { id: d.eventId } });
    if (!event || event.organizerId !== session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    if (d.action === "PUBLISH") {
      const updated = await prisma.event.update({
        where: { id: d.eventId },
        data: {
          leaderboardPublished: d.publish,
          leaderboardPublishedAt: d.publish ? new Date() : null,
        },
        select: { id: true, leaderboardPublished: true, leaderboardPublishedAt: true },
      });
      return NextResponse.json(updated);
    }

    const updatedTeam = await prisma.team.update({
      where: { id: d.teamId },
      data: {
        tieReviewed: true,
        organizerReviewNote: d.note.trim(),
        manualRankOffset: d.manualRankOffset,
      },
      select: { id: true, name: true, tieReviewed: true, organizerReviewNote: true, manualRankOffset: true },
    });
    return NextResponse.json(updatedTeam);
  } catch (err) {
    console.error("Leaderboard action error:", err);
    return NextResponse.json({ error: "Failed to update leaderboard" }, { status: 500 });
  }
}
