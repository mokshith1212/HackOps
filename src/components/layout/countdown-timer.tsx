"use client";

import React, { useEffect, useState } from "react";
import { Clock, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export function CountdownTimer({
  deadline,
  label = "Closes in",
  compact = false,
}: {
  deadline: string | Date;
  label?: string;
  compact?: boolean;
}) {
  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  useEffect(() => {
    const target = typeof deadline === "string" ? new Date(deadline).getTime() : deadline.getTime();
    const tick = () => setRemainingMs(target - Date.now());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [deadline]);

  if (remainingMs === null) {
    return (
      <div className="inline-flex items-center gap-2 rounded-[4px] border border-border bg-subtle/70 px-2.5 py-1.5 font-display text-xs text-ink-secondary tabular-nums">
        <Clock className="h-3.5 w-3.5" />
        <span>--:--:--</span>
      </div>
    );
  }

  if (remainingMs <= 0) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-[4px] border border-crimson-line bg-crimson-soft px-2.5 py-1.5 text-xs font-medium text-crimson">
        <Lock className="h-3.5 w-3.5" />
        <span>Submission locked</span>
      </div>
    );
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  const isUrgent = remainingMs < 2 * 60 * 60 * 1000;

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-[4px] border px-2.5 py-1.5",
        isUrgent
          ? "border-accent-line bg-accent-soft text-accent"
          : "border-border-strong bg-surface text-ink"
      )}
    >
      <Clock className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
      {!compact && <span className="text-[11px] font-medium text-ink-secondary">{label}</span>}
      <span className="font-display text-xs font-semibold tracking-tight tabular-nums">
        {days > 0 ? `${days}d ` : ""}
        {pad(hours)}:{pad(minutes)}:{pad(seconds)}
      </span>
    </div>
  );
}
