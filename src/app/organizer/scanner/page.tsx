"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Upload,
  ScanLine,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  PageHeader,
  Select,
  StatusBadge,
} from "@/components/ui/primitives";
import { CHECK_IN_TYPES, type CheckInTypeValue } from "@/lib/constants";
import { useToast } from "@/components/ui/toast";
import { cn, formatDateTime } from "@/lib/utils";

interface ScanResult {
  status: "VERIFIED" | "DUPLICATE" | "WRONG_EVENT" | "INVALID";
  message: string;
  participant?: { name: string; email: string; organization: string | null };
  passCode?: string;
  dietaryNotes?: string | null;
  tshirtSize?: string | null;
  redeemedAt?: string;
}

interface RecentScan {
  id: string;
  type: string;
  scannedAt: string;
  passCode: string;
  participantName: string;
  organization: string | null;
  scannedBy: string;
}

export default function OrganizerScannerPage() {
  const { toast } = useToast();
  const [events, setEvents] = useState<Array<{ id: string; title: string }>>([]);
  const [eventId, setEventId] = useState("");
  const [entitlement, setEntitlement] = useState<CheckInTypeValue>("CHECK_IN");
  const [manualCode, setManualCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);
  const [totalRegistered, setTotalRegistered] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [recentScans, setRecentScans] = useState<RecentScan[]>([]);
  const [cameraActive, setCameraActive] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const lastScannedRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });

  const loadStats = useCallback(async (eid: string) => {
    if (!eid) return;
    const res = await fetch(`/api/checkin/scan?eventId=${eid}`);
    if (res.ok) {
      const data = await res.json();
      setTotalRegistered(data.totalRegistered ?? 0);
      setCounts(data.counts ?? {});
      setRecentScans(data.recentScans ?? []);
    }
  }, []);

  useEffect(() => {
    fetch("/api/events")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setEvents(data);
          const live = data.find((e: { status: string }) => e.status === "LIVE") ?? data[0];
          setEventId(live.id);
        }
      });
  }, []);

  useEffect(() => {
    loadStats(eventId);
  }, [eventId, loadStats]);

  const redeemToken = useCallback(
    async (token: string) => {
      if (!eventId || !token.trim()) return;
      // Guard against duplicate rapid-fire camera frames (2s window)
      const now = Date.now();
      if (lastScannedRef.current.text === token && now - lastScannedRef.current.at < 2000) {
        return;
      }
      lastScannedRef.current = { text: token, at: now };

      setSubmitting(true);
      try {
        const res = await fetch("/api/checkin/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: token.trim(), eventId, type: entitlement }),
        });
        const data = await res.json();
        const result: ScanResult = {
          status: data.status ?? (res.ok ? "VERIFIED" : "INVALID"),
          message: data.message ?? data.error ?? "Scan processed",
          participant: data.participant,
          passCode: data.passCode,
          dietaryNotes: data.dietaryNotes,
          tshirtSize: data.tshirtSize,
          redeemedAt: data.redeemedAt,
        };
        setLastResult(result);

        if (result.status === "VERIFIED") {
          toast({ title: "Scan verified", description: result.message, variant: "success" });
        } else if (result.status === "DUPLICATE") {
          toast({ title: "Duplicate blocked", description: result.message, variant: "error" });
        } else {
          toast({ title: "Invalid pass", description: result.message, variant: "error" });
        }
        await loadStats(eventId);
      } catch {
        toast({ title: "Network error during scan", variant: "error" });
      } finally {
        setSubmitting(false);
      }
    },
    [eventId, entitlement, loadStats, toast]
  );

  async function startCamera() {
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode("hackops-qr-reader");
      scannerRef.current = qr;
      setCameraActive(true);
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          redeemToken(decodedText);
        },
        () => {
          // Ignore frame decode misses
        }
      );
    } catch {
      setCameraActive(false);
      toast({
        title: "Camera unavailable",
        description: "Upload a QR pass image or enter the pass code manually below.",
        variant: "info",
      });
    }
  }

  async function stopCamera() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Already stopped
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode("hackops-qr-file-temp");
      const decoded = await qr.scanFile(file, false);
      qr.clear();
      await redeemToken(decoded);
    } catch {
      toast({
        title: "No QR code detected",
        description: "Make sure the uploaded image contains a clear participant pass QR.",
        variant: "error",
      });
    } finally {
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Check-In Desk"
        title="QR Operations & Entitlements"
        description="Validate participant passes with atomic duplicate prevention across entrance check-in, meals, and swag."
        actions={
          <Select className="w-56" value={eventId} onChange={(e) => setEventId(e.target.value)}>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </Select>
        }
      />

      {/* Entitlement Counters */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {CHECK_IN_TYPES.map((ct) => {
          const active = entitlement === ct.value;
          const count = counts[ct.value] ?? 0;
          return (
            <button
              key={ct.value}
              type="button"
              onClick={() => setEntitlement(ct.value)}
              className={cn(
                "rounded-lg border p-3.5 text-left transition-all",
                active
                  ? "border-ink bg-ink text-canvas shadow-sm"
                  : "border-border bg-surface text-ink hover:border-border-strong"
              )}
            >
              <p className={cn("text-[11px] font-medium", active ? "text-canvas/75" : "text-ink-muted")}>
                {ct.short}
              </p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {count}
                <span className={cn("text-xs font-normal", active ? "text-canvas/60" : "text-ink-muted")}>
                  /{totalRegistered}
                </span>
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Scanner Panel */}
        <Card className="p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Scanning:{" "}
                <span className="text-accent">
                  {CHECK_IN_TYPES.find((c) => c.value === entitlement)?.label}
                </span>
              </h2>
              <p className="text-xs text-ink-secondary">
                Point camera at a participant QR pass or upload a pass image.
              </p>
            </div>
            <div className="flex gap-2">
              {cameraActive ? (
                <Button variant="secondary" size="sm" onClick={stopCamera}>
                  <CameraOff className="h-3.5 w-3.5" />
                  Stop
                </Button>
              ) : (
                <Button size="sm" onClick={startCamera}>
                  <Camera className="h-3.5 w-3.5" />
                  Start camera
                </Button>
              )}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[4px] border border-border-strong bg-[#24231F] min-h-[260px] flex items-center justify-center">
            <div id="hackops-qr-reader" className="w-full" />
            <div id="hackops-qr-file-temp" className="hidden" />
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-canvas/75">
                <ScanLine className="h-8 w-8 text-accent" />
                <p className="text-xs">Camera scanner idle</p>
                <p className="max-w-xs text-[11px] text-canvas/55">
                  Start the camera for live QR decoding, or test using image upload / pass code below.
                </p>
              </div>
            )}
          </div>

          {/* Image Upload & Manual Pass Code Fallback */}
          <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-7">
              <Label htmlFor="pass-code">Verify by Pass Code (e.g. HO-XXXXXX)</Label>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  redeemToken(manualCode);
                  setManualCode("");
                }}
                className="flex gap-2"
              >
                <Input
                  id="pass-code"
                  placeholder="HO-A1B2C3"
                  className="font-mono uppercase"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                />
                <Button type="submit" loading={submitting} variant="primary">
                  Verify
                </Button>
              </form>
            </div>
            <div className="sm:col-span-5">
              <label className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-subtle">
                <Upload className="h-3.5 w-3.5" />
                Upload QR image
                <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
              </label>
            </div>
          </div>

          {/* Immediate Feedback Banner */}
          {lastResult && (
            <div
              className={cn(
                "animate-fade-in mt-4 rounded-lg border p-4",
                lastResult.status === "VERIFIED" && "border-sage-line bg-sage-soft",
                lastResult.status === "DUPLICATE" && "border-amber-line bg-amber-soft",
                (lastResult.status === "INVALID" || lastResult.status === "WRONG_EVENT") &&
                  "border-crimson-line bg-crimson-soft"
              )}
            >
              <div className="flex items-start gap-3">
                {lastResult.status === "VERIFIED" && (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-sage" />
                )}
                {lastResult.status === "DUPLICATE" && (
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber" />
                )}
                {(lastResult.status === "INVALID" || lastResult.status === "WRONG_EVENT") && (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-crimson" />
                )}
                <div className="min-w-0 flex-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{lastResult.status}</span>
                    {lastResult.passCode && (
                      <span className="font-mono text-ink-secondary">{lastResult.passCode}</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-ink">{lastResult.message}</p>
                  {lastResult.participant && (
                    <p className="mt-1 text-ink-secondary">
                      {lastResult.participant.organization ?? lastResult.participant.email}
                      {lastResult.dietaryNotes ? ` · Dietary: ${lastResult.dietaryNotes}` : ""}
                      {lastResult.tshirtSize ? ` · Shirt: ${lastResult.tshirtSize}` : ""}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Recent Scans Log */}
        <Card className="flex flex-col lg:col-span-6">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <h2 className="text-sm font-semibold text-ink">Scan Activity Log</h2>
            <Badge tone="neutral">{recentScans.length} latest</Badge>
          </div>
          <div className="max-h-[480px] flex-1 divide-y divide-border overflow-y-auto">
            {recentScans.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-ink-muted">
                No redemptions logged yet.
              </p>
            ) : (
              recentScans.map((scan) => (
                <div
                  key={scan.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {scan.participantName}{" "}
                      <span className="font-mono text-[11px] font-normal text-ink-muted">
                        ({scan.passCode})
                      </span>
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {formatDateTime(scan.scannedAt)} · scanned by {scan.scannedBy}
                    </p>
                  </div>
                  <StatusBadge status={scan.type} />
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
