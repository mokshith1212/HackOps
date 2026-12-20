"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CalendarDays, MapPin, CheckCircle2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

interface EventItem {
  id: string;
  title: string;
  tagline: string;
  venue: string;
  startsAt: string;
  status: string;
  maxParticipants: number;
  _count: { registrations: number; teams: number };
  tracks: Array<{ id: string; name: string; colorHex: string }>;
}

export default function ParticipantEventsPage() {
  const { toast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [registeredIds, setRegisteredIds] = useState<Set<string>>(new Set());
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/events");
    if (res.ok) {
      const list: EventItem[] = await res.json();
      setEvents(list.filter((e) => e.status !== "DRAFT"));
      const regSet = new Set<string>();
      await Promise.all(
        list.map(async (ev) => {
          const pr = await fetch(`/api/pass/${ev.id}`);
          if (pr.ok) regSet.add(ev.id);
        })
      );
      setRegisteredIds(regSet);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleRegister(eventId: string) {
    setSubmittingId(eventId);
    try {
      const res = await fetch(`/api/events/${eventId}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dietaryNotes: "Standard", tshirtSize: "M" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Registration failed", description: data.error, variant: "error" });
      } else {
        toast({
          title: "Registered successfully!",
          description: `Your pass code is ${data.passCode}.`,
          variant: "success",
        });
        await load();
      }
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Directory"
        title="Explore Events"
        description="Register for active hackathons to automatically receive your encrypted digital QR pass."
      />

      <div className="grid gap-5 md:grid-cols-2">
        {events.map((ev) => {
          const isRegistered = registeredIds.has(ev.id);
          return (
            <Card key={ev.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-serif text-xl font-medium text-ink">{ev.title}</h2>
                  <StatusBadge status={ev.status} />
                </div>
                <p className="mt-2 text-sm text-ink-secondary">{ev.tagline}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {ev.tracks.map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary"
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: t.colorHex }} />
                      {t.name}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap gap-4 border-t border-border pt-3 text-xs text-ink-secondary">
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-ink-muted" />
                    {formatDate(ev.startsAt)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-ink-muted" />
                    {ev.venue}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between">
                <span className="font-mono text-xs text-ink-muted">
                  {ev._count.registrations}/{ev.maxParticipants} registered
                </span>
                {isRegistered ? (
                  <Badge tone="sage">
                    <CheckCircle2 className="h-3 w-3" />
                    Registered
                  </Badge>
                ) : (
                  <Button
                    size="sm"
                    loading={submittingId === ev.id}
                    onClick={() => handleRegister(ev.id)}
                  >
                    Register now
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
