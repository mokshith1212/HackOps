import Link from "next/link";
import { CalendarDays, MapPin, Users, ArrowRight } from "lucide-react";
import { PublicNav } from "@/components/layout/public-nav";
import { Card, StatusBadge, Button } from "@/components/ui/primitives";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PublicEventsPage() {
  const events = await prisma.event.findMany({
    where: { status: { not: "DRAFT" } },
    include: {
      tracks: true,
      organizer: { select: { name: true, organization: true } },
      _count: { select: { registrations: true, teams: true } },
    },
    orderBy: [{ status: "asc" }, { startsAt: "asc" }],
  });

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNav />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-8 border-b border-border pb-6">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
            Directory
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
            Active & Upcoming Hackathons
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Explore tracks, schedules, and open registrations powered by HackOps.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {events.map((event) => (
            <Card key={event.id} className="flex flex-col justify-between p-6">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-medium text-ink">{event.title}</h2>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Hosted by {event.organizer.organization ?? event.organizer.name}
                    </p>
                  </div>
                  <StatusBadge status={event.status} />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                  {event.tagline}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {event.tracks.map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: t.colorHex }}
                      />
                      {t.name}
                    </span>
                  ))}
                </div>

                <div className="mt-5 grid gap-2 border-t border-border pt-4 text-xs text-ink-secondary sm:grid-cols-3">
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-ink-muted" />
                    {formatDate(event.startsAt)}
                  </span>
                  <span className="flex items-center gap-1.5 truncate">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                    <span className="truncate">{event.venue}</span>
                  </span>
                  <span className="flex items-center gap-1.5 font-mono">
                    <Users className="h-3.5 w-3.5 text-ink-muted" />
                    {event._count.registrations}/{event.maxParticipants}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between">
                <span className="text-xs text-ink-muted">
                  {event._count.teams} teams formed
                </span>
                <Link href={`/events/${event.slug}`}>
                  <Button variant="secondary" size="sm">
                    View details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
