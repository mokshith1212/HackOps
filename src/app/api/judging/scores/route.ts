import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { scoreSchema } from "@/lib/validators";
import { calculateWeightedTotal } from "@/lib/scoring";

export async function GET(req: Request) {
  const { session, error } = await requireApiSession(["JUDGE", "ORGANIZER"]);
  if (error) return error;

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId") ?? undefined;

  // Strict RBAC: judges ONLY see their own evaluations
  const scores = await prisma.score.findMany({
    where: {
      ...(eventId && { eventId }),
      ...(session.role === "JUDGE" ? { judgeId: session.userId } : {}),
    },
    include: {
      judge: { select: { id: true, name: true } },
      team: { select: { id: true, name: true, tableNumber: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(
    scores.map((s) => ({
      ...s,
      criterionScores: (() => {
        try {
          return JSON.parse(s.criterionScoresJson) as Record<string, number>;
        } catch {
          return {};
        }
      })(),
    }))
  );
}

export async function POST(req: Request) {
  const { session, error } = await requireApiSession(["JUDGE"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = scoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid scorecard data" },
        { status: 400 }
      );
    }

    const { teamId, criterionScores, notes, status } = parsed.data;

    // Verify judge is ACTUALLY assigned to this team (prevents unauthorized or cross-team scoring)
    const assignment = await prisma.judgeAssignment.findUnique({
      where: {
        judgeId_teamId: { judgeId: session.userId, teamId },
      },
      include: {
        event: {
          include: {
            rubric: { include: { criteria: { orderBy: { sortOrder: "asc" } } } },
          },
        },
      },
    });

    if (!assignment) {
      return NextResponse.json(
        { error: "You are not assigned to evaluate this team." },
        { status: 403 }
      );
    }

    const rubric = assignment.event.rubric;
    if (!rubric || rubric.criteria.length === 0) {
      return NextResponse.json({ error: "Event judging rubric is not configured" }, { status: 400 });
    }

    // Validate each criterion value stays within bounds
    const sanitizedScores: Record<string, number> = {};
    for (const c of rubric.criteria) {
      const val = Number(criterionScores[c.id] ?? 0);
      if (!Number.isFinite(val) || val < 0 || val > c.maxScore) {
        return NextResponse.json(
          { error: `Score for "${c.name}" must be between 0 and ${c.maxScore}` },
          { status: 400 }
        );
      }
      sanitizedScores[c.id] = val;
    }

    const weightedTotal = calculateWeightedTotal(rubric.criteria, sanitizedScores);

    // Upsert strictly scoped by (judgeId, teamId) so a judge can never touch another judge's score
    const saved = await prisma.score.upsert({
      where: {
        judgeId_teamId: { judgeId: session.userId, teamId },
      },
      update: {
        rubricId: rubric.id,
        criterionScoresJson: JSON.stringify(sanitizedScores),
        weightedTotal,
        notes: notes?.trim() || null,
        status,
        submittedAt: status === "SUBMITTED" ? new Date() : null,
      },
      create: {
        eventId: assignment.eventId,
        judgeId: session.userId,
        teamId,
        rubricId: rubric.id,
        criterionScoresJson: JSON.stringify(sanitizedScores),
        weightedTotal,
        notes: notes?.trim() || null,
        status,
        submittedAt: status === "SUBMITTED" ? new Date() : null,
      },
    });

    return NextResponse.json({
      ...saved,
      criterionScores: sanitizedScores,
    });
  } catch (err) {
    console.error("Save score error:", err);
    return NextResponse.json({ error: "Failed to save evaluation" }, { status: 500 });
  }
}
