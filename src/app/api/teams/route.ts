import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { createTeamSchema } from "@/lib/validators";
import { safeJsonArray } from "@/lib/utils";

export async function GET(req: Request) {
  const { session, error } = await requireApiSession();
  if (error) return error;

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId") ?? undefined;
  const trackId = url.searchParams.get("trackId") ?? undefined;
  const skill = (url.searchParams.get("skill") ?? "").toLowerCase().trim();
  const q = (url.searchParams.get("q") ?? "").toLowerCase().trim();

  const teams = await prisma.team.findMany({
    where: {
      ...(eventId && { eventId }),
      ...(trackId && { trackId }),
    },
    include: {
      track: true,
      event: { select: { id: true, title: true, maxTeamSize: true } },
      members: {
        include: {
          user: {
            select: { id: true, name: true, email: true, organization: true, skills: true },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
      joinRequests: {
        where: session.role === "ORGANIZER" ? undefined : { status: "PENDING" },
        include: {
          user: {
            select: { id: true, name: true, email: true, organization: true, skills: true },
          },
        },
        orderBy: { createdAt: "desc" },
      },
      submission: {
        select: { id: true, title: true, githubUrl: true, submittedAt: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const formatted = teams
    .map((t) => {
      const lookingForSkills = safeJsonArray(t.lookingForSkills);
      const isMember = t.members.some((m) => m.userId === session.userId);
      const isLeader = t.members.some((m) => m.userId === session.userId && m.role === "LEADER");
      return {
        id: t.id,
        eventId: t.eventId,
        eventTitle: t.event.title,
        maxTeamSize: t.event.maxTeamSize,
        track: t.track,
        name: t.name,
        tagline: t.tagline,
        description: t.description,
        tableNumber: t.tableNumber,
        recruiting: t.recruiting,
        lookingForSkills,
        creatorId: t.creatorId,
        isMember,
        isLeader,
        submission: t.submission,
        members: t.members.map((m) => ({
          id: m.id,
          userId: m.userId,
          role: m.role,
          name: m.user.name,
          email: m.user.email,
          organization: m.user.organization,
          skills: safeJsonArray(m.user.skills),
        })),
        joinRequests:
          isLeader || session.role === "ORGANIZER"
            ? t.joinRequests.map((jr) => ({
                id: jr.id,
                userId: jr.userId,
                message: jr.message,
                status: jr.status,
                createdAt: jr.createdAt,
                user: {
                  id: jr.user.id,
                  name: jr.user.name,
                  email: jr.user.email,
                  organization: jr.user.organization,
                  skills: safeJsonArray(jr.user.skills),
                },
              }))
            : t.joinRequests
                .filter((jr) => jr.userId === session.userId)
                .map((jr) => ({
                  id: jr.id,
                  userId: jr.userId,
                  message: jr.message,
                  status: jr.status,
                  createdAt: jr.createdAt,
                  user: {
                    id: jr.user.id,
                    name: jr.user.name,
                    email: jr.user.email,
                    organization: jr.user.organization,
                    skills: safeJsonArray(jr.user.skills),
                  },
                })),
      };
    })
    .filter((t) => {
      if (skill) {
        const hasSkill = t.lookingForSkills.some((s) => s.toLowerCase().includes(skill));
        if (!hasSkill) return false;
      }
      if (q) {
        const hay = `${t.name} ${t.tagline} ${t.description} ${t.track?.name ?? ""} ${t.lookingForSkills.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

  return NextResponse.json(formatted);
}

export async function POST(req: Request) {
  const { session, error } = await requireApiSession(["PARTICIPANT"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = createTeamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid team details" },
        { status: 400 }
      );
    }

    const { eventId, trackId, name, tagline, description, tableNumber, lookingForSkills, recruiting } =
      parsed.data;

    // Ensure user is registered for this event
    const registration = await prisma.registration.findUnique({
      where: { userId_eventId: { userId: session.userId, eventId } },
    });
    if (!registration) {
      return NextResponse.json(
        { error: "Register for this event before creating a team" },
        { status: 400 }
      );
    }

    // Ensure user is not already on a team for this event
    const existingMembership = await prisma.teamMember.findFirst({
      where: { userId: session.userId, team: { eventId } },
      include: { team: { select: { name: true } } },
    });
    if (existingMembership) {
      return NextResponse.json(
        { error: `You are already a member of team "${existingMembership.team.name}"` },
        { status: 409 }
      );
    }

    const duplicateName = await prisma.team.findUnique({
      where: { eventId_name: { eventId, name: name.trim() } },
    });
    if (duplicateName) {
      return NextResponse.json({ error: "A team with this name already exists in this event" }, { status: 409 });
    }

    const team = await prisma.$transaction(async (tx) => {
      return tx.team.create({
        data: {
          eventId,
          trackId: trackId || null,
          name: name.trim(),
          tagline: tagline.trim(),
          description: description.trim(),
          tableNumber: tableNumber?.trim() || null,
          recruiting,
          lookingForSkills: JSON.stringify(lookingForSkills),
          creatorId: session.userId,
          members: {
            create: {
              userId: session.userId,
              role: "LEADER",
            },
          },
        },
        include: {
          track: true,
          members: { include: { user: { select: { id: true, name: true, email: true } } } },
        },
      });
    });

    return NextResponse.json(team, { status: 201 });
  } catch (err) {
    console.error("Create team error:", err);
    return NextResponse.json({ error: "Failed to create team" }, { status: 500 });
  }
}
