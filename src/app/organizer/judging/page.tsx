"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Globe,
  Lock,
  Plus,
  Save,
  Trash2,
  Trophy,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface Criterion {
  id?: string;
  name: string;
  description: string;
  weight: number;
  maxScore: number;
}

interface LeaderboardEntry {
  teamId: string;
  teamName: string;
  trackName: string | null;
  tableNumber: string | null;
  submissionTitle: string | null;
  evaluationCount: number;
  rawAverage: number | null;
  normalizedAverage: number | null;
  rank: number | null;
  isTied: boolean;
  tieReviewed: boolean;
  organizerReviewNote: string | null;
  manualRankOffset: number;
  judgeBreakdowns: Array<{
    judgeId: string;
    judgeName: string;
    rawScore: number;
    normalizedScore: number;
    zScore: number;
  }>;
}

interface JudgeStat {
  judgeId: string;
  judgeName: string;
  count: number;
  mean: number;
  stdDev: number;
  normalizationApplied: boolean;
}

export default function OrganizerJudgingPage() {
  const { toast } = useToast();
  const [eventId, setEventId] = useState("");
  const [tab, setTab] = useState<"leaderboard" | "rubric" | "assignments">("leaderboard");

  const [rubricName, setRubricName] = useState("");
  const [rubricDesc, setRubricDesc] = useState("");
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [savingRubric, setSavingRubric] = useState(false);

  const [published, setPublished] = useState(false);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [judgeStats, setJudgeStats] = useState<JudgeStat[]>([]);
  const [tiedCount, setTiedCount] = useState(0);
  const [cohortMean, setCohortMean] = useState(0);

  const [assignments, setAssignments] = useState<Array<{ id: string; judge: { id: string; name: string }; team: { id: string; name: string } }>>([]);
  const [judges, setJudges] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [teams, setTeams] = useState<Array<{ id: string; name: string }>>([]);
  const [selJudge, setSelJudge] = useState("");
  const [selTeam, setSelTeam] = useState("");

  const [tieModalTeam, setTieModalTeam] = useState<LeaderboardEntry | null>(null);
  const [tieNote, setTieNote] = useState("");
  const [tieOffset, setTieOffset] = useState(0);

  const loadAll = useCallback(async (eid: string) => {
    if (!eid) return;
    const [rRes, lRes, aRes, tRes] = await Promise.all([
      fetch(`/api/judging/rubric?eventId=${eid}`),
      fetch(`/api/judging/leaderboard?eventId=${eid}`),
      fetch(`/api/judging/assignments?eventId=${eid}`),
      fetch(`/api/teams?eventId=${eid}`),
    ]);
    if (rRes.ok) {
      const rd = await rRes.json();
      setRubricName(rd.name ?? "");
      setRubricDesc(rd.description ?? "");
      setCriteria(rd.criteria ?? []);
    }
    if (lRes.ok) {
      const ld = await lRes.json();
      setPublished(Boolean(ld.published));
      setEntries(ld.entries ?? []);
      setJudgeStats(ld.judgeStats ?? []);
      setTiedCount(ld.tiedCount ?? 0);
      setCohortMean(ld.cohortMean ?? 0);
    }
    if (aRes.ok) {
      const ad = await aRes.json();
      setAssignments(ad.assignments ?? []);
      setJudges(ad.judges ?? []);
      if (ad.judges?.[0] && !selJudge) setSelJudge(ad.judges[0].id);
    }
    if (tRes.ok) {
      const td = await tRes.json();
      setTeams(Array.isArray(td) ? td : []);
      if (Array.isArray(td) && td[0] && !selTeam) setSelTeam(td[0].id);
    }
  }, [selJudge, selTeam]);

  useEffect(() => {
    fetch("/api/events")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const live = data.find((e: { status: string }) => e.status === "LIVE") ?? data[0];
          setEventId(live.id);
        }
      });
  }, []);

  useEffect(() => {
    loadAll(eventId);
  }, [eventId, loadAll]);

  const totalWeight = criteria.reduce((s, c) => s + Number(c.weight || 0), 0);

  async function saveRubric(e: React.FormEvent) {
    e.preventDefault();
    setSavingRubric(true);
    try {
      const res = await fetch("/api/judging/rubric", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, name: rubricName, description: rubricDesc, criteria }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Rubric error", description: data.error, variant: "error" });
      } else {
        toast({ title: "Rubric saved", variant: "success" });
        await loadAll(eventId);
      }
    } finally {
      setSavingRubric(false);
    }
  }

  async function togglePublish() {
    const res = await fetch("/api/judging/leaderboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "PUBLISH", eventId, publish: !published }),
    });
    if (res.ok) {
      setPublished(!published);
      toast({
        title: !published ? "Leaderboard published" : "Leaderboard unpublished",
        description: !published
          ? "Results are now visible on the public event page."
          : "Hidden from public view.",
        variant: "success",
      });
    }
  }

  async function submitTieReview(e: React.FormEvent) {
    e.preventDefault();
    if (!tieModalTeam) return;
    const res = await fetch("/api/judging/leaderboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "REVIEW_TIE",
        eventId,
        teamId: tieModalTeam.teamId,
        note: tieNote,
        manualRankOffset: tieOffset,
      }),
    });
    if (res.ok) {
      toast({ title: "Tie review recorded", variant: "success" });
      setTieModalTeam(null);
      await loadAll(eventId);
    } else {
      const d = await res.json();
      toast({ title: "Could not save review", description: d.error, variant: "error" });
    }
  }

  async function handleAssign() {
    if (!selJudge || !selTeam) return;
    const res = await fetch("/api/judging/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, judgeId: selJudge, teamId: selTeam }),
    });
    if (res.ok) {
      toast({ title: "Judge assigned", variant: "success" });
      await loadAll(eventId);
    }
  }

  async function handleUnassign(id: string) {
    const res = await fetch(`/api/judging/assignments?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Assignment removed", variant: "info" });
      await loadAll(eventId);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Decision Support"
        title="Judging & Leaderboard"
        description="Configure weighted rubrics, assign judges, inspect z-score normalization, resolve ties, and publish final standings."
        actions={
          <Button variant={published ? "secondary" : "primary"} onClick={togglePublish}>
            {published ? <Lock className="h-4 w-4" /> : <Globe className="h-4 w-4" />}
            {published ? "Unpublish leaderboard" : "Publish leaderboard"}
          </Button>
        }
      />

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {[
          { key: "leaderboard", label: "Leaderboard & Ties" },
          { key: "rubric", label: "Rubric Criteria" },
          { key: "assignments", label: "Judge Assignments" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              tab === t.key
                ? "border-ink text-ink"
                : "border-transparent text-ink-secondary hover:text-ink"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "leaderboard" && (
        <div className="space-y-6">
          {tiedCount > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-line bg-amber-soft px-4 py-3 text-xs text-amber">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">
                  {tiedCount} teams are within 0.25 normalized points and flagged as tied.
                </p>
                <p className="mt-0.5 text-ink-secondary">
                  Click &ldquo;Review tie&rdquo; on flagged rows to document your panel&apos;s tie-break decision without modifying any judge&apos;s original score.
                </p>
              </div>
            </div>
          )}

          {/* Standings Table */}
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-semibold text-ink">Computed Rankings</h2>
                <StatusBadge status={published ? "PUBLISHED" : "DRAFT"} />
              </div>
              <span className="font-mono text-[11px] text-ink-muted">
                Cohort mean: {cohortMean.toFixed(2)} · Z-score normalized
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-border bg-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Team</th>
                    <th className="px-4 py-3">Reviews</th>
                    <th className="px-4 py-3">Raw Avg</th>
                    <th className="px-4 py-3">Normalized Avg</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {entries.map((entry) => (
                    <tr key={entry.teamId} className="hover:bg-canvas/70">
                      <td className="px-4 py-3 font-mono text-sm font-semibold text-ink">
                        {entry.rank ? `#${entry.rank}` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{entry.teamName}</p>
                        <p className="text-[11px] text-ink-muted">
                          {entry.submissionTitle ?? entry.trackName ?? "No submission yet"}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-secondary">
                        {entry.evaluationCount}
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-secondary">
                        {entry.rawAverage !== null ? entry.rawAverage.toFixed(2) : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-ink">
                        {entry.normalizedAverage !== null ? entry.normalizedAverage.toFixed(2) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {entry.isTied ? (
                          <Badge tone={entry.tieReviewed ? "info" : "amber"}>
                            {entry.tieReviewed ? "Tie reviewed" : "Tie flagged"}
                          </Badge>
                        ) : entry.rank ? (
                          <Badge tone="sage">Ranked</Badge>
                        ) : (
                          <Badge tone="neutral">Unscored</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {entry.isTied && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setTieModalTeam(entry);
                              setTieNote(entry.organizerReviewNote ?? "");
                              setTieOffset(entry.manualRankOffset);
                            }}
                          >
                            Review tie
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Judge Calibration Transparency */}
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-ink">Judge Calibration Summary (Read-Only)</h3>
            <p className="mt-1 text-xs text-ink-secondary">
              Original weighted scores remain immutable in the database. Z-score normalization adjusts for scoring strictness across judges with ≥ 2 submitted reviews.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {judgeStats.map((js) => (
                <div key={js.judgeId} className="rounded-md border border-border bg-canvas/70 p-3.5 text-xs">
                  <p className="font-medium text-ink">{js.judgeName}</p>
                  <div className="mt-2 flex items-center justify-between font-mono text-ink-secondary">
                    <span>Mean: {js.mean.toFixed(2)}</span>
                    <span>σ: {js.stdDev.toFixed(2)}</span>
                    <span>n={js.count}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-ink-muted">
                    {js.normalizationApplied ? "Z-score active" : "Raw fallback (low variance/n)"}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "rubric" && (
        <Card className="p-6">
          <form onSubmit={saveRubric} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Rubric title</Label>
                <Input value={rubricName} onChange={(e) => setRubricName(e.target.value)} required />
              </div>
              <div>
                <Label>Weight total (must equal 100%)</Label>
                <div
                  className={cn(
                    "flex h-9 items-center rounded-md border px-3 font-mono text-sm font-semibold",
                    Math.abs(totalWeight - 100) < 0.01
                      ? "border-sage-line bg-sage-soft text-sage"
                      : "border-crimson-line bg-crimson-soft text-crimson"
                  )}
                >
                  {totalWeight}%
                </div>
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Input value={rubricDesc} onChange={(e) => setRubricDesc(e.target.value)} />
            </div>

            <div className="space-y-3">
              {criteria.map((c, idx) => (
                <div
                  key={c.id ?? idx}
                  className="grid gap-3 rounded-md border border-border bg-canvas/50 p-3.5 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-3">
                    <Label>Criterion</Label>
                    <Input
                      required
                      value={c.name}
                      onChange={(e) => {
                        const copy = [...criteria];
                        copy[idx] = { ...c, name: e.target.value };
                        setCriteria(copy);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Label>Guidance</Label>
                    <Input
                      value={c.description}
                      onChange={(e) => {
                        const copy = [...criteria];
                        copy[idx] = { ...c, description: e.target.value };
                        setCriteria(copy);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Weight (%)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={c.weight}
                      onChange={(e) => {
                        const copy = [...criteria];
                        copy[idx] = { ...c, weight: Number(e.target.value) };
                        setCriteria(copy);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Max pts</Label>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={c.maxScore}
                      onChange={(e) => {
                        const copy = [...criteria];
                        copy[idx] = { ...c, maxScore: Number(e.target.value) };
                        setCriteria(copy);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setCriteria(criteria.filter((_, i) => i !== idx))}
                      className="rounded p-2 text-ink-muted hover:bg-crimson-soft hover:text-crimson"
                      aria-label="Remove criterion"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setCriteria([...criteria, { name: "New Criterion", description: "", weight: 10, maxScore: 10 }])
                }
              >
                <Plus className="h-4 w-4" />
                Add criterion
              </Button>
              <Button type="submit" loading={savingRubric}>
                <Save className="h-4 w-4" />
                Save rubric
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tab === "assignments" && (
        <div className="space-y-4">
          <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Label>Judge</Label>
              <Select value={selJudge} onChange={(e) => setSelJudge(e.target.value)}>
                {judges.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name} ({j.email})
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex-1">
              <Label>Team</Label>
              <Select value={selTeam} onChange={(e) => setSelTeam(e.target.value)}>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
            <Button onClick={handleAssign}>Assign judge</Button>
          </Card>

          <Card className="overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Judge</th>
                  <th className="px-4 py-3">Assigned Team</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-medium text-ink">{a.judge.name}</td>
                    <td className="px-4 py-3 text-ink-secondary">{a.team.name}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="sm" onClick={() => handleUnassign(a.id)}>
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      <Modal
        open={Boolean(tieModalTeam)}
        onClose={() => setTieModalTeam(null)}
        title={`Tie Review — ${tieModalTeam?.teamName ?? ""}`}
        description="Document the panel's tie-break decision. Judge scores are never altered."
      >
        <form onSubmit={submitTieReview} className="space-y-4">
          {tieModalTeam && (
            <div className="rounded-md border border-border bg-canvas/60 p-3 text-xs">
              <p className="font-medium text-ink">Judge score breakdown</p>
              <div className="mt-2 space-y-1">
                {tieModalTeam.judgeBreakdowns.map((jb) => (
                  <div key={jb.judgeId} className="flex justify-between font-mono text-ink-secondary">
                    <span>{jb.judgeName}</span>
                    <span>
                      Raw {jb.rawScore.toFixed(2)} · Norm {jb.normalizedScore.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div>
            <Label>Tie-break priority offset (+1 promotes above tied peer, 0 keeps shared rank)</Label>
            <Input
              type="number"
              min={-5}
              max={5}
              value={tieOffset}
              onChange={(e) => setTieOffset(Number(e.target.value))}
            />
          </div>
          <div>
            <Label>Organizer review note</Label>
            <Textarea
              required
              rows={3}
              placeholder="e.g. Awarded priority after live panel deliberation based on technical demo reliability."
              value={tieNote}
              onChange={(e) => setTieNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setTieModalTeam(null)}>
              Cancel
            </Button>
            <Button type="submit">Save decision</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
