"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Radio, Clock } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatTile,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatDateTime, formatDurationMinutes } from "@/lib/utils";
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
  claimedAt: string | null;
  resolvedAt: string | null;
  track: { name: string; colorHex: string } | null;
  team: { name: string } | null;
  createdBy: { name: string };
  claimedBy: { name: string } | null;
}

interface MentorAvail {
  id: string;
  isAvailable: boolean;
  specialtyTracks: string[];
  location: string | null;
  statusNote: string | null;
  mentor: { name: string; organization: string | null; title: string | null };
}

export default function OrganizerMentorsPage() {
  const { toast } = useToast();
  const [eventId, setEventId] = useState("");
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [stats, setStats] = useState({ pending: 0, claimed: 0, inProgress: 0, resolved: 0, avgWaitMinutes: 0 });
  const [mentors, setMentors] = useState<MentorAvail[]>([]);
  const [liveConnected, setLiveConnected] = useState(false);

  const loadData = useCallback(async (eid: string) => {
    if (!eid) return;
    const [tRes, aRes] = await Promise.all([
      fetch(`/api/mentor/tickets?eventId=${eid}`),
      fetch(`/api/mentor/availability?eventId=${eid}`),
    ]);
    if (tRes.ok) {
      const td = await tRes.json();
      setTickets(td.tickets ?? []);
      setStats(td.stats ?? { pending: 0, claimed: 0, inProgress: 0, resolved: 0, avgWaitMinutes: 0 });
    }
    if (aRes.ok) {
      setMentors(await aRes.json());
    }
  }, []);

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
    if (!eventId) return;
    loadData(eventId);
    const es = new EventSource(`/api/mentor/stream?eventId=${eventId}`);
    es.addEventListener("connected", () => setLiveConnected(true));
    es.addEventListener("ticket:updated", () => loadData(eventId));
    es.addEventListener("availability:updated", () => loadData(eventId));
    es.onerror = () => setLiveConnected(false);
    return () => es.close();
  }, [eventId, loadData]);

  async function handleAction(ticketId: string, action: "REOPEN" | "RESOLVE") {
    const res = await fetch(`/api/mentor/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      toast({ title: `Ticket ${action.toLowerCase()}d`, variant: "success" });
      await loadData(eventId);
    } else {
      const d = await res.json();
      toast({ title: "Action failed", description: d.error, variant: "error" });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Queue Management"
        title="Mentor Queue Monitor"
        description="Real-time view of help requests, mentor availability, and average response latency."
        actions={
          <Badge tone={liveConnected ? "sage" : "neutral"}>
            <Radio className="h-3 w-3" />
            {liveConnected ? "Live stream" : "Connecting…"}
          </Badge>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Pending tickets" value={stats.pending} tone={stats.pending > 0 ? "amber" : "sage"} />
        <StatTile label="Claimed / Active" value={stats.claimed + stats.inProgress} tone="accent" />
        <StatTile label="Resolved" value={stats.resolved} tone="sage" />
        <StatTile label="Avg. wait time" value={formatDurationMinutes(stats.avgWaitMinutes)} />
      </div>

      {/* Mentor Availability */}
      <div className="grid gap-3 md:grid-cols-3">
        {mentors.map((m) => (
          <Card key={m.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-ink">{m.mentor.name}</p>
                <p className="text-xs text-ink-muted">{m.mentor.title ?? m.mentor.organization}</p>
              </div>
              <Badge tone={m.isAvailable ? "sage" : "amber"}>
                {m.isAvailable ? "Available" : "Busy"}
              </Badge>
            </div>
            {m.statusNote && <p className="mt-2 text-xs text-ink-secondary">{m.statusNote}</p>}
            {m.location && (
              <p className="mt-2 font-mono text-[11px] text-ink-muted">Location: {m.location}</p>
            )}
          </Card>
        ))}
      </div>

      {/* Tickets Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-border bg-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">Table / Team</th>
                <th className="px-4 py-3">Issue</th>
                <th className="px-4 py-3">Track</th>
                <th className="px-4 py-3">Mentor</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tickets.map((t) => (
                <tr key={t.id} className="hover:bg-canvas/70">
                  <td className="px-4 py-3">
                    <p className="font-mono font-semibold text-ink">{t.tableNumber}</p>
                    <p className="text-[11px] text-ink-muted">{t.team?.name ?? t.createdBy.name}</p>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <p className="font-medium text-ink">{t.title}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-muted">
                      <Clock className="h-3 w-3" />
                      {formatDateTime(t.createdAt)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {t.track ? (
                      <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.track.colorHex }} />
                        {t.track.name}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">
                    {t.claimedBy?.name ?? <span className="text-ink-muted">Unassigned</span>}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {t.status !== "RESOLVED" && t.status !== "CANCELLED" ? (
                      <Button variant="secondary" size="sm" onClick={() => handleAction(t.id, "RESOLVE")}>
                        Resolve
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => handleAction(t.id, "REOPEN")}>
                        Reopen
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
