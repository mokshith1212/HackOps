"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Radio } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

interface TicketItem {
  id: string;
  tableNumber: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  feedbackNotes: string | null;
  createdAt: string;
  track: { name: string; colorHex: string } | null;
  claimedBy: { name: string } | null;
}

export default function ParticipantMentorsPage() {
  const { toast } = useToast();
  const [eventId, setEventId] = useState("");
  const [tracks, setTracks] = useState<Array<{ id: string; name: string }>>([]);
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [live, setLive] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    trackId: "",
    tableNumber: "A-04",
    priority: "NORMAL",
  });

  const load = useCallback(async (eid: string) => {
    if (!eid) return;
    const res = await fetch(`/api/mentor/tickets?eventId=${eid}`);
    if (res.ok) {
      const data = await res.json();
      setTickets(data.tickets ?? []);
    }
  }, []);

  useEffect(() => {
    fetch("/api/events")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const ev = data.find((e: { status: string }) => e.status === "LIVE") ?? data[0];
          setEventId(ev.id);
          setTracks(ev.tracks ?? []);
        }
      });
  }, []);

  useEffect(() => {
    if (!eventId) return;
    load(eventId);
    const es = new EventSource(`/api/mentor/stream?eventId=${eventId}`);
    es.addEventListener("connected", () => setLive(true));
    es.addEventListener("ticket:updated", () => load(eventId));
    es.onerror = () => setLive(false);
    return () => es.close();
  }, [eventId, load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/mentor/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, eventId, trackId: form.trackId || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not create ticket", description: data.error, variant: "error" });
      } else {
        toast({
          title: "Mentor request submitted",
          description: "Live mentors have been notified.",
          variant: "success",
        });
        setForm({ ...form, title: "", description: "" });
        await load(eventId);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live Support"
        title="Mentor Assistance"
        description="Submit a concise help request with your table number. Status updates arrive in real time."
        actions={
          <Badge tone={live ? "sage" : "neutral"}>
            <Radio className="h-3 w-3" />
            {live ? "Live updates on" : "Syncing"}
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5">
          <h2 className="text-sm font-semibold text-ink">New Help Request</h2>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <Label>Short issue summary</Label>
              <Input
                required
                placeholder="e.g. OAuth callback failing on preview URL"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Track / Topic</Label>
                <Select value={form.trackId} onChange={(e) => setForm({ ...form, trackId: e.target.value })}>
                  <option value="">General</option>
                  {tracks.map((tr) => (
                    <option key={tr.id} value={tr.id}>{tr.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Table number</Label>
                <Input
                  required
                  placeholder="A-04"
                  className="font-mono uppercase"
                  value={form.tableNumber}
                  onChange={(e) => setForm({ ...form, tableNumber: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Details</Label>
              <Textarea
                required
                rows={3}
                placeholder="Describe what you've tried and where you're blocked…"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <Label>Urgency</Label>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="LOW">Low — quick sanity check</option>
                <option value="NORMAL">Normal — active blocker</option>
                <option value="HIGH">High — demo/critical blocker</option>
              </Select>
            </div>
            <Button type="submit" loading={submitting} className="w-full">
              <Plus className="h-4 w-4" />
              Submit help ticket
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7">
          <div className="border-b border-border px-5 py-3.5">
            <h2 className="text-sm font-semibold text-ink">My Team&apos;s Tickets</h2>
          </div>
          <div className="divide-y divide-border">
            {tickets.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-ink-muted">
                No mentor tickets submitted yet.
              </p>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="space-y-2 p-5 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-ink">{t.title}</p>
                      <p className="mt-0.5 text-ink-muted">
                        Table <span className="font-mono">{t.tableNumber}</span> · {formatDateTime(t.createdAt)}
                        {t.claimedBy ? ` · Assigned: ${t.claimedBy.name}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="text-ink-secondary">{t.description}</p>
                  {t.feedbackNotes && (
                    <div className="rounded-md border border-sage-line bg-sage-soft px-3 py-2 text-ink">
                      <span className="font-semibold text-sage">Mentor note: </span>
                      {t.feedbackNotes}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
