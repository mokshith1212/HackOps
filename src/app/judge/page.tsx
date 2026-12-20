import Link from "next/link";
import { ArrowUpRight, Scale, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getPrimaryActiveEvent, requirePageSession } from "@/lib/server-helpers";
import {
  Button,
  StatusBadge,
} from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function JudgeOverviewPage() {
  const session = await requirePageSession("JUDGE");
  const { activeEvent } = await getPrimaryActiveEvent();

  const [assignments, scores, rubric] = await Promise.all([
    prisma.judgeAssignment.findMany({
      where: { judgeId: session.userId },
      include: {
        event: { select: { title: true } },
        team: {
          include: {
            track: true,
            submission: { select: { title: true } },
          },
        },
      },
      orderBy: { assignedAt: "asc" },
    }),
    prisma.score.findMany({
      where: { judgeId: session.userId },
    }),
    activeEvent
      ? prisma.rubric.findUnique({
          where: { eventId: activeEvent.id },
          include: { criteria: { orderBy: { sortOrder: "asc" } } },
        })
      : null,
  ]);

  const scoreByTeam = new Map(scores.map((s) => [s.teamId, s]));
  const submitted = scores.filter((s) => s.status === "SUBMITTED").length;
  const drafts = scores.filter((s) => s.status === "DRAFT").length;
  const pending = Math.max(0, assignments.length - submitted);
  const completionPct =
    assignments.length > 0 ? Math.round((submitted / assignments.length) * 100) : 0;

  return (
    <div className="space-y-9 animate-fade-in">
      {/* Focused Evaluation Masthead */}
      <header className="flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
            <span>{activeEvent?.title ?? "Judging Panel"}</span>
            <span className="h-3 w-px bg-border-strong" />
            <span className="inline-flex items-center gap-1 text-[#515A46]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Blind scoring
            </span>
          </div>
          <h1 className="font-display text-[30px] font-medium leading-[1.1] tracking-[-0.03em] text-ink">
            Evaluation Desk
          </h1>
          <p className="text-[13px] text-ink-secondary">
            {session.name} — scores are saved independently and calibrated without altering your raw entries.
          </p>
        </div>
        <Link href="/judge/scorecards">
          <Button variant="accent">
            <Scale className="h-3.5 w-3.5" />
            Open Scorecards
          </Button>
        </Link>
      </header>

      {/* Progress Strip */}
      <section className="grid gap-6 border-b border-border pb-7 md:grid-cols-12 md:items-end">
        <div className="md:col-span-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
            Evaluation Progress
          </p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-display text-[40px] font-medium leading-none tracking-[-0.035em] text-ink tabular-nums">
              {submitted}
            </span>
            <span className="text-sm text-ink-secondary tabular-nums">
              / {assignments.length} finalized
            </span>
            <span className="ml-auto font-display text-sm font-medium text-sage tabular-nums">
              {completionPct}%
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
            <div className="h-full bg-sage transition-all duration-300" style={{ width: `${completionPct}%` }} />
          </div>
        </div>
        <div className="flex gap-10 md:col-span-7 md:justify-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Pending
            </p>
            <p className="mt-1.5 font-display text-[28px] font-medium text-accent tabular-nums leading-none">
              {pending}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Drafts
            </p>
            <p className="mt-1.5 font-display text-[28px] font-medium text-ink tabular-nums leading-none">
              {drafts}
            </p>
          </div>
        </div>
      </section>

      {/* Assigned Teams Table + Rubric Criteria Reference */}
      <div className="grid gap-10 lg:grid-cols-12">
        <section className="lg:col-span-8">
          <div className="mb-3 flex items-baseline justify-between border-b border-border pb-2.5">
            <h2 className="font-display text-[18px] font-medium tracking-[-0.02em] text-ink">
              Assigned Teams & Scorecards
            </h2>
            <Link href="/judge/teams" className="text-xs font-medium text-ink-secondary hover:text-ink">
              View submissions
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[13px]">
              <thead className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-ink-secondary">
                <tr className="border-b border-border">
                  <th className="py-2 pr-3 font-medium">Table</th>
                  <th className="py-2 pr-3 font-medium">Team / Project</th>
                  <th className="py-2 pr-3 font-medium">Score</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {assignments.map((a) => {
                  const sc = scoreByTeam.get(a.teamId);
                  return (
                    <tr key={a.id} className="transition-colors hover:bg-subtle/40">
                      <td className="py-3.5 pr-3 font-display text-xs font-semibold text-ink tabular-nums">
                        {a.team.tableNumber ?? "—"}
                      </td>
                      <td className="py-3.5 pr-3">
                        <p className="font-medium text-ink">{a.team.name}</p>
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          {a.team.submission?.title ?? "Pending submission"}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3 font-display text-sm font-medium text-ink tabular-nums">
                        {sc ? sc.weightedTotal.toFixed(1) : "—"}
                      </td>
                      <td className="py-3.5 pr-3">
                        <StatusBadge status={sc?.status ?? "PENDING"} />
                      </td>
                      <td className="py-3.5 text-right">
                        <Link
                          href={`/judge/scorecards?teamId=${a.teamId}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                        >
                          {sc?.status === "SUBMITTED" ? "Review" : "Score"}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Rubric Criteria Weight Reference */}
        <aside className="lg:col-span-4">
          <div className="rounded-[6px] border border-border bg-surface p-5">
            <h2 className="font-display text-[17px] font-medium tracking-[-0.02em] text-ink">
              Judging Criteria
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              {rubric?.name ?? "Weighted evaluation rubric"}
            </p>
            <div className="mt-4 divide-y divide-border border-t border-border">
              {(rubric?.criteria ?? []).map((c) => (
                <div key={c.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-medium text-ink">{c.name}</span>
                    <span className="font-display text-xs font-semibold text-accent tabular-nums">
                      {c.weight}%
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-secondary">
                    {c.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
