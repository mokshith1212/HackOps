import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { createTicketSchema } from "@/lib/validators";
import { emitLiveEvent } from "@/lib/events-bus";

export async function GET(req: Request) {
  const { session, error } = await requireApiSession();
  if (error) return error;

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId") ?? undefined;
  const trackId = url.searchParams.get("trackId") ?? undefined;
  const status = url.searchParams.get("status") ?? undefined;
  const mineOnly = url.searchParams.get("mine") === "true";

  const where: Record<string, unknown> = {};
  if (eventId) where.eventId = eventId;
  if (trackId) where.trackId = trackId;
  if (status) where.status = status;

  if (session.role === "PARTICIPANT") {
    // Participants see their own tickets or their team's tickets
    const memberships = await prisma.teamMember.findMany({
      where: { userId: session.userId },
      select: { teamId: true },
    });
    const teamIds = memberships.map((m) => m.teamId);
    where.OR = [
      { createdById: session.userId },
      ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
    ];
  } else if (session.role === "MENTOR" && mineOnly) {
    where.claimedById = session.userId;
  }

  const tickets = await prisma.mentorTicket.findMany({
    where,
    include: {
      track: { select: { id: true, name: true, colorHex: true } },
      team: { select: { id: true, name: true, tableNumber: true } },
      createdBy: { select: { id: true, name: true } },
      claimedBy: { select: { id: true, name: true, organization: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  // Compute average waiting time across claimed/resolved tickets
  const waitedMinutes = tickets
    .filter((t) => t.claimedAt)
    .map((t) => (t.claimedAt!.getTime() - t.createdAt.getTime()) / 60000);
  const avgWaitMinutes =
    waitedMinutes.length > 0
      ? Math.round((waitedMinutes.reduce((a, b) => a + b, 0) / waitedMinutes.length) * 10) / 10
      : 0;

  return NextResponse.json({
    tickets,
    stats: {
      pending: tickets.filter((t) => t.status === "PENDING").length,
      claimed: tickets.filter((t) => t.status === "CLAIMED").length,
      inProgress: tickets.filter((t) => t.status === "IN_PROGRESS").length,
      resolved: tickets.filter((t) => t.status === "RESOLVED").length,
      avgWaitMinutes,
    },
  });
}

export async function POST(req: Request) {
  const { session, error } = await requireApiSession(["PARTICIPANT"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = createTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid mentor request" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    // Resolve user's team if not passed explicitly
    let teamId = d.teamId ?? null;
    if (!teamId) {
      const member = await prisma.teamMember.findFirst({
        where: { userId: session.userId, team: { eventId: d.eventId } },
        select: { teamId: true },
      });
      teamId = member?.teamId ?? null;
    }

    const ticket = await prisma.mentorTicket.create({
      data: {
        eventId: d.eventId,
        teamId,
        trackId: d.trackId || null,
        createdById: session.userId,
        tableNumber: d.tableNumber.trim(),
        title: d.title.trim(),
        description: d.description.trim(),
        priority: d.priority,
        status: "PENDING",
      },
      include: {
        track: { select: { id: true, name: true, colorHex: true } },
        team: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    emitLiveEvent({
      type: "ticket:updated",
      eventId: d.eventId,
      data: { ticketId: ticket.id, status: ticket.status, action: "CREATED" },
    });

    return NextResponse.json(ticket, { status: 201 });
  } catch (err) {
    console.error("Create ticket error:", err);
    return NextResponse.json({ error: "Failed to submit mentor request" }, { status: 500 });
  }
}
