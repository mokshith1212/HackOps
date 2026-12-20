import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { safeJsonArray } from "@/lib/utils";
import { emitLiveEvent } from "@/lib/events-bus";
import { z } from "zod";

const availSchema = z.object({
  eventId: z.string().min(1),
  isAvailable: z.boolean(),
  specialtyTracks: z.array(z.string()).default([]),
  location: z.string().max(100).optional(),
  statusNote: z.string().max(240).optional(),
});

export async function GET(req: Request) {
  const { error } = await requireApiSession();
  if (error) return error;

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId") ?? undefined;

  const items = await prisma.mentorAvailability.findMany({
    where: eventId ? { eventId } : undefined,
    include: {
      mentor: { select: { id: true, name: true, organization: true, title: true } },
    },
    orderBy: { isAvailable: "desc" },
  });

  return NextResponse.json(
    items.map((item) => ({
      ...item,
      specialtyTracks: safeJsonArray(item.specialtyTracks),
    }))
  );
}

export async function PUT(req: Request) {
  const { session, error } = await requireApiSession(["MENTOR", "ORGANIZER"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = availSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid availability update" }, { status: 400 });
    }

    const d = parsed.data;
    const saved = await prisma.mentorAvailability.upsert({
      where: {
        eventId_mentorId: { eventId: d.eventId, mentorId: session.userId },
      },
      update: {
        isAvailable: d.isAvailable,
        specialtyTracks: JSON.stringify(d.specialtyTracks),
        location: d.location?.trim() || null,
        statusNote: d.statusNote?.trim() || null,
      },
      create: {
        eventId: d.eventId,
        mentorId: session.userId,
        isAvailable: d.isAvailable,
        specialtyTracks: JSON.stringify(d.specialtyTracks),
        location: d.location?.trim() || null,
        statusNote: d.statusNote?.trim() || null,
      },
    });

    emitLiveEvent({
      type: "availability:updated",
      eventId: d.eventId,
      data: { mentorId: session.userId, isAvailable: d.isAvailable },
    });

    return NextResponse.json({
      ...saved,
      specialtyTracks: safeJsonArray(saved.specialtyTracks),
    });
  } catch (err) {
    console.error("Update availability error:", err);
    return NextResponse.json({ error: "Failed to save availability" }, { status: 500 });
  }
}
