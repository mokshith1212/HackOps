import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { hashQrToken } from "@/lib/crypto";
import { checkInScanSchema } from "@/lib/validators";
import { emitLiveEvent } from "@/lib/events-bus";
import { CHECK_IN_TYPES } from "@/lib/constants";

export async function POST(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = checkInScanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid scan payload" },
        { status: 400 }
      );
    }

    const { token, eventId, type, notes } = parsed.data;
    const trimmed = token.trim();

    // Verify organizer owns this event
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event || event.organizerId !== session.userId) {
      return NextResponse.json({ error: "Event not found or unauthorized" }, { status: 403 });
    }

    const typeLabel = CHECK_IN_TYPES.find((t) => t.value === type)?.label ?? type;

    // Atomic transaction: look up by secret QR hash OR visible human passCode (never returning raw token)
    const tokenHash = hashQrToken(trimmed);

    const outcome = await prisma.$transaction(async (tx) => {
      const registration = await tx.registration.findFirst({
        where: {
          OR: [{ qrTokenHash: tokenHash }, { passCode: trimmed.toUpperCase() }],
        },
        include: {
          user: { select: { id: true, name: true, email: true, organization: true } },
          event: { select: { id: true, title: true } },
        },
      });

      if (!registration) {
        return { kind: "NOT_FOUND" as const };
      }

      if (registration.eventId !== eventId) {
        return {
          kind: "WRONG_EVENT" as const,
          participantName: registration.user.name,
          otherEvent: registration.event.title,
        };
      }

      if (registration.status === "CANCELLED") {
        return { kind: "CANCELLED" as const, participantName: registration.user.name };
      }

      // Check existing redemption inside the same transaction
      const existing = await tx.checkIn.findUnique({
        where: {
          registrationId_type: {
            registrationId: registration.id,
            type,
          },
        },
      });

      if (existing) {
        return {
          kind: "DUPLICATE" as const,
          participantName: registration.user.name,
          passCode: registration.passCode,
          redeemedAt: existing.scannedAt,
        };
      }

      const record = await tx.checkIn.create({
        data: {
          registrationId: registration.id,
          eventId,
          type,
          scannedById: session.userId,
          notes: notes?.trim() || null,
        },
      });

      const [totalRegistered, checkedInCount, entitlementCount] = await Promise.all([
        tx.registration.count({ where: { eventId, status: { not: "CANCELLED" } } }),
        tx.checkIn.count({ where: { eventId, type: "CHECK_IN" } }),
        tx.checkIn.count({ where: { eventId, type } }),
      ]);

      return {
        kind: "SUCCESS" as const,
        checkIn: record,
        participant: registration.user,
        passCode: registration.passCode,
        dietaryNotes: registration.dietaryNotes,
        tshirtSize: registration.tshirtSize,
        counters: {
          totalRegistered,
          checkedInCount,
          entitlementCount,
        },
      };
    });

    if (outcome.kind === "NOT_FOUND") {
      return NextResponse.json(
        { status: "INVALID", message: "Unrecognized QR pass or pass code." },
        { status: 404 }
      );
    }

    if (outcome.kind === "WRONG_EVENT") {
      return NextResponse.json(
        {
          status: "WRONG_EVENT",
          message: `${outcome.participantName}'s pass is registered for "${outcome.otherEvent}", not this event.`,
        },
        { status: 400 }
      );
    }

    if (outcome.kind === "CANCELLED") {
      return NextResponse.json(
        { status: "INVALID", message: `${outcome.participantName}'s registration is cancelled.` },
        { status: 400 }
      );
    }

    if (outcome.kind === "DUPLICATE") {
      return NextResponse.json(
        {
          status: "DUPLICATE",
          message: `${typeLabel} already redeemed by ${outcome.participantName}.`,
          participantName: outcome.participantName,
          passCode: outcome.passCode,
          redeemedAt: outcome.redeemedAt,
        },
        { status: 409 }
      );
    }

    emitLiveEvent({
      type: "checkin:recorded",
      eventId,
      data: {
        type,
        participantName: outcome.participant.name,
        checkedInCount: outcome.counters.checkedInCount,
      },
    });

    return NextResponse.json({
      status: "VERIFIED",
      message: `${typeLabel} verified for ${outcome.participant.name}.`,
      participant: outcome.participant,
      passCode: outcome.passCode,
      dietaryNotes: outcome.dietaryNotes,
      tshirtSize: outcome.tshirtSize,
      scannedAt: outcome.checkIn.scannedAt,
      counters: outcome.counters,
    });
  } catch (err) {
    // Handle unique constraint race condition explicitly
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(
        { status: "DUPLICATE", message: "Duplicate scan blocked — this entitlement was just redeemed." },
        { status: 409 }
      );
    }
    console.error("Check-in scan error:", err);
    return NextResponse.json({ error: "Failed to process check-in scan" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId");
  if (!eventId) {
    return NextResponse.json({ error: "eventId is required" }, { status: 400 });
  }

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event || event.organizerId !== session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const [totalRegistered, countsByType, recentScans] = await Promise.all([
    prisma.registration.count({ where: { eventId, status: { not: "CANCELLED" } } }),
    prisma.checkIn.groupBy({
      by: ["type"],
      where: { eventId },
      _count: { _all: true },
    }),
    prisma.checkIn.findMany({
      where: { eventId },
      include: {
        registration: {
          select: {
            passCode: true,
            user: { select: { name: true, organization: true } },
          },
        },
        scannedBy: { select: { name: true } },
      },
      orderBy: { scannedAt: "desc" },
      take: 25,
    }),
  ]);

  const countsMap: Record<string, number> = {};
  for (const row of countsByType) {
    countsMap[row.type] = row._count._all;
  }

  return NextResponse.json({
    totalRegistered,
    counts: countsMap,
    recentScans: recentScans.map((s) => ({
      id: s.id,
      type: s.type,
      scannedAt: s.scannedAt,
      passCode: s.registration.passCode,
      participantName: s.registration.user.name,
      organization: s.registration.user.organization,
      scannedBy: s.scannedBy.name,
    })),
  });
}
