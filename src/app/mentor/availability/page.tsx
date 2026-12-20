"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Button, Card, Input, Label, PageHeader, Textarea } from "@/components/ui/primitives";
import { SKILL_CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

export default function MentorAvailabilityPage() {
  const { toast } = useToast();
  const [eventId, setEventId] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);
  const [specialtyTracks, setSpecialtyTracks] = useState<string[]>([]);
  const [location, setLocation] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/events").then((r) => r.json()),
      fetch("/api/auth/me").then((r) => r.json()),
    ]).then(async ([events, me]) => {
      if (Array.isArray(events) && events.length > 0) {
        const ev = events.find((e: { status: string }) => e.status === "LIVE") ?? events[0];
        setEventId(ev.id);
        const res = await fetch(`/api/mentor/availability?eventId=${ev.id}`);
        if (res.ok) {
          const list = await res.json();
          const mine = list.find((a: { mentorId: string }) => a.mentorId === me.id);
          if (mine) {
            setIsAvailable(mine.isAvailable);
            setSpecialtyTracks(mine.specialtyTracks ?? []);
            setLocation(mine.location ?? "");
            setStatusNote(mine.statusNote ?? "");
          }
        }
      }
    });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/mentor/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, isAvailable, specialtyTracks, location, statusNote }),
      });
      if (res.ok) {
        toast({ title: "Availability updated", variant: "success" });
      } else {
        toast({ title: "Failed to save", variant: "error" });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Mentor Status"
        title="Configure Availability"
        description="Broadcast your real-time availability and floor location to organizers and teams."
      />
      <Card className="max-w-xl p-6">
        <form onSubmit={handleSave} className="space-y-5">
          <div className="flex items-center justify-between rounded-md border border-border bg-canvas/70 p-4">
            <div>
              <p className="text-sm font-medium text-ink">Accepting new help tickets</p>
              <p className="text-xs text-ink-secondary">
                {isAvailable ? "Visible as available in the live queue." : "Shown as busy / taking a break."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsAvailable(!isAvailable)}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors",
                isAvailable ? "bg-sage" : "bg-border-strong"
              )}
              aria-pressed={isAvailable}
            >
              <span
                className={cn(
                  "inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform",
                  isAvailable ? "translate-x-5" : "translate-x-0"
                )}
              />
            </button>
          </div>

          <div>
            <Label>Floor location / Bay</Label>
            <Input
              placeholder="Mentor Bay 1"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div>
            <Label>Status note</Label>
            <Textarea
              rows={2}
              placeholder="e.g. Available for ML eval, RAG debugging & pitch rehearsals"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
            />
          </div>

          <div>
            <Label>Specialties</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SKILL_CATEGORIES.map((sk) => {
                const active = specialtyTracks.includes(sk);
                return (
                  <button
                    key={sk}
                    type="button"
                    onClick={() =>
                      setSpecialtyTracks((prev) =>
                        active ? prev.filter((x) => x !== sk) : [...prev, sk]
                      )
                    }
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium",
                      active ? "border-ink bg-ink text-canvas" : "border-border-strong bg-surface text-ink-secondary"
                    )}
                  >
                    {sk}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end border-t border-border pt-4">
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" />
              Save availability
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
