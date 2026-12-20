import Link from "next/link";
import { ArrowRight, ArrowUpRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { PublicNav } from "@/components/layout/public-nav";
import { HackOpsLogo } from "@/components/layout/logo";
import { Button } from "@/components/ui/primitives";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const activeEvent = await prisma.event.findFirst({
    where: { status: { in: ["LIVE", "REGISTRATION_OPEN", "JUDGING"] } },
    include: {
      tracks: true,
      _count: {
        select: { registrations: true, teams: true, submissions: true, mentorTickets: true },
      },
    },
    orderBy: { startsAt: "asc" },
  });

  const capabilities = [
    {
      index: "01",
      title: "QR Passes & Entitlements",
      description:
        "SHA-256 hashed passes prevent duplicate check-ins, meal redemptions, and swag kits through atomic database transactions.",
    },
    {
      index: "02",
      title: "Structured Team Formation",
      description:
        "Filter recruiting teams by track and skill set. Leaders review join requests with capacity caps enforced on the server.",
    },
    {
      index: "03",
      title: "Real-Time Mentor Queue",
      description:
        "Table-tagged tickets stream live via SSE. Optimistic locking guarantees two mentors never claim the same request.",
    },
    {
      index: "04",
      title: "Server-Locked Submissions",
      description:
        "Validate repository, demo video, and pitch deck URLs with a live countdown. Late modifications are rejected by the API.",
    },
    {
      index: "05",
      title: "Weighted Rubric Judging",
      description:
        "Independent scorecards calculate weighted totals and apply z-score normalization without modifying judges' raw scores.",
    },
    {
      index: "06",
      title: "Sponsorship & Budget Control",
      description:
        "Track confirmed sponsors against categorized expenses across venue, food, prizes, and swag with automatic overrun alerts.",
    },
  ];

  const roles = [
    {
      role: "Organizer",
      summary: "Run check-ins, monitor the mentor queue, manage rubrics, resolve ties, and reconcile sponsors against budget.",
      href: "/login?role=organizer",
    },
    {
      role: "Participant",
      summary: "Register once, form a balanced team, present your encrypted QR pass, request help, and submit before lock.",
      href: "/login?role=participant",
    },
    {
      role: "Mentor",
      summary: "Broadcast availability, filter incoming table requests by track, claim tickets atomically, and leave notes.",
      href: "/login?role=mentor",
    },
    {
      role: "Judge",
      summary: "Evaluate strictly assigned teams using a focused weighted scorecard, blind to other judges' scores.",
      href: "/login?role=judge",
    },
  ];

  const workflows = [
    { step: "01", title: "Register & issue pass", detail: "Participants enroll and receive an encrypted QR credential with a public reference code." },
    { step: "02", title: "Form teams", detail: "Creators open recruiting slots; join requests update membership transactionally." },
    { step: "03", title: "Operate on-site floor", detail: "Check-in desk validates meals and badges while mentors triage table-tagged tickets." },
    { step: "04", title: "Submit before lock", detail: "Teams upload repos and demos before the server-enforced deadline." },
    { step: "05", title: "Score & publish", detail: "Judges evaluate independently; ties are flagged for explicit organizer review." },
  ];

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNav />

      {/* Swiss Editorial Hero */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">
                Open-Source Event Operations
              </p>
              <h1 className="font-display text-[38px] font-medium leading-[1.06] tracking-[-0.035em] text-ink sm:text-[52px]">
                Everything behind a successful hackathon, in one place.
              </h1>
              <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-ink-secondary">
                From registrations and team formation to mentor support, QR check-ins, and
                calibrated judging — HackOps replaces scattered forms and spreadsheets with a
                single operational workspace.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/login">
                  <Button variant="accent" size="lg">
                    Explore live demo
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/events">
                  <Button variant="secondary" size="lg">
                    Browse events
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-4">
              <div className="border-t border-border-strong pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
                  <span>Live Snapshot</span>
                  <span className="inline-flex items-center gap-1.5 text-[#515A46]">
                    <span className="h-1.5 w-1.5 rounded-full bg-sage animate-pulse-subtle" />
                    {activeEvent ? formatDate(activeEvent.startsAt) : "LIVE"}
                  </span>
                </div>
                <p className="mt-2 font-display text-lg font-medium text-ink">
                  {activeEvent?.title ?? "Meridian Hack 2026"}
                </p>

                <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border pt-4">
                  <div>
                    <dt className="text-[11px] text-ink-secondary">Registered</dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium text-ink tabular-nums">
                      {activeEvent?._count.registrations ?? 0}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-ink-secondary">Active teams</dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium text-ink tabular-nums">
                      {activeEvent?._count.teams ?? 0}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-ink-secondary">Submissions</dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium text-accent tabular-nums">
                      {activeEvent?._count.submissions ?? 0}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-ink-secondary">Mentor tickets</dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium text-[#515A46] tabular-nums">
                      {activeEvent?._count.mentorTickets ?? 0}
                    </dd>
                  </div>
                </dl>

                {activeEvent && (
                  <Link
                    href={`/events/${activeEvent.slug}`}
                    className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-ink hover:text-accent"
                  >
                    Inspect event schedule <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </div>
          </div>

          <p className="mt-10 flex items-center gap-2 border-t border-border pt-5 text-xs text-ink-secondary">
            <ShieldCheck className="h-3.5 w-3.5 text-sage" />
            Server-enforced role permissions, atomic transactions, and live relational data across all four workspaces.
          </p>
        </div>
      </section>

      {/* Problem Comparison */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              The Problem
            </p>
            <h2 className="mt-2 font-display text-[26px] font-medium leading-[1.15] tracking-[-0.025em] text-ink">
              Operations fall apart across disconnected tools.
            </h2>
          </div>
          <div className="divide-y divide-border lg:col-span-8">
            {[
              { from: "Forms & spreadsheets", to: "One normalized event registry with team membership rules." },
              { from: "Paper meal & swag lists", to: "Atomic QR redemption that blocks duplicate scans." },
              { from: "Chat threads for mentors", to: "Queue-based tickets with ownership locking and wait metrics." },
              { from: "Manual judging sheets", to: "Weighted rubrics, z-score calibration, and explicit tie review." },
            ].map((item) => (
              <div
                key={item.from}
                className="grid gap-2 py-4 first:pt-0 sm:grid-cols-12 sm:items-center"
              >
                <p className="text-xs font-medium text-ink-secondary line-through sm:col-span-4">
                  {item.from}
                </p>
                <p className="flex items-start gap-2 text-[13.5px] text-ink sm:col-span-8">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                  <span>{item.to}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Capabilities
            </p>
            <h2 className="mt-2 font-display text-[28px] font-medium tracking-[-0.025em] text-ink">
              Built for real event-day constraints.
            </h2>
          </div>
          <div className="mt-10 grid gap-x-10 gap-y-8 border-t border-border pt-8 sm:grid-cols-2 lg:grid-cols-3">
            {capabilities.map((cap) => (
              <div key={cap.index}>
                <span className="font-display text-xs font-semibold text-accent tabular-nums">
                  {cap.index}
                </span>
                <h3 className="mt-2 font-display text-[17px] font-medium tracking-[-0.015em] text-ink">
                  {cap.title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-secondary">
                  {cap.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Four Role Workspaces */}
      <section id="roles" className="border-b border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
                Workspaces
              </p>
              <h2 className="mt-2 font-display text-[28px] font-medium tracking-[-0.025em] text-ink">
                Four distinct roles, one source of truth.
              </h2>
            </div>
            <Link href="/login" className="text-xs font-medium text-accent hover:underline">
              Try any demo role →
            </Link>
          </div>
          <div className="mt-10 divide-y divide-border border-y border-border">
            {roles.map((r) => (
              <Link
                key={r.role}
                href={r.href}
                className="group grid gap-2 py-5 transition-colors hover:bg-canvas/60 sm:grid-cols-12 sm:items-center sm:px-3"
              >
                <span className="font-display text-lg font-medium text-ink sm:col-span-3">
                  {r.role}
                </span>
                <p className="text-[13.5px] text-ink-secondary sm:col-span-7">{r.summary}</p>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-ink group-hover:text-accent sm:col-span-2 sm:justify-end">
                  Open demo <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* End-to-End Lifecycle */}
      <section id="workflows" className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Lifecycle
            </p>
            <h2 className="mt-2 font-display text-[28px] font-medium tracking-[-0.025em] text-ink">
              From check-in desk to final leaderboard.
            </h2>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {workflows.map((w) => (
              <div key={w.step} className="border-t border-border-strong pt-4">
                <span className="font-display text-xs font-semibold text-accent tabular-nums">
                  {w.step}
                </span>
                <h3 className="mt-2 font-display text-[15px] font-medium text-ink">{w.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{w.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-ink">
              Ready to run your next hackathon cleanly?
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Create an organizer account or sign in with pre-seeded demo credentials for any role.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/register">
              <Button variant="accent" size="lg">Get started</Button>
            </Link>
            <Link href="/login">
              <Button variant="secondary" size="lg">Demo sign-in</Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-8 text-xs text-ink-secondary sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-4">
            <HackOpsLogo href="/" compact />
            <span>Open-Source Hackathon & Event Operations Hub</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/events" className="hover:text-ink">
              Events
            </Link>
            <Link href="/login" className="hover:text-ink">
              Sign in
            </Link>
            <span className="font-display text-[11px] font-medium">SEM Project · Next.js + Prisma</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
