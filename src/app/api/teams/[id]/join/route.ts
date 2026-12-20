import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { z } from "zod";

const joinBodySchema = z.object({
  message: z.string().max(400).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireApiSession(["PARTICIPANT"]);
  if (error) return error;

  const { id: teamId } = await context.params;
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = joinBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid join request message" }, { status: 400 });
    }

    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        event: { select: { id: true, maxTeamSize: true } },
        _count: { select: { members: true } },
      },
    });
    if (!team) return NextResponse.json({ error: "Team not found" }, { status: 404 });

    if (!team.recruiting) {
      return NextResponse.json({ error: "This team is not currently recruiting" }, { status: 400 });
    }

    if (team._count.members >= team.event.maxTeamSize) {
      return NextResponse.json({ error: "This team is already full" }, { status: 400 });
    }

    const reg = await prisma.registration.findUnique({
      where: { userId_eventId: { userId: session.userId, eventId: team.eventId } },
    });
    if (!reg) {
      return NextResponse.json({ error: "Register for the event before requesting to join a team" }, { status: 400 });
    }

    const existingMembership = await prisma.teamMember.findFirst({
      where: { userId: session.userId, team: { eventId: team.eventId } },
      include: { team: { select: { name: true } } },
    });
    if (existingMembership) {
      return NextResponse.json(
        { error: `You are already in team "${existingMembership.team.name}"` },
        { status: 409 }
      );
    }

    const existingReq = await prisma.joinRequest.findUnique({
      where: { teamId_userId: { teamId, userId: session.userId } },
    });
    if (existingReq && existingReq.status === "PENDING") {
      return NextResponse.json({ error: "You already have a pending request for this team" }, { status: 409 });
    }

    const requestRecord = existingReq
      ? await prisma.joinRequest.update({
          where: { id: existingReq.id },
          data: { status: "PENDING", message: parsed.data.message?.trim() || null, respondedAt: null },
        })
      : await prisma.joinRequest.create({
          data: {
            teamId,
            userId: session.userId,
            message: parsed.data.message?.trim() || null,
            status: "PENDING",
          },
        });

    return NextResponse.json(requestRecord, { status: 201 });
  } catch (err) {
    console.error("Join request error:", err);
    return NextResponse.json({ error: "Failed to send join request" }, { status: 500 });
  }
}
