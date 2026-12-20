import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { createEventSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";

export async function GET() {
  try {
    const events = await prisma.event.findMany({
      include: {
        tracks: { orderBy: { createdAt: "asc" } },
        organizer: { select: { id: true, name: true, organization: true } },
        _count: {
          select: {
            registrations: true,
            teams: true,
            submissions: true,
          },
        },
      },
      orderBy: [{ status: "asc" }, { startsAt: "asc" }],
    });

    return NextResponse.json(events);
  } catch (err) {
    console.error("List events error:", err);
    return NextResponse.json({ error: "Failed to load events" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = createEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid event payload" },
        { status: 400 }
      );
    }

    const baseSlug = slugify(parsed.data.title) || "event";
    const existingSlug = await prisma.event.findUnique({ where: { slug: baseSlug } });
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const startsAt = new Date(parsed.data.startsAt);
    const endsAt = new Date(parsed.data.endsAt);
    const registrationDeadline = new Date(parsed.data.registrationDeadline);
    const submissionDeadline = new Date(parsed.data.submissionDeadline);

    if (endsAt <= startsAt) {
      return NextResponse.json(
        { error: "Event end time must be after start time" },
        { status: 400 }
      );
    }

    const event = await prisma.event.create({
      data: {
        slug,
        title: parsed.data.title.trim(),
        tagline: parsed.data.tagline.trim(),
        description: parsed.data.description.trim(),
        venue: parsed.data.venue.trim(),
        startsAt,
        endsAt,
        registrationDeadline,
        submissionDeadline,
        maxTeamSize: parsed.data.maxTeamSize,
        maxParticipants: parsed.data.maxParticipants,
        status: parsed.data.status,
        organizerId: session.userId,
        tracks: parsed.data.tracks?.length
          ? {
              create: parsed.data.tracks.map((t) => ({
                name: t.name.trim(),
                description: t.description.trim(),
                colorHex: t.colorHex,
              })),
            }
          : undefined,
        rubric: {
          create: {
            name: `${parsed.data.title.trim()} Rubric`,
            description: "Default weighted judging rubric",
            criteria: {
              create: [
                { name: "Innovation", description: "Originality and problem clarity.", weight: 30, maxScore: 10, sortOrder: 0 },
                { name: "Technical Depth", description: "Implementation quality and reliability.", weight: 30, maxScore: 10, sortOrder: 1 },
                { name: "UI/UX", description: "Usability, craft, and polish.", weight: 20, maxScore: 10, sortOrder: 2 },
                { name: "Business Viability", description: "Real-world impact and feasibility.", weight: 20, maxScore: 10, sortOrder: 3 },
              ],
            },
          },
        },
      },
      include: { tracks: true },
    });

    return NextResponse.json(event, { status: 201 });
  } catch (err) {
    console.error("Create event error:", err);
    return NextResponse.json({ error: "Failed to create event" }, { status: 500 });
  }
}
