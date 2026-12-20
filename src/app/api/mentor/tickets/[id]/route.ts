import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { updateTicketSchema } from "@/lib/validators";
import { emitLiveEvent } from "@/lib/events-bus";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireApiSession(["MENTOR", "ORGANIZER", "PARTICIPANT"]);
  if (error) return error;

  const { id } = await context.params;
  try {
    const body = await req.json();
    const parsed = updateTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid ticket action" },
        { status: 400 }
      );
    }

    const { action, feedbackNotes } = parsed.data;

    const existing = await prisma.mentorTicket.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

    // Participants can only cancel their own pending tickets
    if (session.role === "PARTICIPANT") {
      if (action !== "CANCEL" || existing.createdById !== session.userId) {
        return NextResponse.json({ error: "You can only cancel your own tickets" }, { status: 403 });
      }
      if (existing.status === "RESOLVED") {
        return NextResponse.json({ error: "Resolved tickets cannot be cancelled" }, { status: 400 });
      }
      const cancelled = await prisma.mentorTicket.update({
        where: { id },
        data: { status: "CANCELLED" },
      });
      emitLiveEvent({ type: "ticket:updated", eventId: existing.eventId, data: { ticketId: id, status: "CANCELLED" } });
      return NextResponse.json(cancelled);
    }

    // Atomic CLAIM to strictly prevent race conditions where two mentors claim simultaneously
    if (action === "CLAIM") {
      const claimResult = await prisma.$transaction(async (tx) => {
        const res = await tx.mentorTicket.updateMany({
          where: {
            id,
            status: "PENDING",
            claimedById: null,
          },
          data: {
            status: "CLAIMED",
            claimedById: session.userId,
            claimedAt: new Date(),
          },
        });
        if (res.count === 0) {
          return null;
        }
        return tx.mentorTicket.findUnique({
          where: { id },
          include: {
            track: true,
            team: { select: { id: true, name: true } },
            claimedBy: { select: { id: true, name: true } },
          },
        });
      });

      if (!claimResult) {
        return NextResponse.json(
          { error: "This ticket has already been claimed by another mentor." },
          { status: 409 }
        );
      }

      emitLiveEvent({
        type: "ticket:updated",
        eventId: existing.eventId,
        data: { ticketId: id, status: "CLAIMED", claimedBy: session.name },
      });
      return NextResponse.json(claimResult);
    }

    // Only the assigned mentor or an organizer can progress/resolve/reopen
    if (
      session.role === "MENTOR" &&
      existing.claimedById &&
      existing.claimedById !== session.userId
    ) {
      return NextResponse.json(
        { error: "Only the assigned mentor can update this ticket" },
        { status: 403 }
      );
    }

    let data: Record<string, unknown> = {};
    if (action === "START") {
      if (!["CLAIMED", "PENDING"].includes(existing.status)) {
        return NextResponse.json({ error: "Ticket cannot move to In Progress from its current state" }, { status: 400 });
      }
      data = {
        status: "IN_PROGRESS",
        claimedById: existing.claimedById ?? session.userId,
        claimedAt: existing.claimedAt ?? new Date(),
        startedAt: new Date(),
      };
    } else if (action === "RESOLVE") {
      if (existing.status === "RESOLVED") {
        return NextResponse.json({ error: "Ticket is already resolved" }, { status: 400 });
      }
      data = {
        status: "RESOLVED",
        claimedById: existing.claimedById ?? session.userId,
        claimedAt: existing.claimedAt ?? new Date(),
        resolvedAt: new Date(),
        ...(feedbackNotes !== undefined && { feedbackNotes: feedbackNotes.trim() || null }),
      };
    } else if (action === "CANCEL") {
      data = { status: "CANCELLED" };
    } else if (action === "REOPEN") {
      data = { status: "PENDING", claimedById: null, claimedAt: null, startedAt: null, resolvedAt: null };
    }

    const updated = await prisma.mentorTicket.update({
      where: { id },
      data,
      include: {
        track: true,
        team: { select: { id: true, name: true } },
        claimedBy: { select: { id: true, name: true } },
      },
    });

    emitLiveEvent({
      type: "ticket:updated",
      eventId: existing.eventId,
      data: { ticketId: id, status: updated.status },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("Update ticket error:", err);
    return NextResponse.json({ error: "Failed to update mentor ticket" }, { status: 500 });
  }
}
