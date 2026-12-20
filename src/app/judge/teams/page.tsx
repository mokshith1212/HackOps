import Link from "next/link";
import { ExternalLink, Scale } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/server-helpers";
import { safeJsonArray } from "@/lib/utils";
import { Badge, Button, Card, PageHeader } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function JudgeTeamsPage() {
  const session = await requirePageSession("JUDGE");
  const assignments = await prisma.judgeAssignment.findMany({
    where: { judgeId: session.userId },
    include: {
      team: {
        include: {
          track: true,
          members: { include: { user: { select: { name: true } } } },
          submission: true,
        },
      },
    },
    orderBy: { assignedAt: "asc" },
  });

  return (
    <div>
      <PageHeader
        eyebrow="Evaluation Scope"
        title="Assigned Teams"
        description="Review repository links, demo videos, and pitch decks strictly for teams assigned to you."
      />

      <div className="grid gap-4 md:grid-cols-2">
        {assignments.map(({ team }) => {
          const stack = safeJsonArray(team.submission?.techStack);
          return (
            <Card key={team.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-xl font-medium text-ink">{team.name}</h2>
                    <p className="text-xs text-ink-muted">
                      {team.track?.name ?? "General"}
                      {team.tableNumber ? ` · Table ${team.tableNumber}` : ""}
                    </p>
                  </div>
                  <Badge tone={team.submission ? "sage" : "amber"}>
                    {team.submission ? "Submitted" : "No submission"}
                  </Badge>
                </div>

                {team.submission && (
                  <>
                    <h3 className="mt-3 text-sm font-semibold text-ink">{team.submission.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      {team.submission.summary}
                    </p>
                    {stack.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {stack.map((tech) => (
                          <Badge key={tech} tone="neutral">{tech}</Badge>
                        ))}
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap gap-3 text-xs">
                      <a
                        href={team.submission.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                      >
                        GitHub Repo <ExternalLink className="h-3 w-3" />
                      </a>
                      {team.submission.demoUrl && (
                        <a
                          href={team.submission.demoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink"
                        >
                          Demo Video <ExternalLink className="h-3 w-3" />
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
                  </>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
                <span className="text-[11px] text-ink-muted">
                  {team.members.map((m) => m.user.name).join(", ")}
                </span>
                <Link href={`/judge/scorecards?teamId=${team.id}`}>
                  <Button size="sm" variant="secondary">
                    <Scale className="h-3.5 w-3.5" />
                    Evaluate
                  </Button>
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
