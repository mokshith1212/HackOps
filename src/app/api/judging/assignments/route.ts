import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { z } from "zod";

const assignSchema = z.object({
  eventId: z.string().min(1),
  judgeId: z.string().min(1),
  teamId: z.string().min(1),
});

export async function GET(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER", "JUDGE"]);
  if (error) return error;

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId");
  if (!eventId) return NextResponse.json({ error: "eventId is required" }, { status: 400 });

  const assignments = await prisma.judgeAssignment.findMany({
    where: {
      eventId,
      ...(session.role === "JUDGE" ? { judgeId: session.userId } : {}),
    },
    include: {
      judge: { select: { id: true, name: true, email: true, organization: true } },
      team: {
        select: {
          id: true,
          name: true,
          tableNumber: true,
          track: { select: { name: true, colorHex: true } },
          submission: { select: { id: true, title: true } },
        },
      },
    },
    orderBy: { assignedAt: "asc" },
  });

  const judges =
    session.role === "ORGANIZER"
      ? await prisma.user.findMany({
          where: { role: "JUDGE" },
          select: { id: true, name: true, email: true, organization: true, title: true },
          orderBy: { name: "asc" },
        })
      : [];

  return NextResponse.json({ assignments, judges });
}

export async function POST(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid assignment payload" }, { status: 400 });
    }

    const { eventId, judgeId, teamId } = parsed.data;
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event || event.organizerId !== session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const created = await prisma.judgeAssignment.upsert({
      where: { judgeId_teamId: { judgeId, teamId } },
      update: {},
      create: { eventId, judgeId, teamId },
      include: {
        judge: { select: { id: true, name: true } },
        team: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("Assign judge error:", err);
    return NextResponse.json({ error: "Failed to assign judge" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  const existing = await prisma.judgeAssignment.findUnique({
    where: { id },
    include: { event: true },
  });
  if (!existing || existing.event.organizerId !== session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  await prisma.judgeAssignment.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
