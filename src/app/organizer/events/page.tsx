"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, CalendarDays, MapPin, Tag, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
  Skeleton,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { EVENT_STATUSES } from "@/lib/constants";
import { formatDateTime, toDatetimeLocalValue } from "@/lib/utils";

interface TrackItem {
  id: string;
  name: string;
  description: string;
  colorHex: string;
}

interface EventRecord {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  registrationDeadline: string;
  submissionDeadline: string;
  maxTeamSize: number;
  maxParticipants: number;
  status: string;
  tracks: TrackItem[];
  _count: { registrations: number; teams: number; submissions: number };
}

export default function OrganizerEventsPage() {
  const { toast } = useToast();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<EventRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [newTrackName, setNewTrackName] = useState("");
  const [newTrackDesc, setNewTrackDesc] = useState("");
  const [newTrackColor, setNewTrackColor] = useState("#C66B43");

  const [form, setForm] = useState({
    title: "",
    tagline: "",
    description: "",
    venue: "",
    startsAt: "",
    endsAt: "",
    registrationDeadline: "",
    submissionDeadline: "",
    maxTeamSize: 4,
    maxParticipants: 180,
    status: "REGISTRATION_OPEN",
  });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/events");
      const data = await res.json();
      if (Array.isArray(data)) setEvents(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    const base = Date.now();
    const fmt = (hrs: number) => toDatetimeLocalValue(new Date(base + hrs * 3600000));
    setEditing(null);
    setForm({
      title: "",
      tagline: "",
      description: "",
      venue: "",
      startsAt: fmt(24),
      endsAt: fmt(60),
      registrationDeadline: fmt(20),
      submissionDeadline: fmt(58),
      maxTeamSize: 4,
      maxParticipants: 180,
      status: "REGISTRATION_OPEN",
    });
    setCreateOpen(true);
  }

  function openEdit(ev: EventRecord) {
    setEditing(ev);
    setForm({
      title: ev.title,
      tagline: ev.tagline,
      description: ev.description,
      venue: ev.venue,
      startsAt: toDatetimeLocalValue(ev.startsAt),
      endsAt: toDatetimeLocalValue(ev.endsAt),
      registrationDeadline: toDatetimeLocalValue(ev.registrationDeadline),
      submissionDeadline: toDatetimeLocalValue(ev.submissionDeadline),
      maxTeamSize: ev.maxTeamSize,
      maxParticipants: ev.maxParticipants,
      status: ev.status,
    });
    setCreateOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/events/${editing.id}` : "/api/events";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Save failed", description: data.error, variant: "error" });
      } else {
        toast({
          title: editing ? "Event updated" : "Event created",
          description: data.title,
          variant: "success",
        });
        setCreateOpen(false);
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAddTrack(eventId: string) {
    if (!newTrackName.trim()) return;
    const res = await fetch(`/api/events/${eventId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        newTrack: {
          name: newTrackName.trim(),
          description: newTrackDesc.trim(),
          colorHex: newTrackColor,
        },
      }),
    });
    if (res.ok) {
      toast({ title: "Track added", variant: "success" });
      setNewTrackName("");
      setNewTrackDesc("");
      const updated = await res.json();
      setEditing(updated);
      await load();
    } else {
      toast({ title: "Could not add track", variant: "error" });
    }
  }

  async function handleDeleteTrack(eventId: string, trackId: string) {
    const res = await fetch(`/api/events/${eventId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deleteTrackId: trackId }),
    });
    if (res.ok) {
      const updated = await res.json();
      setEditing(updated);
      await load();
      toast({ title: "Track removed", variant: "info" });
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Event Management"
        description="Configure hackathon schedules, submission deadlines, capacity limits, statuses, and competition tracks."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New event
          </Button>
        }
      />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((ev) => (
            <Card key={ev.id} className="p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-serif text-xl font-medium text-ink">{ev.title}</h2>
                    <StatusBadge status={ev.status} />
                  </div>
                  <p className="mt-1 text-sm text-ink-secondary">{ev.tagline}</p>

                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-ink-secondary">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-ink-muted" />
                      {ev.venue}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-ink-muted" />
                      Deadline: {formatDateTime(ev.submissionDeadline)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {ev.tracks.map((t) => (
                      <span
                        key={t.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: t.colorHex }}
                        />
                        {t.name}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
                  <div className="flex gap-4 font-mono text-xs text-ink-secondary">
                    <span>{ev._count.registrations} reg</span>
                    <span>{ev._count.teams} teams</span>
                    <span>{ev._count.submissions} subs</span>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => openEdit(ev)}>
                    Edit event & tracks
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={editing ? "Edit Event & Tracks" : "Create New Event"}
        description="Submission deadlines are enforced strictly on the server."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Event title</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div>
              <Label>Status</Label>
              <Select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {EVENT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label>Tagline</Label>
            <Input
              required
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            />
          </div>

          <div>
            <Label>Description</Label>
            <Textarea
              rows={3}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <Label>Venue</Label>
              <Input
                required
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
              />
            </div>
            <div>
              <Label>Max team size</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={form.maxTeamSize}
                onChange={(e) => setForm({ ...form, maxTeamSize: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Participant cap</Label>
              <Input
                type="number"
                min={10}
                value={form.maxParticipants}
                onChange={(e) => setForm({ ...form, maxParticipants: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Starts at</Label>
              <Input
                type="datetime-local"
                required
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              />
            </div>
            <div>
              <Label>Ends at</Label>
              <Input
                type="datetime-local"
                required
                value={form.endsAt}
                onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
              />
            </div>
            <div>
              <Label>Registration deadline</Label>
              <Input
                type="datetime-local"
                required
                value={form.registrationDeadline}
                onChange={(e) => setForm({ ...form, registrationDeadline: e.target.value })}
              />
            </div>
            <div>
              <Label>Submission deadline (server-locked)</Label>
              <Input
                type="datetime-local"
                required
                value={form.submissionDeadline}
                onChange={(e) => setForm({ ...form, submissionDeadline: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save changes" : "Create event"}
            </Button>
          </div>
        </form>

        {editing && (
          <div className="mt-6 border-t border-border pt-5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              <Tag className="h-3.5 w-3.5" />
              Competition Tracks
            </h3>
            <div className="mt-3 space-y-2">
              {editing.tracks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-md border border-border bg-canvas/60 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.colorHex }} />
                    <span className="font-medium text-ink">{t.name}</span>
                    {t.description && <span className="text-ink-muted">— {t.description}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteTrack(editing.id, t.id)}
                    className="rounded p-1 text-ink-muted hover:bg-crimson-soft hover:text-crimson"
                    aria-label="Delete track"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-12">
              <Input
                className="sm:col-span-4"
                placeholder="Track name"
                value={newTrackName}
                onChange={(e) => setNewTrackName(e.target.value)}
              />
              <Input
                className="sm:col-span-5"
                placeholder="Short description"
                value={newTrackDesc}
                onChange={(e) => setNewTrackDesc(e.target.value)}
              />
              <Input
                className="sm:col-span-1 px-1"
                type="color"
                value={newTrackColor}
                onChange={(e) => setNewTrackColor(e.target.value)}
              />
              <Button
                type="button"
                variant="secondary"
                className="sm:col-span-2"
                onClick={() => handleAddTrack(editing.id)}
              >
                Add
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
