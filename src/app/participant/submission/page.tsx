"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, Save, CheckCircle2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  PageHeader,
  Textarea,
  Skeleton,
} from "@/components/ui/primitives";
import { CountdownTimer } from "@/components/layout/countdown-timer";
import { useToast } from "@/components/ui/toast";

interface SubmissionRecord {
  teamId: string;
  teamName: string;
  deadlinePassed: boolean;
  event: { title: string; submissionDeadline: string };
  submission: {
    title: string;
    summary: string;
    githubUrl: string;
    demoUrl: string | null;
    pitchDeckUrl: string | null;
    techStack: string[];
    updatedAt: string;
  } | null;
}

export default function ParticipantSubmissionPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [record, setRecord] = useState<SubmissionRecord | null>(null);
  const [form, setForm] = useState({
    title: "",
    summary: "",
    githubUrl: "",
    demoUrl: "",
    pitchDeckUrl: "",
    techStackText: "",
  });

  useEffect(() => {
    fetch("/api/submissions")
      .then((r) => r.json())
      .then((list: SubmissionRecord[]) => {
        if (Array.isArray(list) && list.length > 0) {
          const item = list[0];
          setRecord(item);
          if (item.submission) {
            setForm({
              title: item.submission.title,
              summary: item.submission.summary,
              githubUrl: item.submission.githubUrl,
              demoUrl: item.submission.demoUrl ?? "",
              pitchDeckUrl: item.submission.pitchDeckUrl ?? "",
              techStackText: item.submission.techStack.join(", "),
            });
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!record) return;
    setSaving(true);
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId: record.teamId,
          title: form.title,
          summary: form.summary,
          githubUrl: form.githubUrl,
          demoUrl: form.demoUrl,
          pitchDeckUrl: form.pitchDeckUrl,
          techStack: form.techStackText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Submission rejected", description: data.error, variant: "error" });
        if (data.locked) {
          setRecord((prev) => (prev ? { ...prev, deadlinePassed: true } : prev));
        }
      } else {
        toast({
          title: "Submission saved",
          description: "Your project artifacts are recorded.",
          variant: "success",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Skeleton className="h-96 max-w-2xl" />;

  if (!record) {
    return (
      <div>
        <PageHeader eyebrow="Project" title="Project Submission" />
        <EmptyState
          title="Join or create a team first"
          description="Submissions are attached to a team. Form a team to upload your repository and demo."
          action={
            <Link href="/participant/team">
              <Button>Go to My Team</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${record.event.title} · Team ${record.teamName}`}
        title="Project Submission"
        description="Provide your repository, demo video, and pitch deck URLs before the deadline. Enforcement is verified on the server."
        actions={<CountdownTimer deadline={record.event.submissionDeadline} />}
      />

      {record.deadlinePassed && (
        <div className="flex items-start gap-2.5 rounded-lg border border-crimson-line bg-crimson-soft px-4 py-3 text-xs text-crimson">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Submission locked</p>
            <p className="text-ink-secondary">
              The deadline has passed. Any edit attempt is automatically rejected by the server.
            </p>
          </div>
        </div>
      )}

      <Card className="max-w-2xl p-6">
        <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
          <h2 className="text-sm font-semibold text-ink">Project Details</h2>
          {record.submission ? (
            <Badge tone="sage">
              <CheckCircle2 className="h-3 w-3" />
              Submitted
            </Badge>
          ) : (
            <Badge tone="amber">Draft</Badge>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Project title</Label>
            <Input
              required
              disabled={record.deadlinePassed}
              placeholder="GridPulse Municipal Outage Map"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div>
            <Label>Summary</Label>
            <Textarea
              required
              rows={4}
              disabled={record.deadlinePassed}
              placeholder="Explain the problem, architecture, and what works in your demo…"
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
          </div>

          <div>
            <Label>GitHub repository URL *</Label>
            <Input
              required
              type="url"
              disabled={record.deadlinePassed}
              placeholder="https://github.com/org/project"
              value={form.githubUrl}
              onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Demo video URL</Label>
              <Input
                type="url"
                disabled={record.deadlinePassed}
                placeholder="https://youtu.be/..."
                value={form.demoUrl}
                onChange={(e) => setForm({ ...form, demoUrl: e.target.value })}
              />
            </div>
            <div>
              <Label>Pitch deck URL</Label>
              <Input
                type="url"
                disabled={record.deadlinePassed}
                placeholder="https://docs.google.com/presentation/..."
                value={form.pitchDeckUrl}
                onChange={(e) => setForm({ ...form, pitchDeckUrl: e.target.value })}
              />
            </div>
          </div>

          <div>
            <Label>Tech stack (comma-separated)</Label>
            <Input
              disabled={record.deadlinePassed}
              placeholder="Next.js, TypeScript, PostgreSQL, Prisma"
              value={form.techStackText}
              onChange={(e) => setForm({ ...form, techStackText: e.target.value })}
            />
          </div>

          <div className="flex justify-end border-t border-border pt-4">
            <Button type="submit" loading={saving} disabled={record.deadlinePassed}>
              <Save className="h-4 w-4" />
              {record.submission ? "Update submission" : "Submit project"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
