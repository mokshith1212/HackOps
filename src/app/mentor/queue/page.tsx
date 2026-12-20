"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Play, Radio, Hand } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Label,
  Modal,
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
  track: { id: string; name: string; colorHex: string } | null;
  team: { id: string; name: string } | null;
  createdBy: { name: string };
  claimedBy: { id: string; name: string } | null;
}

export default function MentorQueuePage() {
  const { toast } = useToast();
  const [eventId, setEventId] = useState("");
  const [tracks, setTracks] = useState<Array<{ id: string; name: string }>>([]);
  const [trackFilter, setTrackFilter] = useState("");
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [live, setLive] = useState(false);
  const [currentUserId, setCurrentUserId] = useState("");
  const [resolveTarget, setResolveTarget] = useState<TicketItem | null>(null);
  const [feedback, setFeedback] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (eid: string, track: string) => {
    if (!eid) return;
    const params = new URLSearchParams({ eventId: eid });
    if (track) params.set("trackId", track);
    const res = await fetch(`/api/mentor/tickets?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setTickets(data.tickets ?? []);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setCurrentUserId(d.id ?? ""));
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
    load(eventId, trackFilter);
    const es = new EventSource(`/api/mentor/stream?eventId=${eventId}`);
    es.addEventListener("connected", () => setLive(true));
    es.addEventListener("ticket:updated", () => load(eventId, trackFilter));
    es.onerror = () => setLive(false);
    return () => es.close();
  }, [eventId, trackFilter, load]);

  async function runAction(ticketId: string, action: "CLAIM" | "START" | "RESOLVE", notes?: string) {
    setBusyId(ticketId);
    try {
      const res = await fetch(`/api/mentor/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, feedbackNotes: notes }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: res.status === 409 ? "Ticket already claimed" : "Action failed",
          description: data.error,
          variant: "error",
        });
      } else {
        toast({
          title:
            action === "CLAIM"
              ? "Ticket claimed"
              : action === "START"
              ? "Marked in progress"
              : "Ticket resolved",
          variant: "success",
        });
        setResolveTarget(null);
        setFeedback("");
      }
      await load(eventId, trackFilter);
    } finally {
      setBusyId(null);
    }
  }

  const openTickets = tickets.filter((t) => !["RESOLVED", "CANCELLED"].includes(t.status));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Real-Time Triage"
        title="Live Help Queue"
        description="Tickets are locked atomically on claim so two mentors never assist the same request simultaneously."
        actions={
          <div className="flex items-center gap-2.5">
            <Badge tone={live ? "sage" : "neutral"}>
              <Radio className="h-3 w-3" />
              {live ? "Live stream" : "Connecting"}
            </Badge>
            <Select className="w-44" value={trackFilter} onChange={(e) => setTrackFilter(e.target.value)}>
              <option value="">All tracks</option>
              {tracks.map((tr) => (
                <option key={tr.id} value={tr.id}>{tr.name}</option>
              ))}
            </Select>
          </div>
        }
      />

      <div className="space-y-3">
        {openTickets.length === 0 ? (
          <Card className="p-10 text-center text-sm text-ink-muted">
            Queue is clear — no open help tickets match this filter.
          </Card>
        ) : (
          openTickets.map((t) => {
            const isMine = t.claimedBy?.id === currentUserId;
            return (
              <Card key={t.id} className="p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-ink px-2 py-0.5 font-mono text-xs font-semibold text-canvas">
                        {t.tableNumber}
                      </span>
                      <StatusBadge status={t.status} />
                      {t.priority === "HIGH" && <Badge tone="crimson">High priority</Badge>}
                      {t.track && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.track.colorHex }} />
                          {t.track.name}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-ink">{t.title}</h3>
                    <p className="text-sm text-ink-secondary">{t.description}</p>
                    <p className="text-xs text-ink-muted">
                      {t.team ? `Team ${t.team.name}` : t.createdBy.name} · Requested {formatDateTime(t.createdAt)}
                      {t.claimedBy ? ` · Claimed by ${t.claimedBy.name}` : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    {t.status === "PENDING" && (
                      <Button
                        size="sm"
                        loading={busyId === t.id}
                        onClick={() => runAction(t.id, "CLAIM")}
                      >
                        <Hand className="h-3.5 w-3.5" />
                        Claim ticket
                      </Button>
                    )}
                    {isMine && t.status === "CLAIMED" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busyId === t.id}
                        onClick={() => runAction(t.id, "START")}
                      >
                        <Play className="h-3.5 w-3.5" />
                        Start helping
                      </Button>
                    )}
                    {isMine && ["CLAIMED", "IN_PROGRESS"].includes(t.status) && (
                      <Button
                        size="sm"
                        variant="sage"
                        onClick={() => {
                          setResolveTarget(t);
                          setFeedback("");
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolve
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Modal
        open={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title={`Resolve — ${resolveTarget?.title ?? ""}`}
        description="Leave a concise note summarizing the guidance provided."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (resolveTarget) runAction(resolveTarget.id, "RESOLVE", feedback);
          }}
          className="space-y-4"
        >
          <div>
            <Label>Feedback / resolution notes</Label>
            <Textarea
              required
              rows={3}
              placeholder="e.g. Fixed HMAC verification by reading raw request.text() before parsing JSON."
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setResolveTarget(null)}>Cancel</Button>
            <Button type="submit" variant="sage" loading={Boolean(busyId)}>Mark resolved</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
