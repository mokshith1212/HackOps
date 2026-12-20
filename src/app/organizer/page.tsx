import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  MapPin,
  QrCode,
  Settings2,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getPrimaryEventForOrganizer, requirePageSession } from "@/lib/server-helpers";
import {
  Button,
  EmptyState,
  StatusBadge,
} from "@/components/ui/primitives";
import { CountdownTimer } from "@/components/layout/countdown-timer";
import {
  cn,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatDurationMinutes,
} from "@/lib/utils";
import { BUDGET_CATEGORIES } from "@/lib/constants";
import { computeLeaderboard } from "@/lib/scoring";

export const dynamic = "force-dynamic";

export default async function OrganizerOverviewPage() {
  const session = await requirePageSession("ORGANIZER");
  const { activeEvent } = await getPrimaryEventForOrganizer(session.userId);

  if (!activeEvent) {
    return (
      <div className="py-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
          Organizer Workspace
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium tracking-[-0.025em] text-ink">
          No event selected
        </h1>
        <div className="mt-6">
          <EmptyState
            title="Create your first hackathon"
            description="Configure dates, tracks, and deadlines to activate check-ins, mentor triage, judging, and finance."
            action={
              <Link href="/organizer/events">
                <Button variant="accent">Create event</Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const eventId = activeEvent.id;
  const [
    totalRegistrations,
    teams,
    checkInsByType,
    submissionsCount,
    tickets,
    assignmentsCount,
    submittedScoresCount,
    sponsors,
    expenses,
    scores,
    recentScans,
  ] = await Promise.all([
    prisma.registration.count({ where: { eventId, status: { not: "CANCELLED" } } }),
    prisma.team.findMany({
      where: { eventId },
      include: { track: true, submission: { select: { title: true } } },
    }),
    prisma.checkIn.groupBy({ by: ["type"], where: { eventId }, _count: { _all: true } }),
    prisma.submission.count({ where: { eventId } }),
    prisma.mentorTicket.findMany({
      where: { eventId },
      include: { team: { select: { name: true } }, claimedBy: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.judgeAssignment.count({ where: { eventId } }),
    prisma.score.count({ where: { eventId, status: "SUBMITTED" } }),
    prisma.sponsor.findMany({ where: { eventId, status: "CONFIRMED" } }),
    prisma.budgetItem.findMany({ where: { eventId, type: "EXPENSE" } }),
    prisma.score.findMany({
      where: { eventId },
      include: { judge: { select: { id: true, name: true } } },
    }),
    prisma.checkIn.findMany({
      where: { eventId },
      include: { registration: { include: { user: { select: { name: true } } } } },
      orderBy: { scannedAt: "desc" },
      take: 6,
    }),
  ]);

  const checkMap: Record<string, number> = {};
  for (const row of checkInsByType) checkMap[row.type] = row._count._all;

  const checkedIn = checkMap["CHECK_IN"] ?? 0;
  const noShows = Math.max(0, totalRegistrations - checkedIn);
  const checkInPct = totalRegistrations > 0 ? Math.round((checkedIn / totalRegistrations) * 100) : 0;

  const pendingTickets = tickets.filter((t) => t.status === "PENDING").length;
  const activeTickets = tickets.filter((t) => ["CLAIMED", "IN_PROGRESS"].includes(t.status)).length;
  const resolvedTickets = tickets.filter((t) => t.status === "RESOLVED").length;
  const waited = tickets
    .filter((t) => t.claimedAt)
    .map((t) => (t.claimedAt!.getTime() - t.createdAt.getTime()) / 60000);
  const avgWait = waited.length > 0 ? waited.reduce((a, b) => a + b, 0) / waited.length : 0;

  const judgingPct =
    assignmentsCount > 0 ? Math.round((submittedScoresCount / assignmentsCount) * 100) : 0;

  const totalIncome = sponsors.reduce((s, sp) => s + sp.amount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const remainingBudget = totalIncome - totalExpenses;
  const budgetPct = totalIncome > 0 ? Math.round((totalExpenses / totalIncome) * 1000) / 10 : 0;
  const isOverrun = remainingBudget < 0;

  const spendByCategory = BUDGET_CATEGORIES.map((cat) => {
    const amount = expenses
      .filter((e) => e.category === cat.value)
      .reduce((sum, e) => sum + e.amount, 0);
    return {
      ...cat,
      amount,
      pctOfIncome: totalIncome > 0 ? (amount / totalIncome) * 100 : 0,
      pctOfSpend: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0,
    };
  });

  const leaderboard = computeLeaderboard(
    teams,
    scores.map((s) => ({
      id: s.id,
      judgeId: s.judgeId,
      judgeName: s.judge.name,
      teamId: s.teamId,
      weightedTotal: s.weightedTotal,
      status: s.status,
      criterionScoresJson: s.criterionScoresJson,
      notes: s.notes,
      submittedAt: s.submittedAt,
    }))
  );

  const now = Date.now();
  const timeline = [
    {
      label: "Registration closed",
      time: activeEvent.registrationDeadline,
      done: activeEvent.registrationDeadline.getTime() < now,
    },
    {
      label: "Event kickoff & check-in",
      time: activeEvent.startsAt,
      done: activeEvent.startsAt.getTime() < now,
    },
    {
      label: "Submission lock (server-enforced)",
      time: activeEvent.submissionDeadline,
      done: activeEvent.submissionDeadline.getTime() < now,
      highlight: true,
    },
    {
      label: "Closing & award ceremony",
      time: activeEvent.endsAt,
      done: activeEvent.endsAt.getTime() < now,
    },
  ];

  return (
    <div className="space-y-10 animate-fade-in">
      {/* Editorial Event Masthead */}
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary">
            <span>{activeEvent.slug.replaceAll("-", " / ")}</span>
            <span className="h-3 w-px bg-border-strong" />
            <StatusBadge status={activeEvent.status} />
          </div>
          <h1 className="font-display text-[32px] font-medium leading-[1.08] tracking-[-0.03em] text-ink sm:text-[38px]">
            {activeEvent.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatDate(activeEvent.startsAt)} – {formatDate(activeEvent.endsAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              {activeEvent.venue}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <CountdownTimer deadline={activeEvent.submissionDeadline.toISOString()} />
          <Link href="/organizer/events">
            <Button variant="secondary" size="md">
              <Settings2 className="h-3.5 w-3.5" />
              Configure
            </Button>
          </Link>
          <Link href="/organizer/scanner">
            <Button variant="accent" size="md">
              <QrCode className="h-3.5 w-3.5" />
              Open Scanner
            </Button>
          </Link>
        </div>
      </header>

      {/* Primary KPI Strip — Swiss hairline rules, NO identical boxed cards */}
      <section aria-label="Key event metrics" className="border-y border-border">
        <div className="grid grid-cols-2 divide-y divide-border lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <div className="py-5 pr-4 lg:pr-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Registrations
            </p>
            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span className="font-display text-[36px] font-medium leading-none tracking-[-0.035em] text-ink tabular-nums">
                {totalRegistrations}
              </span>
              <span className="text-xs text-ink-secondary tabular-nums">
                / {activeEvent.maxParticipants} cap
              </span>
            </div>
            <p className="mt-2 text-xs text-ink-secondary">
              {noShows} pending arrival on-site
            </p>
          </div>

          <div className="py-5 pl-4 lg:px-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Checked In
            </p>
            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span className="font-display text-[36px] font-medium leading-none tracking-[-0.035em] text-[#515A46] tabular-nums">
                {checkedIn}
              </span>
              <span className="font-display text-sm font-medium text-sage tabular-nums">
                {checkInPct}%
              </span>
            </div>
            <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-subtle">
              <div className="h-full bg-sage transition-all duration-300" style={{ width: `${checkInPct}%` }} />
            </div>
          </div>

          <div className="py-5 pr-4 lg:px-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Active Teams
            </p>
            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span className="font-display text-[36px] font-medium leading-none tracking-[-0.035em] text-ink tabular-nums">
                {teams.length}
              </span>
              <span className="text-xs text-ink-secondary">
                across {activeEvent.tracks.length} tracks
              </span>
            </div>
            <p className="mt-2 text-xs text-ink-secondary">
              {submissionsCount} project submission{submissionsCount === 1 ? "" : "s"} received
            </p>
          </div>

          <div className="py-5 pl-4 lg:pl-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Mentor Requests
            </p>
            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span
                className={cn(
                  "font-display text-[36px] font-medium leading-none tracking-[-0.035em] tabular-nums",
                  pendingTickets > 0 ? "text-accent" : "text-ink"
                )}
              >
                {pendingTickets}
              </span>
              <span className="text-xs text-ink-secondary">pending</span>
            </div>
            <p className="mt-2 text-xs text-ink-secondary">
              {activeTickets} active · {resolvedTickets} resolved · avg {formatDurationMinutes(avgWait)}
            </p>
          </div>
        </div>
      </section>

      {/* Two-Column Operations Section */}
      <section className="grid gap-10 lg:grid-cols-12">
        {/* Left Column: Mentor Queue + Check-in Activity */}
        <div className="space-y-9 lg:col-span-7">
          {/* Live Mentor Queue */}
          <div>
            <div className="mb-3 flex items-baseline justify-between border-b border-border pb-2.5">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-display text-[17px] font-medium tracking-[-0.02em] text-ink">
                  Live Mentor Queue
                </h2>
                <span className="text-xs text-ink-secondary">
                  {pendingTickets + activeTickets} open
                </span>
              </div>
              <Link
                href="/organizer/mentors"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                Open queue <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-[13px]">
                <thead className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-ink-secondary">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-3 font-medium">Table</th>
                    <th className="py-2 pr-3 font-medium">Request</th>
                    <th className="py-2 pr-3 font-medium">Mentor</th>
                    <th className="py-2 text-right font-medium">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tickets.slice(0, 5).map((ticket) => (
                    <tr key={ticket.id} className="transition-colors hover:bg-subtle/40">
                      <td className="py-3 pr-3 font-display text-xs font-semibold text-ink tabular-nums">
                        {ticket.tableNumber}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-ink leading-snug">{ticket.title}</p>
                        <p className="mt-0.5 text-[11px] text-ink-secondary">
                          {ticket.team?.name ?? "Unassigned team"} · {formatDateTime(ticket.createdAt)}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-xs text-ink-secondary">
                        {ticket.claimedBy?.name ?? "—"}
                      </td>
                      <td className="py-3 text-right">
                        <StatusBadge status={ticket.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Check-in Activity */}
          <div>
            <div className="mb-3 flex items-baseline justify-between border-b border-border pb-2.5">
              <h2 className="font-display text-[17px] font-medium tracking-[-0.02em] text-ink">
                Recent Check-In Activity
              </h2>
              <Link
                href="/organizer/scanner"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                Scan desk <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-border">
              {recentScans.length === 0 ? (
                <p className="py-5 text-xs text-ink-secondary">No QR check-ins recorded yet.</p>
              ) : (
                recentScans.map((scan) => (
                  <div
                    key={scan.id}
                    className="flex items-center justify-between gap-4 py-2.5 text-[13px]"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-ink">{scan.registration.user.name}</span>
                      <span className="ml-2 text-xs text-ink-secondary">
                        {scan.type.replaceAll("_", " ").toLowerCase()}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs text-ink-secondary tabular-nums">
                      {formatDateTime(scan.scannedAt)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Judging Completion + Event Timeline */}
        <div className="space-y-9 lg:col-span-5">
          {/* Judging Completion */}
          <div className="rounded-[6px] border border-border bg-surface p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-[17px] font-medium tracking-[-0.02em] text-ink">
                Judging Completion
              </h2>
              <Link
                href="/organizer/judging"
                className="text-xs font-medium text-accent hover:underline"
              >
                Manage
              </Link>
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-[32px] font-medium leading-none tracking-[-0.03em] text-ink tabular-nums">
                  {submittedScoresCount}
                </span>
                <span className="text-sm text-ink-secondary tabular-nums">
                  of {assignmentsCount} scorecards
                </span>
              </div>
              <span className="font-display text-sm font-medium text-ink tabular-nums">
                {judgingPct}%
              </span>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full bg-ink transition-all duration-300"
                style={{ width: `${judgingPct}%` }}
              />
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border pt-3.5 text-xs">
              <span className="text-ink-secondary">Leaderboard state</span>
              <StatusBadge status={activeEvent.leaderboardPublished ? "PUBLISHED" : "DRAFT"} />
            </div>

            {leaderboard.tiedCount > 0 && (
              <div className="mt-3 flex items-start justify-between gap-3 rounded-[4px] border border-accent-line bg-accent-soft/70 px-3 py-2.5 text-xs">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  <span className="text-ink">
                    <strong>{leaderboard.tiedCount} teams</strong> flagged in a scoring tie for review.
                  </span>
                </div>
                <Link href="/organizer/judging" className="shrink-0 font-semibold text-accent hover:underline">
                  Review
                </Link>
              </div>
            )}
          </div>

          {/* Event Timeline */}
          <div>
            <div className="mb-4 flex items-baseline justify-between border-b border-border pb-2.5">
              <h2 className="font-display text-[17px] font-medium tracking-[-0.02em] text-ink">
                Event Timeline
              </h2>
              <span className="text-xs text-ink-secondary">{activeEvent.tracks.length} tracks</span>
            </div>
            <ol className="relative space-y-4 border-l border-border-strong pl-5">
              {timeline.map((item) => (
                <li key={item.label} className="relative">
                  <span
                    className={cn(
                      "absolute -left-[24.5px] top-1 h-2 w-2 rounded-full border",
                      item.done
                        ? "border-sage bg-sage"
                        : item.highlight
                        ? "border-accent bg-accent"
                        : "border-border-strong bg-canvas"
                    )}
                  />
                  <p
                    className={cn(
                      "text-[13px] font-medium leading-snug",
                      item.highlight && !item.done ? "text-accent" : "text-ink"
                    )}
                  >
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                    {formatDateTime(item.time)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Finance Band */}
      <section aria-label="Event finance" className="border-t border-border pt-8">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Financial Ledger
            </p>
            <h2 className="mt-0.5 font-display text-[22px] font-medium tracking-[-0.025em] text-ink">
              Sponsorship & Budget Overview
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <Link href="/organizer/sponsors" className="text-ink-secondary hover:text-ink">
              Sponsors ({sponsors.length})
            </Link>
            <Link
              href="/organizer/budget"
              className="inline-flex items-center gap-1 text-accent hover:underline"
            >
              Open ledger <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {isOverrun && (
          <div className="mb-5 flex items-center gap-2.5 rounded-[4px] border border-crimson-line bg-crimson-soft px-4 py-3 text-xs text-crimson">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>Budget overrun:</strong> expenses exceed confirmed sponsorship by{" "}
              {formatCurrency(Math.abs(remainingBudget))}.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-secondary">
              Sponsorship Income
            </p>
            <p className="mt-1.5 font-display text-[26px] font-medium tracking-[-0.03em] text-ink tabular-nums">
              {formatCurrency(totalIncome)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-secondary">
              Total Expenditure
            </p>
            <p className="mt-1.5 font-display text-[26px] font-medium tracking-[-0.03em] text-ink tabular-nums">
              {formatCurrency(totalExpenses)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-secondary">
              Remaining Budget
            </p>
            <p
              className={cn(
                "mt-1.5 font-display text-[26px] font-medium tracking-[-0.03em] tabular-nums",
                isOverrun ? "text-crimson" : "text-[#515A46]"
              )}
            >
              {formatCurrency(remainingBudget)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-secondary">
              Utilization
            </p>
            <p
              className={cn(
                "mt-1.5 font-display text-[26px] font-medium tracking-[-0.03em] tabular-nums",
                isOverrun ? "text-crimson" : "text-ink"
              )}
            >
              {budgetPct}%
            </p>
          </div>
        </div>

        {/* Segmented Editorial Allocation Bar */}
        <div className="mt-6">
          <div className="flex h-3 w-full overflow-hidden rounded-[2px] bg-subtle">
            {spendByCategory.map((cat) =>
              cat.amount > 0 ? (
                <div
                  key={cat.value}
                  style={{
                    width: `${Math.min(100, cat.pctOfIncome)}%`,
                    backgroundColor: cat.color,
                  }}
                  title={`${cat.label}: ${formatCurrency(cat.amount)}`}
                  className="h-full border-r border-canvas last:border-r-0 transition-all duration-300"
                />
              ) : null
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            {spendByCategory.map((cat) => (
              <span key={cat.value} className="inline-flex items-center gap-2 text-ink-secondary">
                <span className="h-2 w-2 rounded-[1px]" style={{ backgroundColor: cat.color }} />
                <span>{cat.label}</span>
                <span className="font-display font-medium text-ink tabular-nums">
                  {formatCurrency(cat.amount)}
                </span>
                <span className="text-[11px] tabular-nums">({cat.pctOfSpend}%)</span>
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
