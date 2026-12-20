import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { respondJoinRequestSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireApiSession(["PARTICIPANT", "ORGANIZER"]);
  if (error) return error;

  const { id } = await context.params;
  try {
    const body = await req.json();
    const parsed = respondJoinRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const jr = await tx.joinRequest.findUnique({
        where: { id },
        include: {
          team: {
            include: {
              event: { select: { maxTeamSize: true } },
              members: true,
            },
          },
        },
      });
      if (!jr) return { status: 404, error: "Join request not found" };

      const isLeader = jr.team.members.some(
        (m) => m.userId === session.userId && m.role === "LEADER"
      );
      if (!isLeader && session.role !== "ORGANIZER") {
        return { status: 403, error: "Only the team leader can respond to join requests" };
      }

      if (jr.status !== "PENDING") {
        return { status: 409, error: `Join request is already ${jr.status.toLowerCase()}` };
      }

      if (parsed.data.action === "REJECT") {
        const updated = await tx.joinRequest.update({
          where: { id },
          data: { status: "REJECTED", respondedAt: new Date() },
        });
        return { status: 200, data: updated };
      }

      // ACCEPT path: verify team capacity and applicant not already in another team in this event
      if (jr.team.members.length >= jr.team.event.maxTeamSize) {
        return { status: 400, error: "Team has reached maximum capacity" };
      }

      const applicantTeam = await tx.teamMember.findFirst({
        where: { userId: jr.userId, team: { eventId: jr.team.eventId } },
      });
      if (applicantTeam) {
        await tx.joinRequest.update({
          where: { id },
          data: { status: "CANCELLED", respondedAt: new Date() },
        });
        return { status: 409, error: "Participant has already joined another team" };
      }

      await tx.teamMember.create({
        data: {
          teamId: jr.teamId,
          userId: jr.userId,
          role: "MEMBER",
        },
      });

      const updated = await tx.joinRequest.update({
        where: { id },
        data: { status: "ACCEPTED", respondedAt: new Date() },
      });

      // Cancel any other pending requests from this participant in the same event
      await tx.joinRequest.updateMany({
        where: {
          userId: jr.userId,
          id: { not: id },
          status: "PENDING",
          team: { eventId: jr.team.eventId },
        },
        data: { status: "CANCELLED", respondedAt: new Date() },
      });

      // Auto-disable recruiting if team just became full
      if (jr.team.members.length + 1 >= jr.team.event.maxTeamSize) {
        await tx.team.update({
          where: { id: jr.teamId },
          data: { recruiting: false },
        });
      }

      return { status: 200, data: updated };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result.data);
  } catch (err) {
    console.error("Respond join request error:", err);
    return NextResponse.json({ error: "Failed to process join request" }, { status: 500 });
  }
}
