import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { BUDGET_CATEGORIES, CHECK_IN_TYPES } from "@/lib/constants";

export async function GET(
  _req: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  const { eventId } = await context.params;
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { tracks: true },
  });
  if (!event || event.organizerId !== session.userId) {
    return NextResponse.json({ error: "Event not found or unauthorized" }, { status: 404 });
  }

  const [
    totalRegistrations,
    teams,
    checkIns,
    submissionsCount,
    tickets,
    assignmentsCount,
    completedScoresCount,
    sponsors,
    budgetItems,
  ] = await Promise.all([
    prisma.registration.count({ where: { eventId, status: { not: "CANCELLED" } } }),
    prisma.team.findMany({ where: { eventId }, include: { track: true } }),
    prisma.checkIn.groupBy({ by: ["type"], where: { eventId }, _count: { _all: true } }),
    prisma.submission.count({ where: { eventId } }),
    prisma.mentorTicket.findMany({ where: { eventId } }),
    prisma.judgeAssignment.count({ where: { eventId } }),
    prisma.score.count({ where: { eventId, status: "SUBMITTED" } }),
    prisma.sponsor.findMany({ where: { eventId, status: "CONFIRMED" } }),
    prisma.budgetItem.findMany({ where: { eventId, type: "EXPENSE" } }),
  ]);

  const checkInMap: Record<string, number> = {};
  for (const c of checkIns) checkInMap[c.type] = c._count._all;

  const checkedInParticipants = checkInMap["CHECK_IN"] ?? 0;
  const noShowParticipants = Math.max(0, totalRegistrations - checkedInParticipants);
  const pendingTickets = tickets.filter((t) => t.status === "PENDING").length;
  const activeTickets = tickets.filter((t) => ["CLAIMED", "IN_PROGRESS"].includes(t.status)).length;
  const resolvedTickets = tickets.filter((t) => t.status === "RESOLVED").length;

  const waited = tickets
    .filter((t) => t.claimedAt)
    .map((t) => (t.claimedAt!.getTime() - t.createdAt.getTime()) / 60000);
  const avgWaitMinutes =
    waited.length > 0 ? Math.round((waited.reduce((a, b) => a + b, 0) / waited.length) * 10) / 10 : 0;

  const totalIncome = sponsors.reduce((s, sp) => s + sp.amount, 0);
  const totalExpenses = budgetItems.reduce((s, b) => s + b.amount, 0);
  const remainingBudget = totalIncome - totalExpenses;

  const teamsByTrack = event.tracks.map((tr) => ({
    name: tr.name,
    color: tr.colorHex,
    teams: teams.filter((t) => t.trackId === tr.id).length,
    tickets: tickets.filter((tk) => tk.trackId === tr.id).length,
  }));

  const entitlementsBreakdown = CHECK_IN_TYPES.map((ct) => ({
    type: ct.value,
    label: ct.short,
    redeemed: checkInMap[ct.value] ?? 0,
    total: totalRegistrations,
  }));

  const expensesByCategory = BUDGET_CATEGORIES.map((cat) => ({
    name: cat.label,
    value: budgetItems
      .filter((b) => b.category === cat.value)
      .reduce((sum, b) => sum + b.amount, 0),
    color: cat.color,
  }));

  return NextResponse.json({
    eventTitle: event.title,
    eventStatus: event.status,
    metrics: {
      totalRegistrations,
      confirmedTeams: teams.length,
      checkedInParticipants,
      noShowParticipants,
      submissionsCount,
      pendingMentorTickets: pendingTickets,
      activeMentorTickets: activeTickets,
      resolvedMentorTickets: resolvedTickets,
      avgWaitMinutes,
      completedEvaluations: completedScoresCount,
      totalAssignments: assignmentsCount,
      totalIncome,
      totalExpenses,
      remainingBudget,
      budgetUtilizationPct: totalIncome > 0 ? Math.round((totalExpenses / totalIncome) * 1000) / 10 : 0,
      isBudgetOverrun: remainingBudget < 0,
    },
    teamsByTrack,
    entitlementsBreakdown,
    expensesByCategory,
  });
}
