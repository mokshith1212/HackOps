import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { z } from "zod";

const patchEventSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  tagline: z.string().min(5).max(200).optional(),
  description: z.string().min(10).max(4000).optional(),
  venue: z.string().min(2).max(200).optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  registrationDeadline: z.string().optional(),
  submissionDeadline: z.string().optional(),
  maxTeamSize: z.coerce.number().int().min(1).max(10).optional(),
  maxParticipants: z.coerce.number().int().min(10).max(10000).optional(),
  status: z.enum(["DRAFT", "REGISTRATION_OPEN", "LIVE", "JUDGING", "COMPLETED"]).optional(),
  newTrack: z
    .object({
      name: z.string().min(2).max(60),
      description: z.string().max(300).default(""),
      colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#C2592B"),
    })
    .optional(),
  deleteTrackId: z.string().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const event = await prisma.event.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: {
      tracks: { orderBy: { createdAt: "asc" } },
      organizer: { select: { id: true, name: true, organization: true } },
      rubric: { include: { criteria: { orderBy: { sortOrder: "asc" } } } },
      _count: {
        select: { registrations: true, teams: true, submissions: true, checkIns: true },
      },
    },
  });

  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });
  return NextResponse.json(event);
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Event not found" }, { status: 404 });
  if (existing.organizerId !== session.userId) {
    return NextResponse.json({ error: "Only the event organizer can edit this event" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = patchEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid event update" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.newTrack) {
      await prisma.eventTrack.create({
        data: {
          eventId: id,
          name: d.newTrack.name.trim(),
          description: d.newTrack.description.trim(),
          colorHex: d.newTrack.colorHex,
        },
      });
    }
    if (d.deleteTrackId) {
      await prisma.eventTrack.deleteMany({
        where: { id: d.deleteTrackId, eventId: id },
      });
    }

    const updated = await prisma.event.update({
      where: { id },
      data: {
        ...(d.title !== undefined && { title: d.title.trim() }),
        ...(d.tagline !== undefined && { tagline: d.tagline.trim() }),
        ...(d.description !== undefined && { description: d.description.trim() }),
        ...(d.venue !== undefined && { venue: d.venue.trim() }),
        ...(d.startsAt !== undefined && { startsAt: new Date(d.startsAt) }),
        ...(d.endsAt !== undefined && { endsAt: new Date(d.endsAt) }),
        ...(d.registrationDeadline !== undefined && { registrationDeadline: new Date(d.registrationDeadline) }),
        ...(d.submissionDeadline !== undefined && { submissionDeadline: new Date(d.submissionDeadline) }),
        ...(d.maxTeamSize !== undefined && { maxTeamSize: d.maxTeamSize }),
        ...(d.maxParticipants !== undefined && { maxParticipants: d.maxParticipants }),
        ...(d.status !== undefined && { status: d.status }),
      },
      include: { tracks: { orderBy: { createdAt: "asc" } } },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("Update event error:", err);
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Event not found" }, { status: 404 });
  if (existing.organizerId !== session.userId) {
    return NextResponse.json({ error: "Not authorized to delete this event" }, { status: 403 });
  }

  await prisma.event.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
