import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function HackOpsLogo({
  href = "/",
  className,
  subtitle,
  compact = false,
}: {
  href?: string;
  className?: string;
  subtitle?: string;
  compact?: boolean;
}) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 group shrink-0", className)}>
      <svg
        width={compact ? "18" : "20"}
        height={compact ? "18" : "20"}
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        className="shrink-0 transition-transform duration-150 group-hover:scale-[1.04]"
      >
        <rect x="2" y="2.5" width="4.5" height="15" rx="0.75" fill="#24231F" />
        <rect x="13.5" y="2.5" width="4.5" height="15" rx="0.75" fill="#24231F" />
        <rect x="6.5" y="8.25" width="7" height="3.5" fill="#C66B43" />
      </svg>
      <span className="flex items-baseline gap-2 leading-none">
        <span
          className={cn(
            "font-display font-semibold tracking-[-0.03em] text-ink",
            compact ? "text-[16px]" : "text-[17px]"
          )}
        >
          HackOps
        </span>
        {subtitle && (
          <span className="hidden text-[11px] font-medium text-ink-secondary sm:inline">
            {subtitle}
          </span>
        )}
      </span>
    </Link>
  );
}
