"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Settings,
  User,
  X,
  Check,
  CalendarDays,
} from "lucide-react";
import { HackOpsLogo } from "./logo";
import { cn, getInitials } from "@/lib/utils";
import { ROLE_LABELS, type UserRole } from "@/lib/constants";
import { useToast } from "@/components/ui/toast";

interface SubNavItem {
  label: string;
  href: string;
  matchExact?: boolean;
}

interface TopNavItem {
  label: string;
  href: string;
  matchPrefixes: string[];
  matchExact?: boolean;
  subNav?: SubNavItem[];
}

const NAV_BY_ROLE: Record<UserRole, TopNavItem[]> = {
  ORGANIZER: [
    { label: "Overview", href: "/organizer", matchPrefixes: ["/organizer"], matchExact: true },
    { label: "Participants", href: "/organizer/participants", matchPrefixes: ["/organizer/participants"] },
    { label: "Teams", href: "/organizer/teams", matchPrefixes: ["/organizer/teams"] },
    {
      label: "Operations",
      href: "/organizer/scanner",
      matchPrefixes: [
        "/organizer/scanner",
        "/organizer/mentors",
        "/organizer/events",
        "/organizer/analytics",
      ],
      subNav: [
        { label: "Check-ins & QR", href: "/organizer/scanner" },
        { label: "Mentor Queue", href: "/organizer/mentors" },
        { label: "Events & Tracks", href: "/organizer/events" },
        { label: "Analytics", href: "/organizer/analytics" },
      ],
    },
    { label: "Judging", href: "/organizer/judging", matchPrefixes: ["/organizer/judging"] },
    {
      label: "Finance",
      href: "/organizer/budget",
      matchPrefixes: ["/organizer/budget", "/organizer/sponsors"],
      subNav: [
        { label: "Budget Ledger", href: "/organizer/budget" },
        { label: "Sponsors", href: "/organizer/sponsors" },
      ],
    },
  ],
  PARTICIPANT: [
    { label: "Overview", href: "/participant", matchPrefixes: ["/participant"], matchExact: true },
    { label: "Events", href: "/participant/events", matchPrefixes: ["/participant/events"] },
    { label: "Team", href: "/participant/team", matchPrefixes: ["/participant/team"] },
    { label: "Pass", href: "/participant/pass", matchPrefixes: ["/participant/pass"] },
    { label: "Mentors", href: "/participant/mentors", matchPrefixes: ["/participant/mentors"] },
    { label: "Submission", href: "/participant/submission", matchPrefixes: ["/participant/submission"] },
  ],
  MENTOR: [
    { label: "Overview", href: "/mentor", matchPrefixes: ["/mentor"], matchExact: true },
    { label: "Queue", href: "/mentor/queue", matchPrefixes: ["/mentor/queue"] },
    { label: "Availability", href: "/mentor/availability", matchPrefixes: ["/mentor/availability"] },
    { label: "Resolved", href: "/mentor/resolved", matchPrefixes: ["/mentor/resolved"] },
  ],
  JUDGE: [
    { label: "Overview", href: "/judge", matchPrefixes: ["/judge"], matchExact: true },
    { label: "Teams", href: "/judge/teams", matchPrefixes: ["/judge/teams"] },
    { label: "Scorecards", href: "/judge/scorecards", matchPrefixes: ["/judge/scorecards"] },
    { label: "Progress", href: "/judge/progress", matchPrefixes: ["/judge/progress"] },
  ],
};

const PROFILE_HREF: Record<UserRole, string> = {
  ORGANIZER: "/organizer/settings",
  PARTICIPANT: "/participant/profile",
  MENTOR: "/mentor/profile",
  JUDGE: "/judge/profile",
};

interface EventSummary {
  id: string;
  slug: string;
  title: string;
  status: string;
}

interface NoticeItem {
  id: string;
  label: string;
  detail: string;
  href: string;
  tone: "accent" | "olive" | "muted";
}

