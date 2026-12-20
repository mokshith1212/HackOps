import { prisma } from "@/lib/prisma";
import { getPrimaryEventForOrganizer, requirePageSession } from "@/lib/server-helpers";
import { Badge, Card, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { ExternalLink } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OrganizerTeamsPage() {
  const session = await requirePageSession("ORGANIZER");
  const { activeEvent } = await getPrimaryEventForOrganizer(session.userId);

  const teams = activeEvent
    ? await prisma.team.findMany({
        where: { eventId: activeEvent.id },
        include: {
          track: true,
          members: { include: { user: { select: { name: true, email: true } } } },
          submission: true,
        },
        orderBy: { name: "asc" },
      })
    : [];

  return (
    <div>
      <PageHeader
        eyebrow={activeEvent?.title ?? "Operations"}
        title="Teams & Submissions"
        description="Inspect team rosters, assigned table numbers, recruiting status, and submitted project artifacts."
      />

      <div className="grid gap-4 md:grid-cols-2">
        {teams.map((team) => (
          <Card key={team.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-ink">{team.name}</h2>
                  {team.tableNumber && (
                    <Badge tone="neutral" className="font-mono">
                      Table {team.tableNumber}
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-ink-secondary">{team.tagline}</p>
              </div>
              {team.submission ? (
                <StatusBadge status="SUBMITTED" />
              ) : (
                <Badge tone="amber">Pending submission</Badge>
              )}
            </div>

            {team.track && (
              <div className="mt-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: team.track.colorHex }}
                  />
                  {team.track.name}
                </span>
              </div>
            )}

            <div className="mt-4 border-t border-border pt-3">
              <p className="text-[11px] font-medium text-ink-muted">
                Members ({team.members.length}/{activeEvent?.maxTeamSize ?? 4})
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {team.members.map((m) => (
                  <span
                    key={m.id}
                    className="rounded border border-border bg-canvas px-2 py-0.5 text-xs text-ink"
                  >
                    {m.user.name}
                    {m.role === "LEADER" ? " ★" : ""}
                  </span>
                ))}
              </div>
            </div>

            {team.submission && (
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-3 text-xs">
                <a
                  href={team.submission.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                >
                  GitHub <ExternalLink className="h-3 w-3" />
                </a>
                {team.submission.demoUrl && (
                  <a
                    href={team.submission.demoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink"
                  >
                    Demo <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {team.submission.pitchDeckUrl && (
                  <a
                    href={team.submission.pitchDeckUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink"
                  >
                    Pitch Deck <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
