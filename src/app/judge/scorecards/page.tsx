"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ExternalLink, Save, Send, ShieldCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Label,
  PageHeader,
  StatusBadge,
  Textarea,
  Skeleton,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface AssignedItem {
  teamId: string;
  teamName: string;
  tableNumber: string | null;
  track: { name: string; colorHex: string } | null;
  event: { id: string; title: string };
  submission: {
    title: string;
    summary: string;
    githubUrl: string;
    demoUrl: string | null;
    pitchDeckUrl: string | null;
  } | null;
}

interface Criterion {
  id: string;
  name: string;
  description: string;
  weight: number;
  maxScore: number;
}

interface ExistingScore {
  teamId: string;
  criterionScores: Record<string, number>;
  weightedTotal: number;
  notes: string | null;
  status: "DRAFT" | "SUBMITTED";
}

function ScorecardsWorkspace() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const initialTeamId = searchParams.get("teamId") ?? "";

  const [loading, setLoading] = useState(true);
  const [assigned, setAssigned] = useState<AssignedItem[]>([]);
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [scoresMap, setScoresMap] = useState<Record<string, ExistingScore>>({});
  const [selectedTeamId, setSelectedTeamId] = useState(initialTeamId);

  const [values, setValues] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const subRes = await fetch("/api/submissions");
      const list: AssignedItem[] = subRes.ok ? await subRes.json() : [];
      setAssigned(list);

      const eventId = list[0]?.event.id;
      if (eventId) {
        const [rubRes, scRes] = await Promise.all([
          fetch(`/api/judging/rubric?eventId=${eventId}`),
          fetch(`/api/judging/scores?eventId=${eventId}`),
        ]);
        if (rubRes.ok) {
          const rd = await rubRes.json();
          setCriteria(rd.criteria ?? []);
        }
        if (scRes.ok) {
          const sd: ExistingScore[] = await scRes.json();
          const map: Record<string, ExistingScore> = {};
          for (const item of sd) map[item.teamId] = item;
          setScoresMap(map);
        }
      }

      if (list.length > 0 && !selectedTeamId) {
        setSelectedTeamId(list[0].teamId);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedTeamId]);

  useEffect(() => {
    load();
  }, [load]);

  // Sync form inputs when switching teams
  useEffect(() => {
    if (!selectedTeamId) return;
    const existing = scoresMap[selectedTeamId];
    if (existing) {
      setValues(existing.criterionScores ?? {});
      setNotes(existing.notes ?? "");
    } else {
      const defaults: Record<string, number> = {};
      for (const c of criteria) defaults[c.id] = Math.round(c.maxScore * 0.7);
      setValues(defaults);
      setNotes("");
    }
  }, [selectedTeamId, scoresMap, criteria]);

  const currentTeam = assigned.find((a) => a.teamId === selectedTeamId);
  const currentSaved = scoresMap[selectedTeamId];

  const liveWeightedTotal = criteria.reduce((sum, c) => {
    const v = Number(values[c.id] ?? 0);
    const pct = c.maxScore > 0 ? Math.max(0, Math.min(c.maxScore, v)) / c.maxScore : 0;
    return sum + pct * c.weight;
  }, 0);

  async function saveScore(status: "DRAFT" | "SUBMITTED") {
    if (!selectedTeamId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/judging/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId: selectedTeamId,
          criterionScores: values,
          notes,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not save score", description: data.error, variant: "error" });
      } else {
        setScoresMap((prev) => ({
          ...prev,
          [selectedTeamId]: {
            teamId: selectedTeamId,
            criterionScores: data.criterionScores,
            weightedTotal: data.weightedTotal,
            notes: data.notes,
            status: data.status,
          },
        }));
        toast({
          title: status === "SUBMITTED" ? "Final score submitted" : "Draft saved",
          description: `${currentTeam?.teamName}: ${data.weightedTotal.toFixed(2)} / 100`,
          variant: "success",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Independent Evaluation"
        title="Evaluation Scorecards"
        description="Score strictly against the weighted rubric. Raw scores are saved permanently and never altered by normalization."
        actions={
          <Badge tone="sage">
            <ShieldCheck className="h-3 w-3" />
            Blind to other judges
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Team selector rail */}
        <div className="space-y-2 lg:col-span-4">
          {assigned.map((a) => {
            const sc = scoresMap[a.teamId];
            const active = a.teamId === selectedTeamId;
            return (
              <button
                key={a.teamId}
                type="button"
                onClick={() => setSelectedTeamId(a.teamId)}
                className={cn(
                  "w-full rounded-lg border p-3.5 text-left transition-all",
                  active
                    ? "border-ink bg-ink text-canvas shadow-sm"
                    : "border-border bg-surface text-ink hover:border-border-strong"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{a.teamName}</span>
                  <span
                    className={cn(
                      "font-mono text-xs font-semibold",
                      active ? "text-canvas" : "text-ink-secondary"
                    )}
                  >
                    {sc ? sc.weightedTotal.toFixed(1) : "—"}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px]">
                  <span className={active ? "text-canvas/70" : "text-ink-muted"}>
                    {a.tableNumber ? `Table ${a.tableNumber}` : a.track?.name ?? "Team"}
                  </span>
                  <span
                    className={cn(
                      "font-medium",
                      sc?.status === "SUBMITTED"
                        ? active
                          ? "text-[#9CD9BA]"
                          : "text-sage"
                        : active
                        ? "text-canvas/70"
                        : "text-amber"
                    )}
                  >
                    {sc?.status ?? "UNSCORED"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Scorecard */}
        <Card className="p-6 lg:col-span-8">
          {currentTeam ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-serif text-2xl font-medium text-ink">
                      {currentTeam.teamName}
                    </h2>
                    <StatusBadge status={currentSaved?.status ?? "DRAFT"} />
                  </div>
                  <p className="mt-1 text-sm font-medium text-ink-secondary">
                    {currentTeam.submission?.title ?? "No submission uploaded"}
                  </p>
                  {currentTeam.submission && (
                    <div className="mt-2.5 flex flex-wrap gap-3 text-xs">
                      <a
                        href={currentTeam.submission.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                      >
                        GitHub <ExternalLink className="h-3 w-3" />
                      </a>
                      {currentTeam.submission.demoUrl && (
                        <a
                          href={currentTeam.submission.demoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink"
                        >
                          Demo <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {currentTeam.submission.pitchDeckUrl && (
                        <a
                          href={currentTeam.submission.pitchDeckUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink"
                        >
                          Deck <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="rounded-md border border-border-strong bg-canvas px-4 py-2.5 text-right">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                    Weighted Score
                  </p>
                  <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                    {liveWeightedTotal.toFixed(2)}
                    <span className="text-xs font-normal text-ink-muted"> / 100</span>
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {criteria.map((c) => {
                  const val = Number(values[c.id] ?? 0);
                  return (
                    <div
                      key={c.id}
                      className="rounded-md border border-border bg-canvas/50 p-4"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold text-ink">{c.name}</span>
                          <span className="ml-2 font-mono text-[11px] text-accent">
                            {c.weight}% weight
                          </span>
                        </div>
                        <span className="font-mono text-sm font-semibold text-ink">
                          {val} / {c.maxScore}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-secondary">{c.description}</p>
                      <input
                        type="range"
                        min={0}
                        max={c.maxScore}
                        step={0.5}
                        value={val}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [c.id]: Number(e.target.value) }))
                        }
                        className="mt-3 w-full accent-[#C66B43] cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>

              <div>
                <Label>Evaluation notes</Label>
                <Textarea
                  rows={3}
                  placeholder="Record strengths, architectural trade-offs, and Q&A impressions…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
                <Button variant="secondary" loading={saving} onClick={() => saveScore("DRAFT")}>
                  <Save className="h-4 w-4" />
                  Save draft
                </Button>
                <Button loading={saving} onClick={() => saveScore("SUBMITTED")}>
                  <Send className="h-4 w-4" />
                  Submit final score
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">Select an assigned team to evaluate.</p>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function JudgeScorecardsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ScorecardsWorkspace />
    </Suspense>
  );
}
