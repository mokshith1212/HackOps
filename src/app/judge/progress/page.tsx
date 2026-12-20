import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/server-helpers";
import { Card, PageHeader, StatTile, StatusBadge } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function JudgeProgressPage() {
  const session = await requirePageSession("JUDGE");
  const [assignments, scores] = await Promise.all([
    prisma.judgeAssignment.findMany({
      where: { judgeId: session.userId },
      include: { team: { include: { track: true } } },
    }),
    prisma.score.findMany({
      where: { judgeId: session.userId },
      include: { team: { select: { name: true } } },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const submitted = scores.filter((s) => s.status === "SUBMITTED").length;
  const completionPct =
    assignments.length > 0 ? Math.round((submitted / assignments.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Summary"
        title="Judging Progress"
        description="Overview of your submitted evaluations and saved drafts."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label="Completion rate" value={`${completionPct}%`} tone={completionPct === 100 ? "sage" : "accent"} />
        <StatTile label="Submitted" value={`${submitted} / ${assignments.length}`} tone="sage" />
        <StatTile label="Drafts" value={scores.filter((s) => s.status === "DRAFT").length} tone="amber" />
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            <tr>
              <th className="px-4 py-3">Team</th>
              <th className="px-4 py-3">Weighted Score</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Last Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {scores.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-medium text-ink">{s.team.name}</td>
                <td className="px-4 py-3 font-mono font-semibold text-ink">
                  {s.weightedTotal.toFixed(2)} / 100
                </td>
                <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                <td className="px-4 py-3 text-ink-muted">{formatDateTime(s.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
