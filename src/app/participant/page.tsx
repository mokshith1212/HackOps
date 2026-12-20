import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  FolderGit2,
  LifeBuoy,
  MapPin,
  QrCode,
  UsersRound,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/server-helpers";
import {
  Badge,
  Button,
  EmptyState,
  StatusBadge,
} from "@/components/ui/primitives";
import { CountdownTimer } from "@/components/layout/countdown-timer";
import { formatDate, formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ParticipantDashboardPage() {
  const session = await requirePageSession("PARTICIPANT");

  const registration = await prisma.registration.findFirst({
    where: { userId: session.userId },
    include: {
      event: true,
      checkIns: true,
    },
    orderBy: { registeredAt: "desc" },
  });

  const membership = registration
    ? await prisma.teamMember.findFirst({
        where: { userId: session.userId, team: { eventId: registration.eventId } },
        include: {
          team: {
            include: {
              track: true,
              members: { include: { user: { select: { name: true, role: true } } } },
              submission: true,
              joinRequests: { where: { status: "PENDING" } },
            },
          },
        },
      })
    : null;

  const tickets = registration
    ? await prisma.mentorTicket.findMany({
        where: {
          eventId: registration.eventId,
          OR: [
            { createdById: session.userId },
            ...(membership ? [{ teamId: membership.teamId }] : []),
          ],
        },
        include: { claimedBy: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 4,
      })
    : [];

  if (!registration) {
    return (
      <div className="py-4 animate-fade-in">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
          Participant Hub
        </p>
        <h1 className="mt-1 font-display text-[30px] font-medium tracking-[-0.025em] text-ink">
          Welcome, {session.name}
        </h1>
        <div className="mt-8">
          <EmptyState
            title="No active event registration"
            description="Explore open hackathons to enroll and unlock your QR pass, team formation, mentor help, and submissions."
            action={
              <Link href="/participant/events">
                <Button variant="accent">Explore events</Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const checkedIn = registration.checkIns.some((c) => c.type === "CHECK_IN");
  const pendingJoinReqs = membership?.role === "LEADER" ? membership.team.joinRequests.length : 0;
  const deadlinePassed = new Date() > registration.event.submissionDeadline;

  return (
    <div className="space-y-9 animate-fade-in">
      {/* Compact Event Briefing Header */}
      <header className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
            <span>{registration.event.title}</span>
            <span className="h-3 w-px bg-border-strong" />
            <StatusBadge status={registration.event.status} />
          </div>
          <h1 className="font-display text-[30px] font-medium leading-[1.1] tracking-[-0.03em] text-ink sm:text-[34px]">
            Ready to build, {session.name.split(" ")[0]}.
          </h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatDate(registration.event.startsAt)} – {formatDate(registration.event.endsAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              {registration.event.venue}
            </span>
          </div>
        </div>
        <CountdownTimer deadline={registration.event.submissionDeadline.toISOString()} label="Submission closes" />
      </header>

      {/* Asymmetric Participant Workspace: Ticket Pass Column + Team/Submission Column */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Digital Pass Stub (High-priority on-site credential) */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="overflow-hidden rounded-[6px] border border-border-strong bg-surface">
            <div className="flex items-center justify-between bg-ink px-5 py-3.5 text-canvas">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-canvas/80">
                Event Pass
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                <span className={`h-1.5 w-1.5 rounded-full ${checkedIn ? "bg-sage" : "bg-accent"}`} />
                {checkedIn ? "Checked in" : "Pending scan"}
              </span>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <p className="text-[11px] text-ink-secondary">Reference code</p>
                <p className="mt-1 font-display text-[26px] font-semibold tracking-[0.02em] text-ink tabular-nums">
                  {registration.passCode}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 border-y border-dashed border-border-strong py-3 text-xs">
                <div>
                  <p className="text-ink-secondary">Dietary</p>
                  <p className="mt-0.5 font-medium text-ink">{registration.dietaryNotes ?? "Standard"}</p>
                </div>
                <div>
                  <p className="text-ink-secondary">T-shirt</p>
                  <p className="mt-0.5 font-medium text-ink">{registration.tshirtSize ?? "M"}</p>
                </div>
              </div>
              <div className="space-y-1.5 text-xs">
                <p className="text-ink-secondary">
                  {registration.checkIns.length} entitlement{registration.checkIns.length === 1 ? "" : "s"} redeemed on-site
                </p>
                <Link href="/participant/pass" className="block pt-1">
                  <Button variant="primary" className="w-full">
                    <QrCode className="h-3.5 w-3.5" />
                    Show QR code
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-4 text-xs">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Shortcuts
            </p>
            <Link
              href="/participant/events"
              className="flex items-center justify-between py-1.5 text-ink hover:text-accent"
            >
              <span>Browse other events</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-ink-secondary" />
            </Link>
            <Link
              href="/participant/profile"
              className="flex items-center justify-between py-1.5 text-ink hover:text-accent"
            >
              <span>Update skills & bio</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-ink-secondary" />
            </Link>
          </div>
        </aside>

        {/* Right: Team, Submission Progress, and Mentor Help */}
        <div className="space-y-8 lg:col-span-8">
          {/* Submission Callout Banner */}
          <section className="flex flex-col justify-between gap-4 border-b border-border pb-7 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
                Project Submission
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-[22px] font-medium tracking-[-0.02em] text-ink">
                  {membership?.team.submission ? membership.team.submission.title : "No submission uploaded yet"}
                </h2>
                {membership?.team.submission ? (
                  <Badge tone="sage">
                    <CheckCircle2 className="h-3 w-3" />
                    Saved
                  </Badge>
                ) : (
                  <Badge tone={deadlinePassed ? "crimson" : "amber"}>
                    {deadlinePassed ? "Locked" : "Pending"}
                  </Badge>
                )}
              </div>
              <p className="text-[13px] text-ink-secondary">
                {membership?.team.submission
                  ? `Last updated ${formatDateTime(membership.team.submission.updatedAt)} · Server locks edits after deadline.`
                  : "Upload your GitHub repository, demo video, and pitch deck before the countdown hits zero."}
              </p>
            </div>
            <Link href="/participant/submission" className="shrink-0">
              <Button variant={membership?.team.submission ? "secondary" : "accent"}>
                <FolderGit2 className="h-3.5 w-3.5" />
                {membership?.team.submission ? "Edit submission" : "Submit project"}
              </Button>
            </Link>
          </section>

          {/* Team Roster Section */}
          <section className="border-b border-border pb-7">
            <div className="mb-4 flex items-baseline justify-between">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-[18px] font-medium tracking-[-0.02em] text-ink">
                  {membership ? `Team ${membership.team.name}` : "Team Formation"}
                </h2>
                {membership?.team.tableNumber && (
                  <Badge tone="neutral">Table {membership.team.tableNumber}</Badge>
                )}
                {pendingJoinReqs > 0 && (
                  <Badge tone="accent">{pendingJoinReqs} request{pendingJoinReqs === 1 ? "" : "s"}</Badge>
                )}
              </div>
              <Link
                href="/participant/team"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                {membership ? "Manage team" : "Find teammates"} <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {membership ? (
              <div className="divide-y divide-border">
                {membership.team.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-2.5 text-[13px]">
                    <span className="font-medium text-ink">{m.user.name}</span>
                    <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-secondary">
                      {m.role}
                    </span>
                  </div>
                ))}
                <p className="pt-2.5 text-xs text-ink-secondary">
                  {membership.team.members.length} of {registration.event.maxTeamSize} seats filled
                  {membership.team.track ? ` · Track: ${membership.team.track.name}` : ""}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-start justify-between gap-3 rounded-[4px] bg-subtle/60 px-4 py-4 sm:flex-row sm:items-center">
                <p className="text-[13px] text-ink-secondary">
                  You haven&apos;t joined a team yet. Browse recruiting teams filtered by skills and tracks.
                </p>
                <Link href="/participant/team">
                  <Button variant="secondary" size="sm">
                    <UsersRound className="h-3.5 w-3.5" />
                    Browse teams
                  </Button>
                </Link>
              </div>
            )}
          </section>

          {/* Mentor Assistance Section */}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-display text-[18px] font-medium tracking-[-0.02em] text-ink">
                Mentor Assistance
              </h2>
              <Link
                href="/participant/mentors"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <LifeBuoy className="h-3.5 w-3.5" />
                Request help
              </Link>
            </div>
            {tickets.length === 0 ? (
              <p className="text-[13px] text-ink-secondary">
                No active help tickets. Submit your table number and blocker anytime to reach a mentor.
              </p>
            ) : (
              <div className="divide-y divide-border border-t border-border">
                {tickets.map((t) => (
                  <div key={t.id} className="flex items-start justify-between gap-4 py-3 text-[13px]">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{t.title}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Table {t.tableNumber}
                        {t.claimedBy ? ` · Assigned to ${t.claimedBy.name}` : " · Waiting in queue"}
                      </p>
                    </div>
                    <StatusBadge status={t.status} />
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
