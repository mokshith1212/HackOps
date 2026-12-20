import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { rubricSchema } from "@/lib/validators";

export async function GET(req: Request) {
  const { error } = await requireApiSession();
  if (error) return error;

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId");
  if (!eventId) return NextResponse.json({ error: "eventId is required" }, { status: 400 });

  const rubric = await prisma.rubric.findUnique({
    where: { eventId },
    include: { criteria: { orderBy: { sortOrder: "asc" } } },
  });

  if (!rubric) return NextResponse.json({ error: "Rubric not configured" }, { status: 404 });
  return NextResponse.json(rubric);
}

export async function PUT(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = rubricSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid rubric configuration" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const totalWeight = d.criteria.reduce((sum, c) => sum + c.weight, 0);
    if (Math.abs(totalWeight - 100) > 0.01) {
      return NextResponse.json(
        { error: `Criteria weights must sum to exactly 100% (currently ${totalWeight}%)` },
        { status: 400 }
      );
    }

    const event = await prisma.event.findUnique({ where: { id: d.eventId } });
    if (!event || event.organizerId !== session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rubric = await tx.rubric.upsert({
        where: { eventId: d.eventId },
        update: { name: d.name.trim(), description: d.description?.trim() || null },
        create: { eventId: d.eventId, name: d.name.trim(), description: d.description?.trim() || null },
      });

      const keepIds = d.criteria.map((c) => c.id).filter((id): id is string => Boolean(id));
      await tx.rubricCriterion.deleteMany({
        where: { rubricId: rubric.id, id: { notIn: keepIds } },
      });

      for (let i = 0; i < d.criteria.length; i++) {
        const c = d.criteria[i];
        if (c.id) {
          await tx.rubricCriterion.updateMany({
            where: { id: c.id, rubricId: rubric.id },
            data: {
              name: c.name.trim(),
              description: c.description.trim(),
              weight: c.weight,
              maxScore: c.maxScore,
              sortOrder: i,
            },
          });
        } else {
          await tx.rubricCriterion.create({
            data: {
              rubricId: rubric.id,
              name: c.name.trim(),
              description: c.description.trim(),
              weight: c.weight,
              maxScore: c.maxScore,
              sortOrder: i,
            },
          });
        }
      }

      return tx.rubric.findUnique({
        where: { id: rubric.id },
        include: { criteria: { orderBy: { sortOrder: "asc" } } },
      });
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("Rubric save error:", err);
    return NextResponse.json({ error: "Failed to save rubric" }, { status: 500 });
  }
}
