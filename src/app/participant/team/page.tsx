"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Search, Check, X, Users } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { SKILL_CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

interface TeamItem {
  id: string;
  eventId: string;
  name: string;
  tagline: string;
  description: string;
  tableNumber: string | null;
  recruiting: boolean;
  maxTeamSize: number;
  lookingForSkills: string[];
  isMember: boolean;
  isLeader: boolean;
  track: { id: string; name: string; colorHex: string } | null;
  members: Array<{ id: string; userId: string; role: string; name: string; skills: string[] }>;
  joinRequests: Array<{
    id: string;
    userId: string;
    message: string | null;
    status: string;
    user: { name: string; organization: string | null; skills: string[] };
  }>;
}

export default function ParticipantTeamPage() {
  const { toast } = useToast();
  const [eventId, setEventId] = useState("");
  const [tracks, setTracks] = useState<Array<{ id: string; name: string }>>([]);
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [search, setSearch] = useState("");
  const [skillFilter, setSkillFilter] = useState("");
  const [trackFilter, setTrackFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [joinTarget, setJoinTarget] = useState<TeamItem | null>(null);
  const [joinMsg, setJoinMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    tagline: "",
    description: "",
    trackId: "",
    tableNumber: "",
    lookingForSkills: [] as string[],
    recruiting: true,
  });

  const loadTeams = useCallback(async (eid: string) => {
    if (!eid) return;
    const params = new URLSearchParams({ eventId: eid });
    if (search) params.set("q", search);
    if (skillFilter) params.set("skill", skillFilter);
    if (trackFilter) params.set("trackId", trackFilter);
    const res = await fetch(`/api/teams?${params.toString()}`);
    if (res.ok) setTeams(await res.json());
  }, [search, skillFilter, trackFilter]);

  useEffect(() => {
    fetch("/api/events")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const live = data.find((e: { status: string }) => e.status === "LIVE") ?? data[0];
          setEventId(live.id);
          setTracks(live.tracks ?? []);
        }
      });
  }, []);

  useEffect(() => {
    loadTeams(eventId);
  }, [eventId, loadTeams]);

  const myTeam = teams.find((t) => t.isMember);

  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, eventId, trackId: form.trackId || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not create team", description: data.error, variant: "error" });
      } else {
        toast({ title: "Team created!", description: data.name, variant: "success" });
        setCreateOpen(false);
        await loadTeams(eventId);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSendJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!joinTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/teams/${joinTarget.id}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: joinMsg }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Request blocked", description: data.error, variant: "error" });
      } else {
        toast({ title: "Join request sent", description: `Waiting for ${joinTarget.name} leader.`, variant: "success" });
        setJoinTarget(null);
        setJoinMsg("");
        await loadTeams(eventId);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRespond(requestId: string, action: "ACCEPT" | "REJECT") {
    const res = await fetch(`/api/join-requests/${requestId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Could not update request", description: data.error, variant: "error" });
    } else {
      toast({
        title: action === "ACCEPT" ? "Teammate accepted!" : "Request declined",
        variant: action === "ACCEPT" ? "success" : "info",
      });
      await loadTeams(eventId);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Team Formation"
        title={myTeam ? `Team ${myTeam.name}` : "Find or Create a Team"}
        description="Browse recruiting teams by track and skill set, or manage incoming join requests."
        actions={
          !myTeam && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create team
            </Button>
          )
        }
      />

      {myTeam && (
        <Card className="border-border-strong p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-xl font-medium text-ink">{myTeam.name}</h2>
                {myTeam.tableNumber && (
                  <Badge tone="neutral" className="font-mono">
                    Table {myTeam.tableNumber}
                  </Badge>
                )}
                {myTeam.recruiting ? <Badge tone="sage">Recruiting</Badge> : <Badge tone="neutral">Roster locked</Badge>}
              </div>
              <p className="mt-1 text-sm text-ink-secondary">{myTeam.tagline}</p>
            </div>
            <span className="font-mono text-xs text-ink-muted">
              {myTeam.members.length} / {myTeam.maxTeamSize} members
            </span>
          </div>

          <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {myTeam.members.map((m) => (
              <div key={m.id} className="rounded-md border border-border bg-canvas/70 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-ink">{m.name}</span>
                  <Badge tone={m.role === "LEADER" ? "accent" : "neutral"}>{m.role}</Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {m.skills.slice(0, 3).map((s) => (
                    <span key={s} className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-ink-secondary border border-border">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {myTeam.isLeader && myTeam.joinRequests.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-accent">
                Pending Join Requests ({myTeam.joinRequests.length})
              </h3>
              <div className="space-y-2.5">
                {myTeam.joinRequests.map((jr) => (
                  <div
                    key={jr.id}
                    className="flex flex-col justify-between gap-3 rounded-md border border-amber-line bg-amber-soft/60 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="text-xs">
                      <p className="font-semibold text-ink">
                        {jr.user.name}{" "}
                        {jr.user.organization && (
                          <span className="font-normal text-ink-secondary">· {jr.user.organization}</span>
                        )}
                      </p>
                      {jr.message && <p className="mt-0.5 text-ink-secondary">&ldquo;{jr.message}&rdquo;</p>}
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {jr.user.skills.map((s) => (
                          <Badge key={s} tone="neutral">{s}</Badge>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="sage" onClick={() => handleRespond(jr.id, "ACCEPT")}>
                        <Check className="h-3.5 w-3.5" />
                        Accept
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => handleRespond(jr.id, "REJECT")}>
                        <X className="h-3.5 w-3.5" />
                        Decline
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Browse Teams */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-ink">All Teams Directory</h2>
        <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
            <Input
              className="pl-9"
              placeholder="Search teams or project ideas…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select className="sm:w-44" value={trackFilter} onChange={(e) => setTrackFilter(e.target.value)}>
            <option value="">All tracks</option>
            {tracks.map((tr) => (
              <option key={tr.id} value={tr.id}>{tr.name}</option>
            ))}
          </Select>
          <Select className="sm:w-44" value={skillFilter} onChange={(e) => setSkillFilter(e.target.value)}>
            <option value="">Any needed skill</option>
            {SKILL_CATEGORIES.slice(0, 6).map((sk) => (
              <option key={sk} value={sk}>{sk}</option>
            ))}
          </Select>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {teams.map((t) => {
            const hasPending = t.joinRequests.some((r) => r.status === "PENDING");
            return (
              <Card key={t.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-ink">{t.name}</h3>
                      <p className="mt-0.5 text-xs text-ink-secondary">{t.tagline}</p>
                    </div>
                    <Badge tone={t.recruiting ? "sage" : "neutral"}>
                      <Users className="h-3 w-3" />
                      {t.members.length}/{t.maxTeamSize}
                    </Badge>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">{t.description}</p>
                  {t.lookingForSkills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="text-[11px] text-ink-muted">Looking for:</span>
                      {t.lookingForSkills.map((s) => (
                        <Badge key={s} tone="accent">{s}</Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <span className="text-xs text-ink-muted">{t.track?.name ?? "General"}</span>
                  {t.isMember ? (
                    <Badge tone="info">Your team</Badge>
                  ) : hasPending ? (
                    <Badge tone="amber">Request pending</Badge>
                  ) : !myTeam && t.recruiting && t.members.length < t.maxTeamSize ? (
                    <Button size="sm" variant="secondary" onClick={() => setJoinTarget(t)}>
                      Request to join
                    </Button>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Create Team Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create a Team">
        <form onSubmit={handleCreateTeam} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Team name</Label>
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label>Track</Label>
              <Select value={form.trackId} onChange={(e) => setForm({ ...form, trackId: e.target.value })}>
                <option value="">Select track</option>
                {tracks.map((tr) => (
                  <option key={tr.id} value={tr.id}>{tr.name}</option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label>One-line tagline</Label>
            <Input required value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
          </div>
          <div>
            <Label>What are you building?</Label>
            <Textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <Label>Skills needed</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SKILL_CATEGORIES.slice(0, 6).map((skill) => {
                const active = form.lookingForSkills.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        lookingForSkills: active
                          ? prev.lookingForSkills.filter((s) => s !== skill)
                          : [...prev.lookingForSkills, skill],
                      }))
                    }
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium",
                      active ? "border-ink bg-ink text-canvas" : "border-border-strong bg-surface text-ink-secondary"
                    )}
                  >
                    {skill}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create team</Button>
          </div>
        </form>
      </Modal>

      {/* Join Request Modal */}
      <Modal
        open={Boolean(joinTarget)}
        onClose={() => setJoinTarget(null)}
        title={`Request to join ${joinTarget?.name ?? ""}`}
      >
        <form onSubmit={handleSendJoin} className="space-y-4">
          <div>
            <Label>Short introduction</Label>
            <Textarea
              rows={3}
              placeholder="Share what skills you bring to this team…"
              value={joinMsg}
              onChange={(e) => setJoinMsg(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setJoinTarget(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Send request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
