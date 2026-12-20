import Link from "next/link";
import { ArrowUpRight, Clock, LifeBuoy } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getPrimaryActiveEvent, requirePageSession } from "@/lib/server-helpers";
import {
  Badge,
  Button,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MentorOverviewPage() {
  const session = await requirePageSession("MENTOR");
  const { activeEvent } = await getPrimaryActiveEvent();

  const [tickets, availability] = activeEvent
    ? await Promise.all([
        prisma.mentorTicket.findMany({
          where: { eventId: activeEvent.id },
          include: {
            team: { select: { name: true } },
            track: { select: { name: true, colorHex: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.mentorAvailability.findUnique({
          where: {
            eventId_mentorId: { eventId: activeEvent.id, mentorId: session.userId },
          },
        }),
      ])
    : [[], null];

  const pendingQueue = tickets.filter((t) => t.status === "PENDING");
  const myActive = tickets.filter(
    (t) => t.claimedById === session.userId && ["CLAIMED", "IN_PROGRESS"].includes(t.status)
  );
  const myResolved = tickets.filter(
    (t) => t.claimedById === session.userId && t.status === "RESOLVED"
  );

  return (
    <div className="space-y-9 animate-fade-in">
      {/* Mentor Availability-First Header */}
      <header className="flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
            {activeEvent?.title ?? "Mentor Dispatch"}
          </p>
          <h1 className="font-display text-[30px] font-medium leading-[1.1] tracking-[-0.03em] text-ink">
            Floor Triage Desk
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-[13px] text-ink-secondary">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
              <span
                className={`h-2 w-2 rounded-full ${
                  availability?.isAvailable ? "bg-sage" : "bg-amber"
                }`}
              />
              {availability?.isAvailable ? "Available for new requests" : "Marked busy"}
            </span>
            {availability?.location && <span>· {availability.location}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/mentor/availability">
            <Button variant="secondary">
              <Clock className="h-3.5 w-3.5" />
              Availability
            </Button>
          </Link>
          <Link href="/mentor/queue">
            <Button variant="accent">
              <LifeBuoy className="h-3.5 w-3.5" />
              Live Queue ({pendingQueue.length})
            </Button>
          </Link>
        </div>
      </header>

      {/* Queue Triage Layout: Open Queue (Main) + Active/Resolved (Rail) */}
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Incoming Requests */}
        <section className="lg:col-span-7">
          <div className="mb-3 flex items-baseline justify-between border-b border-border pb-2.5">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-[18px] font-medium tracking-[-0.02em] text-ink">
                Incoming Help Requests
              </h2>
              <span className="font-display text-sm font-medium text-accent tabular-nums">
                {pendingQueue.length}
              </span>
            </div>
            <Link
              href="/mentor/queue"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              Claim tickets <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {pendingQueue.length === 0 ? (
            <p className="py-8 text-[13px] text-ink-secondary">
              Queue is currently clear. New table requests appear live inside the queue view.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {pendingQueue.map((t) => (
                <div key={t.id} className="flex items-start justify-between gap-4 py-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="mt-0.5 shrink-0 rounded-[3px] bg-ink px-2 py-1 font-display text-xs font-semibold text-canvas tabular-nums">
                      {t.tableNumber}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-ink leading-snug">{t.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">{t.description}</p>
                      <p className="mt-1.5 text-[11px] text-ink-secondary">
                        {t.team?.name ?? "Team"} · {t.track?.name ?? "General"} · {formatDateTime(t.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {t.priority === "HIGH" ? (
                      <Badge tone="crimson">Urgent</Badge>
                    ) : (
                      <StatusBadge status={t.status} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: My Active Tickets & Recently Resolved */}
        <div className="space-y-8 lg:col-span-5">
          <section className="rounded-[6px] border border-border bg-surface p-5">
            <div className="flex items-baseline justify-between border-b border-border pb-3">
              <h2 className="font-display text-[17px] font-medium tracking-[-0.02em] text-ink">
                My Active Tickets
              </h2>
              <span className="font-display text-sm font-semibold text-ink tabular-nums">
                {myActive.length}
              </span>
            </div>
            {myActive.length === 0 ? (
              <p className="pt-4 text-xs text-ink-secondary">
                No tickets currently claimed by you.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {myActive.map((t) => (
                  <div key={t.id} className="flex items-start justify-between gap-3 py-3 text-[13px]">
                    <div className="min-w-0">
                      <p className="font-medium text-ink truncate">{t.title}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Table {t.tableNumber} {t.team ? `· ${t.team.name}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-baseline justify-between border-b border-border pb-2.5">
              <h2 className="font-display text-[17px] font-medium tracking-[-0.02em] text-ink">
                Recently Resolved
              </h2>
              <Link
                href="/mentor/resolved"
                className="text-xs font-medium text-ink-secondary hover:text-ink"
              >
                Full log ({myResolved.length})
              </Link>
            </div>
            {myResolved.length === 0 ? (
              <p className="text-xs text-ink-secondary">No resolved sessions logged yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {myResolved.slice(0, 4).map((t) => (
                  <div key={t.id} className="py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">{t.title}</span>
                      <span className="shrink-0 text-ink-secondary tabular-nums">
                        {t.tableNumber}
                      </span>
                    </div>
                    {t.feedbackNotes && (
                      <p className="mt-1 line-clamp-2 text-ink-secondary">{t.feedbackNotes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
