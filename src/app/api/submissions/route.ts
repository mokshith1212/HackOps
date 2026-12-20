import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { submissionSchema } from "@/lib/validators";
import { safeJsonArray } from "@/lib/utils";

export async function GET(req: Request) {
  const { session, error } = await requireApiSession();
  if (error) return error;

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId") ?? undefined;

  if (session.role === "JUDGE") {
    // Strict RBAC: judges ONLY view submissions for teams assigned to them
    const assignments = await prisma.judgeAssignment.findMany({
      where: { judgeId: session.userId, ...(eventId && { eventId }) },
      include: {
        team: {
          include: {
            track: true,
            members: { include: { user: { select: { name: true, organization: true } } } },
            submission: true,
          },
        },
        event: { select: { id: true, title: true, submissionDeadline: true } },
      },
    });
    return NextResponse.json(
      assignments.map((a) => ({
        teamId: a.teamId,
        teamName: a.team.name,
        tableNumber: a.team.tableNumber,
        track: a.team.track,
        members: a.team.members.map((m) => m.user.name),
        event: a.event,
        submission: a.team.submission
          ? {
              ...a.team.submission,
              techStack: safeJsonArray(a.team.submission.techStack),
            }
          : null,
      }))
    );
  }

  if (session.role === "PARTICIPANT") {
    const memberships = await prisma.teamMember.findMany({
      where: { userId: session.userId, ...(eventId && { team: { eventId } }) },
      include: {
        team: {
          include: {
            event: { select: { id: true, title: true, submissionDeadline: true, status: true } },
            track: true,
            submission: true,
          },
        },
      },
    });
    return NextResponse.json(
      memberships.map((m) => ({
        teamId: m.team.id,
        teamName: m.team.name,
        track: m.team.track,
        event: m.team.event,
        deadlinePassed: new Date() > m.team.event.submissionDeadline,
        submission: m.team.submission
          ? {
              ...m.team.submission,
              techStack: safeJsonArray(m.team.submission.techStack),
            }
          : null,
      }))
    );
  }

  // Organizer / Mentor
  const submissions = await prisma.submission.findMany({
    where: eventId ? { eventId } : undefined,
    include: {
      team: {
        include: {
          track: true,
          members: { include: { user: { select: { name: true } } } },
        },
      },
    },
    orderBy: { submittedAt: "desc" },
  });

  return NextResponse.json(
    submissions.map((s) => ({
      ...s,
      techStack: safeJsonArray(s.techStack),
    }))
  );
}

export async function POST(req: Request) {
  const { session, error } = await requireApiSession(["PARTICIPANT"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = submissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid submission details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const team = await prisma.team.findUnique({
      where: { id: d.teamId },
      include: {
        event: true,
        members: true,
        submission: true,
      },
    });

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    const isMember = team.members.some((m) => m.userId === session.userId);
    if (!isMember) {
      return NextResponse.json(
        { error: "Only members of this team can submit or update its project" },
        { status: 403 }
      );
    }

    // STRICT SERVER-SIDE DEADLINE ENFORCEMENT
    const now = new Date();
    if (now > team.event.submissionDeadline) {
      // Lock existing submission if not already locked
      if (team.submission && !team.submission.lockedAt) {
        await prisma.submission.update({
          where: { id: team.submission.id },
          data: { lockedAt: now },
        });
      }
      return NextResponse.json(
        {
          error:
            "Submission deadline has passed. Modifications are strictly rejected and locked by the server.",
          deadline: team.event.submissionDeadline.toISOString(),
          locked: true,
        },
        { status: 403 }
      );
    }

    const saved = await prisma.submission.upsert({
      where: { teamId: team.id },
      update: {
        title: d.title.trim(),
        summary: d.summary.trim(),
        githubUrl: d.githubUrl.trim(),
        demoUrl: d.demoUrl?.trim() || null,
        pitchDeckUrl: d.pitchDeckUrl?.trim() || null,
        techStack: JSON.stringify(d.techStack),
      },
      create: {
        teamId: team.id,
        eventId: team.eventId,
        title: d.title.trim(),
        summary: d.summary.trim(),
        githubUrl: d.githubUrl.trim(),
        demoUrl: d.demoUrl?.trim() || null,
        pitchDeckUrl: d.pitchDeckUrl?.trim() || null,
        techStack: JSON.stringify(d.techStack),
      },
    });

    return NextResponse.json({
      ...saved,
      techStack: safeJsonArray(saved.techStack),
    });
  } catch (err) {
    console.error("Submission save error:", err);
    return NextResponse.json({ error: "Failed to save submission" }, { status: 500 });
  }
}
