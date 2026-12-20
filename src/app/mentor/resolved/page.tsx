import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/server-helpers";
import { Card, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MentorResolvedPage() {
  const session = await requirePageSession("MENTOR");
  const tickets = await prisma.mentorTicket.findMany({
    where: { status: "RESOLVED", claimedById: session.userId },
    include: { team: { select: { name: true } }, track: { select: { name: true } } },
    orderBy: { resolvedAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        eyebrow="History"
        title="Resolved Tickets"
        description="Log of completed mentoring sessions and recorded feedback notes."
      />
      <div className="space-y-3">
        {tickets.length === 0 ? (
          <Card className="p-8 text-center text-xs text-ink-muted">No resolved tickets yet.</Card>
        ) : (
          tickets.map((t) => (
            <Card key={t.id} className="p-5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{t.title}</p>
                  <p className="text-ink-muted">
                    Table {t.tableNumber}
                    {t.team ? ` · ${t.team.name}` : ""}
                    {t.resolvedAt ? ` · Resolved ${formatDateTime(t.resolvedAt)}` : ""}
                  </p>
                </div>
                <StatusBadge status={t.status} />
              </div>
              {t.feedbackNotes && (
                <p className="mt-3 rounded-md border border-sage-line bg-sage-soft px-3 py-2 text-ink">
                  {t.feedbackNotes}
                </p>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
