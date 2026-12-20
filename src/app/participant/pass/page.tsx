"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ShieldCheck, CalendarDays, MapPin, Download } from "lucide-react";
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { CHECK_IN_TYPES } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";

interface PassData {
  registrationId: string;
  passCode: string;
  status: string;
  dietaryNotes: string | null;
  tshirtSize: string | null;
  qrDataUrl: string;
  event: { title: string; venue: string; startsAt: string };
  participant: { name: string; email: string; organization: string | null };
  team: { name: string; tableNumber: string | null } | null;
  entitlements: Array<{ type: string; scannedAt: string }>;
}

export default function ParticipantPassPage() {
  const [pass, setPass] = useState<PassData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/events")
      .then((r) => r.json())
      .then(async (events) => {
        if (!Array.isArray(events)) return;
        for (const ev of events) {
          const res = await fetch(`/api/pass/${ev.id}`);
          if (res.ok) {
            setPass(await res.json());
            break;
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <Skeleton className="h-96 max-w-md rounded-lg" />;
  }

  if (!pass) {
    return (
      <div>
        <PageHeader eyebrow="Digital Credential" title="My QR Pass" />
        <EmptyState
          title="No event pass issued yet"
          description="Register for an event to generate your encrypted digital check-in pass."
        />
      </div>
    );
  }

  const redeemedMap = new Map(pass.entitlements.map((e) => [e.type, e.scannedAt]));
  const isCheckedIn = redeemedMap.has("CHECK_IN");

  return (
    <div>
      <PageHeader
        eyebrow="Digital Credential"
        title="My Event Pass"
        description="Present this pass at the registration desk, meal stations, and swag booth. Secret tokens are never exposed to the browser."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Crisp Editorial Ticket Card */}
        <Card className="overflow-hidden border-border-strong lg:col-span-5">
          <div className="flex items-center justify-between bg-ink px-5 py-4 text-canvas">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-widest text-canvas/70">
                HackOps Pass
              </p>
              <p className="font-serif text-lg font-medium">{pass.event.title}</p>
            </div>
            <Badge tone={isCheckedIn ? "sage" : "amber"}>
              {isCheckedIn ? "Checked in" : "Not scanned"}
            </Badge>
          </div>

          <div className="flex flex-col items-center bg-surface p-6 text-center">
            <div className="rounded-lg border border-border-strong bg-white p-3 shadow-sm">
              {/* Server-rendered QR image; raw secret token never leaves server */}
              <img
                src={pass.qrDataUrl}
                alt="Participant Event QR Pass"
                className="h-56 w-56 object-contain"
              />
            </div>

            <p className="mt-4 font-mono text-sm font-semibold tracking-wider text-ink">
              {pass.passCode}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-sage" />
              Encrypted & hash-verified on server
            </p>

            <a href={pass.qrDataUrl} download={`hackops-pass-${pass.passCode}.png`} className="mt-4">
              <Button variant="secondary" size="sm">
                <Download className="h-3.5 w-3.5" />
                Save QR image
              </Button>
            </a>
          </div>

          <div className="space-y-2 border-t border-dashed border-border-strong bg-canvas/70 px-5 py-4 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-muted">Attendee</span>
              <span className="font-medium text-ink">{pass.participant.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Team</span>
              <span className="font-medium text-ink">
                {pass.team ? `${pass.team.name}${pass.team.tableNumber ? ` (${pass.team.tableNumber})` : ""}` : "Solo"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Preferences</span>
              <span className="text-ink-secondary">
                {pass.dietaryNotes ?? "Standard"} · Size {pass.tshirtSize ?? "M"}
              </span>
            </div>
            <div className="flex items-center gap-1.5 pt-2 text-[11px] text-ink-muted border-t border-border">
              <MapPin className="h-3 w-3" />
              {pass.event.venue}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
              <CalendarDays className="h-3 w-3" />
              {formatDateTime(pass.event.startsAt)}
            </div>
          </div>
        </Card>

        {/* Entitlements Checklist */}
        <Card className="p-6 lg:col-span-7">
          <h2 className="text-sm font-semibold text-ink">Entitlement Redemption Status</h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Each entitlement can only be redeemed once. Duplicate scans are automatically rejected.
          </p>
          <div className="mt-5 divide-y divide-border rounded-md border border-border">
            {CHECK_IN_TYPES.map((ct) => {
              const redeemedAt = redeemedMap.get(ct.value);
              return (
                <div key={ct.value} className="flex items-center justify-between px-4 py-3.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2
                      className={redeemedAt ? "h-4 w-4 text-sage" : "h-4 w-4 text-border-strong"}
                    />
                    <span className="font-medium text-ink">{ct.label}</span>
                  </div>
                  {redeemedAt ? (
                    <Badge tone="sage">Redeemed · {formatDateTime(redeemedAt)}</Badge>
                  ) : (
                    <Badge tone="neutral">Available</Badge>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