function isNavActive(pathname: string, item: TopNavItem): boolean {
  if (item.matchExact) return pathname === item.href;
  return item.matchPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function AppShell({
  user,
  children,
}: {
  user: { name: string; email: string; role: UserRole };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();

  const [events, setEvents] = useState<EventSummary[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [eventMenuOpen, setEventMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [signingOut, setSigningOut] = useState(false);

  const eventMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const navItems = NAV_BY_ROLE[user.role] ?? [];
  const activeGroup = navItems.find((item) => isNavActive(pathname, item));
  const subNav = activeGroup?.subNav;

  useEffect(() => {
    fetch("/api/events")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: EventSummary[]) => {
        if (Array.isArray(list) && list.length > 0) {
          setEvents(list);
          const live = list.find((e) => e.status === "LIVE") ?? list[0];
          setSelectedEventId((prev) => prev || live.id);
        }
      })
      .catch(() => {});
  }, []);

  // Load real operational notices based on user role
  useEffect(() => {
    if (!selectedEventId) return;
    fetch(`/api/mentor/tickets?eventId=${selectedEventId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.stats) return;
        const next: NoticeItem[] = [];
        if (data.stats.pending > 0 && (user.role === "ORGANIZER" || user.role === "MENTOR")) {
          next.push({
            id: "tickets",
            label: `${data.stats.pending} pending mentor request${data.stats.pending === 1 ? "" : "s"}`,
            detail: "Waiting in the live floor queue",
            href: user.role === "ORGANIZER" ? "/organizer/mentors" : "/mentor/queue",
            tone: "accent",
          });
        }
        if (data.stats.inProgress > 0 && user.role === "PARTICIPANT") {
          next.push({
            id: "active-help",
            label: "Mentor actively assisting",
            detail: "Check your team ticket status",
            href: "/participant/mentors",
            tone: "olive",
          });
        }
        if (user.role === "ORGANIZER") {
          next.push({
            id: "scanner",
            label: "Check-in desk ready",
            detail: "Duplicate QR scans blocked atomically",
            href: "/organizer/scanner",
            tone: "olive",
          });
        }
        if (user.role === "JUDGE") {
          next.push({
            id: "judge-remind",
            label: "Independent judging active",
            detail: "Submit finalized scorecards when ready",
            href: "/judge/scorecards",
            tone: "accent",
          });
        }
        setNotices(next);
      })
      .catch(() => {});
  }, [selectedEventId, user.role]);

  // Close popovers on outside click
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node;
      if (eventMenuRef.current && !eventMenuRef.current.contains(target)) {
        setEventMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const currentEvent = events.find((e) => e.id === selectedEventId) ?? events[0];

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast({ title: "Signed out", variant: "info" });
      router.push("/login");
      router.refresh();
    } catch {
      toast({ title: "Failed to sign out", variant: "error" });
      setSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      {/* Compact Horizontal Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-border bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* LEFT: Wordmark + Event Selector */}
          <div className="flex min-w-0 items-center gap-3">
            <HackOpsLogo href="/" compact />

            <span className="hidden h-4 w-px bg-border-strong sm:block" aria-hidden="true" />

            {/* Event Selector */}
            <div className="relative hidden sm:block" ref={eventMenuRef}>
              <button
                type="button"
                onClick={() => setEventMenuOpen((o) => !o)}
                className="inline-flex h-8 max-w-[200px] items-center gap-2 rounded-[4px] border border-transparent px-2 text-xs font-medium text-ink transition-colors hover:border-border hover:bg-subtle/70"
                aria-expanded={eventMenuOpen}
                aria-label="Select event"
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full",
                    currentEvent?.status === "LIVE" ? "bg-sage" : "bg-accent"
                  )}
                />
                <span className="truncate">{currentEvent?.title ?? "HackOps Events"}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
              </button>

              {eventMenuOpen && (
                <div className="animate-dropdown absolute left-0 top-10 z-50 w-64 overflow-hidden rounded-[6px] border border-border-strong bg-surface shadow-pop">
                  <div className="border-b border-border px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
                    Active Events
                  </div>
                  <div className="py-1">
                    {events.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          setSelectedEventId(ev.id);
                          setEventMenuOpen(false);
                          toast({
                            title: ev.title,
                            description: `Event context switched (${ev.status.replaceAll("_", " ").toLowerCase()}).`,
                            variant: "info",
                          });
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-subtle/70"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">{ev.title}</p>
                          <p className="text-[11px] text-ink-secondary">
                            {ev.status.replaceAll("_", " ").toLowerCase()}
                          </p>
                        </div>
                        {ev.id === currentEvent?.id && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-accent" />
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-border p-1.5">
                    <Link
                      href={user.role === "ORGANIZER" ? "/organizer/events" : "/events"}
                      onClick={() => setEventMenuOpen(false)}
                      className="flex items-center gap-2 rounded-[4px] px-2 py-1.5 text-[11px] font-medium text-ink-secondary hover:bg-subtle hover:text-ink"
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      {user.role === "ORGANIZER" ? "Manage all events" : "Browse all events"}
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* CENTER: Primary Horizontal Navigation */}
          <nav
            aria-label="Primary"
            className="hidden h-full items-center gap-1 lg:flex"
          >
            {navItems.map((item) => {
              const active = isNavActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative inline-flex h-full items-center px-3 text-[13px] font-medium transition-colors whitespace-nowrap",
                    active ? "text-ink" : "text-ink-secondary hover:text-ink"
                  )}
                >
                  {item.label}
                  <span
                    className={cn(
                      "absolute inset-x-3 bottom-0 h-[2px] rounded-t transition-all duration-150",
                      active ? "bg-accent opacity-100" : "bg-transparent opacity-0"
                    )}
                  />
                </Link>
              );
            })}
          </nav>

          {/* RIGHT: Notifications, Role Indicator, Profile Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex h-8 w-8 items-center justify-center rounded-[4px] text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {notices.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-accent" />
                )}
              </button>

              {notifOpen && (
                <div className="animate-dropdown absolute right-0 top-10 z-50 w-72 overflow-hidden rounded-[6px] border border-border-strong bg-surface shadow-pop">
                  <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
                      Live Notices
                    </span>
                    <span className="text-[11px] font-medium text-accent">
                      {notices.length}
                    </span>
                  </div>
                  <div className="divide-y divide-border">
                    {notices.length === 0 ? (
                      <p className="px-3.5 py-5 text-center text-xs text-ink-secondary">
                        All quiet right now.
                      </p>
                    ) : (
                      notices.map((n) => (
                        <Link
                          key={n.id}
                          href={n.href}
                          onClick={() => setNotifOpen(false)}
                          className="flex items-start gap-2.5 px-3.5 py-3 text-xs transition-colors hover:bg-subtle/60"
                        >
                          <span
                            className={cn(
                              "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                              n.tone === "accent" ? "bg-accent" : "bg-sage"
                            )}
                          />
                          <div>
                            <p className="font-medium text-ink">{n.label}</p>
                            <p className="mt-0.5 text-[11px] text-ink-secondary">{n.detail}</p>
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="hidden rounded-[3px] border border-border bg-subtle/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-secondary md:inline-block">
              {ROLE_LABELS[user.role]}
            </span>

            {/* User Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex h-8 items-center gap-2 rounded-[4px] border border-transparent px-1.5 transition-colors hover:border-border hover:bg-subtle/70"
                aria-label="User menu"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-[10px] font-semibold text-canvas">
                  {getInitials(user.name)}
                </span>
                <span className="hidden max-w-[110px] truncate text-xs font-medium text-ink sm:inline">
                  {user.name.split(" ")[0]}
                </span>
                <ChevronDown className="hidden h-3 w-3 text-ink-secondary sm:block" />
              </button>

              {profileOpen && (
                <div className="animate-dropdown absolute right-0 top-10 z-50 w-56 overflow-hidden rounded-[6px] border border-border-strong bg-surface shadow-pop">
                  <div className="border-b border-border px-3.5 py-3">
                    <p className="truncate text-xs font-semibold text-ink">{user.name}</p>
                    <p className="truncate text-[11px] text-ink-secondary">{user.email}</p>
                  </div>
                  <div className="p-1.5">
                    <Link
                      href={PROFILE_HREF[user.role]}
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-[4px] px-2.5 py-2 text-xs text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
                    >
                      {user.role === "ORGANIZER" ? (
                        <Settings className="h-3.5 w-3.5" />
                      ) : (
                        <User className="h-3.5 w-3.5" />
                      )}
                      <span>{user.role === "ORGANIZER" ? "Settings" : "Profile"}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      disabled={signingOut}
                      className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-2 text-xs text-ink-secondary transition-colors hover:bg-crimson-soft hover:text-crimson"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{signingOut ? "Signing out…" : "Sign out"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-border bg-surface text-ink lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Contextual Secondary Navigation Strip */}
        {subNav && subNav.length > 0 && (
          <div className="border-t border-border bg-[#EFECE5]/65">
            <div className="mx-auto flex h-10 max-w-[1320px] items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
              <span className="mr-2 hidden text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-secondary sm:inline">
                {activeGroup?.label}
              </span>
              <span className="mr-2 hidden h-3 w-px bg-border-strong sm:inline" />
              {subNav.map((sub) => {
                const active = sub.matchExact
                  ? pathname === sub.href
                  : pathname === sub.href || pathname.startsWith(`${sub.href}/`);
                return (
                  <Link
                    key={sub.href}
                    href={sub.href}
                    className={cn(
                      "rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                      active
                        ? "bg-surface text-ink shadow-sm ring-1 ring-border"
                        : "text-ink-secondary hover:text-ink"
                    )}
                  >
                    {sub.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Responsive Mobile Menu Panel */}
        {mobileOpen && (
          <div className="animate-dropdown border-t border-border bg-surface px-4 py-4 shadow-pop lg:hidden">
            {currentEvent && (
              <div className="mb-3 flex items-center gap-2 border-b border-border pb-3 text-xs text-ink-secondary">
                <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                <span className="font-medium text-ink">{currentEvent.title}</span>
                <span className="ml-auto text-[10px] font-semibold uppercase tracking-[0.08em]">
                  {ROLE_LABELS[user.role]}
                </span>
              </div>
            )}
            <div className="space-y-1">
              {navItems.map((item) => {
                const active = isNavActive(pathname, item);
                return (
                  <div key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center justify-between rounded-[4px] px-3 py-2 text-sm font-medium",
                        active ? "bg-subtle text-ink" : "text-ink-secondary hover:bg-subtle/60 hover:text-ink"
                      )}
                    >
                      <span>{item.label}</span>
                      {active && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                    </Link>
                    {item.subNav && (
                      <div className="ml-3 mt-0.5 space-y-0.5 border-l border-border pl-3">
                        {item.subNav.map((sub) => (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                              "block rounded-[3px] px-2 py-1.5 text-xs",
                              pathname === sub.href
                                ? "font-semibold text-accent"
                                : "text-ink-secondary hover:text-ink"
                            )}
                          >
                            {sub.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
        {children}
      </main>
    </div>
  );
}
