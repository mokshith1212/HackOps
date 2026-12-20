import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, MapPin, Trophy, Users } from "lucide-react";
import { PublicNav } from "@/components/layout/public-nav";
import { CountdownTimer } from "@/components/layout/countdown-timer";
import { Badge, Button, Card, StatusBadge } from "@/components/ui/primitives";
import { prisma } from "@/lib/prisma";
import { computeLeaderboard } from "@/lib/scoring";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const event = await prisma.event.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: {
      tracks: true,
      organizer: { select: { name: true, organization: true } },
      rubric: { include: { criteria: { orderBy: { sortOrder: "asc" } } } },
      _count: { select: { registrations: true, teams: true, submissions: true } },
    },
  });

  if (!event) notFound();

  let leaderboard: ReturnType<typeof computeLeaderboard> | null = null;
  if (event.leaderboardPublished) {
    const [teams, scores] = await Promise.all([
      prisma.team.findMany({
        where: { eventId: event.id },
        include: {
          track: { select: { name: true, colorHex: true } },
          submission: { select: { title: true } },
        },
      }),
      prisma.score.findMany({
        where: { eventId: event.id },
        include: { judge: { select: { id: true, name: true } } },
      }),
    ]);
    leaderboard = computeLeaderboard(
      teams,
      scores.map((s) => ({
        id: s.id,
        judgeId: s.judgeId,
        judgeName: s.judge.name,
        teamId: s.teamId,
        weightedTotal: s.weightedTotal,
        status: s.status,
        criterionScoresJson: s.criterionScoresJson,
        notes: null,
        submittedAt: s.submittedAt,
      }))
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNav />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Link
          href="/events"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All events
        </Link>

        <div className="flex flex-col justify-between gap-5 border-b border-border pb-6 md:flex-row md:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <StatusBadge status={event.status} />
              <span className="text-xs text-ink-muted">
                {event.organizer.organization ?? event.organizer.name}
              </span>
            </div>
            <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
              {event.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-secondary">{event.tagline}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <CountdownTimer deadline={event.submissionDeadline.toISOString()} />
            <Link href="/participant/events">
              <Button>Register / Open Hub</Button>
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <Card className="p-6">
              <h2 className="text-sm font-semibold text-ink">About the event</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                {event.description}
              </p>
            </Card>

            <Card className="p-6">
              <h2 className="text-sm font-semibold text-ink">Competition Tracks</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {event.tracks.map((track) => (
                  <div
                    key={track.id}
                    className="rounded-md border border-border bg-canvas/60 p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: track.colorHex }}
                      />
                      <h3 className="text-sm font-medium text-ink">{track.name}</h3>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      {track.description}
                    </p>
                  </div>
                ))}
              </div>
            </Card>

            {event.rubric && (
              <Card className="p-6">
                <h2 className="text-sm font-semibold text-ink">Judging Rubric</h2>
                <p className="mt-1 text-xs text-ink-secondary">{event.rubric.description}</p>
                <div className="mt-4 divide-y divide-border rounded-md border border-border">
                  {event.rubric.criteria.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-4 px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-ink">{c.name}</p>
                        <p className="text-xs text-ink-secondary">{c.description}</p>
                      </div>
                      <Badge tone="neutral" className="font-mono">
                        {c.weight}%
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {event.leaderboardPublished && leaderboard && (
              <Card className="p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-accent" />
                  <h2 className="text-sm font-semibold text-ink">Published Leaderboard</h2>
                </div>
                <div className="divide-y divide-border rounded-md border border-border">
                  {leaderboard.entries
                    .filter((e) => e.rank !== null)
                    .map((entry) => (
                      <div key={entry.teamId} className="flex items-center justify-between px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="w-7 font-mono text-sm font-semibold text-ink-muted">
                            #{entry.rank}
                          </span>
                          <div>
                            <p className="text-sm font-medium text-ink">{entry.teamName}</p>
                            <p className="text-xs text-ink-secondary">
                              {entry.submissionTitle ?? entry.trackName}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                          {entry.normalizedAverage?.toFixed(2)}
                        </span>
                      </div>
                    ))}
                </div>
              </Card>
            )}
          </div>

          <div className="space-y-4 lg:col-span-4">
            <Card className="p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Key Details
              </h2>
              <dl className="mt-4 space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 text-ink-muted" />
                  <div>
                    <dt className="text-ink-muted">Venue</dt>
                    <dd className="font-medium text-ink">{event.venue}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <CalendarDays className="mt-0.5 h-3.5 w-3.5 text-ink-muted" />
                  <div>
                    <dt className="text-ink-muted">Event Schedule</dt>
                    <dd className="font-medium text-ink">
                      {formatDateTime(event.startsAt)} — {formatDateTime(event.endsAt)}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-3.5 w-3.5 text-ink-muted" />
                  <div>
                    <dt className="text-ink-muted">Submission Deadline</dt>
                    <dd className="font-medium text-ink">
                      {formatDateTime(event.submissionDeadline)}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Users className="mt-0.5 h-3.5 w-3.5 text-ink-muted" />
                  <div>
                    <dt className="text-ink-muted">Participation</dt>
                    <dd className="font-mono font-medium text-ink">
                      {event._count.registrations} / {event.maxParticipants} registered
                    </dd>
                    <dd className="text-ink-secondary">
                      {event._count.teams} teams · max {event.maxTeamSize} members
                    </dd>
                  </div>
                </div>
              </dl>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
