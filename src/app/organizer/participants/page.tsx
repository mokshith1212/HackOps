"use client";

import React, { useEffect, useState } from "react";
import { Search, CheckCircle2, XCircle } from "lucide-react";
import {
  Badge,
  Card,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui/primitives";

interface ParticipantRow {
  registrationId: string;
  name: string;
  email: string;
  organization: string | null;
  skills: string[];
  status: string;
  passCode: string;
  dietaryNotes: string | null;
  tshirtSize: string | null;
  team: { id: string; name: string; tableNumber: string | null } | null;
  checkedIn: boolean;
  entitlements: string[];
}

export default function OrganizerParticipantsPage() {
  const [events, setEvents] = useState<Array<{ id: string; title: string }>>([]);
  const [eventId, setEventId] = useState("");
  const [rows, setRows] = useState<ParticipantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [checkedFilter, setCheckedFilter] = useState("all");

  useEffect(() => {
    fetch("/api/events")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setEvents(data);
          const live = data.find((e: { status: string }) => e.status === "LIVE") ?? data[0];
          setEventId(live.id);
        } else {
          setLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    if (!eventId) return;
    setLoading(true);
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (checkedFilter !== "all") params.set("checkedIn", checkedFilter);
    fetch(`/api/events/${eventId}/participants?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setRows(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false));
  }, [eventId, query, checkedFilter]);

  const checkedInCount = rows.filter((r) => r.checkedIn).length;

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Participants"
        description="Search registered attendees, inspect team assignments, dietary preferences, and pass redemption history."
        actions={
          <Select
            className="w-56"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </Select>
        }
      />

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
          <Input
            className="pl-9"
            placeholder="Search name, email, team, or pass code…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-ink-secondary">
            {checkedInCount} / {rows.length} checked in
          </span>
          <Select
            className="w-40"
            value={checkedFilter}
            onChange={(e) => setCheckedFilter(e.target.value)}
          >
            <option value="all">All attendees</option>
            <option value="yes">Checked in</option>
            <option value="no">Not checked in</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-border bg-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">Participant</th>
                <th className="px-4 py-3">Pass Code</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Attendance</th>
                <th className="px-4 py-3">Redeemed</th>
                <th className="px-4 py-3">Preferences</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-4 py-3">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-muted">
                    No matching participants found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.registrationId} className="hover:bg-canvas/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{row.name}</p>
                      <p className="text-[11px] text-ink-muted">
                        {row.email}
                        {row.organization ? ` · ${row.organization}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-ink-secondary">
                      {row.passCode}
                    </td>
                    <td className="px-4 py-3">
                      {row.team ? (
                        <div>
                          <p className="font-medium text-ink">{row.team.name}</p>
                          {row.team.tableNumber && (
                            <p className="font-mono text-[11px] text-ink-muted">
                              Table {row.team.tableNumber}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-ink-muted">Solo</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.checkedIn ? (
                        <Badge tone="sage">
                          <CheckCircle2 className="h-3 w-3" />
                          Checked in
                        </Badge>
                      ) : (
                        <Badge tone="neutral">
                          <XCircle className="h-3 w-3" />
                          Pending
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {row.entitlements.length === 0 ? (
                          <span className="text-ink-muted">—</span>
                        ) : (
                          row.entitlements.map((e) => (
                            <Badge key={e} tone="info">
                              {e.replace("MEAL_", "").replace("_", " ")}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">
                      {row.dietaryNotes ?? "Standard"} · Size {row.tshirtSize ?? "M"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
