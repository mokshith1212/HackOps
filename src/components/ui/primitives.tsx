import React from "react";
import { cn } from "@/lib/utils";
import { Loader2, X } from "lucide-react";

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "sage" | "accent";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}) {
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-[4px] font-sans font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35 active:translate-y-[0.5px] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap",
        size === "sm" && "h-8 px-3 text-xs",
        size === "md" && "h-9 px-3.5 text-[13px]",
        size === "lg" && "h-10 px-5 text-[13px]",
        variant === "primary" && "bg-ink text-canvas hover:bg-[#35332d]",
        variant === "accent" && "bg-accent text-white hover:bg-accent-hover",
        variant === "secondary" &&
          "border border-border-strong bg-surface text-ink hover:bg-subtle",
        variant === "ghost" && "text-ink-secondary hover:bg-subtle hover:text-ink",
        variant === "danger" && "bg-crimson text-white hover:bg-[#934037]",
        variant === "sage" && "bg-sage text-white hover:bg-sage-hover",
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[6px] border border-border bg-surface shadow-card",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-[4px] border border-border-strong bg-surface px-3 text-[13px] text-ink placeholder:text-ink-muted transition-colors focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/8 disabled:bg-subtle disabled:text-ink-muted",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-[4px] border border-border-strong bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-ink-muted transition-colors focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/8 disabled:bg-subtle disabled:text-ink-muted",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-9 w-full rounded-[4px] border border-border-strong bg-surface px-3 text-[13px] text-ink transition-colors focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/8 disabled:bg-subtle",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({
  className,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("mb-1.5 block text-[11px] font-medium tracking-[0.01em] text-ink-secondary", className)}
      {...props}
    >
      {children}
    </label>
  );
}

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "accent" | "sage" | "amber" | "crimson" | "info";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[3px] border px-1.5 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap",
        tone === "neutral" && "border-border bg-subtle/80 text-ink-secondary",
        tone === "accent" && "border-accent-line bg-accent-soft text-accent",
        tone === "sage" && "border-sage-line bg-sage-soft text-[#515A46]",
        tone === "amber" && "border-amber-line bg-amber-soft text-[#7E5F28]",
        tone === "crimson" && "border-crimson-line bg-crimson-soft text-crimson",
        tone === "info" && "border-slateinfo-line bg-slateinfo-soft text-slateinfo",
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  const label = status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

  let dotColor = "bg-ink-muted";
  let textColor = "text-ink-secondary";

  if (["LIVE", "CONFIRMED", "VERIFIED", "RESOLVED", "SUBMITTED", "ACCEPTED", "COMPLETED", "PUBLISHED"].includes(s)) {
    dotColor = "bg-sage";
    textColor = "text-[#515A46]";
  } else if (["PENDING", "WAITLISTED", "DRAFT", "CLAIMED"].includes(s)) {
    dotColor = "bg-amber";
    textColor = "text-[#7E5F28]";
  } else if (["IN_PROGRESS", "REGISTRATION_OPEN", "JUDGING"].includes(s)) {
    dotColor = "bg-accent";
    textColor = "text-accent";
  } else if (["CANCELLED", "REJECTED", "DUPLICATE", "HIGH", "OVERRUN"].includes(s)) {
    dotColor = "bg-crimson";
    textColor = "text-crimson";
  }

  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap", textColor)}>
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", dotColor)} />
      {label}
    </span>
  );
}

export function StatTile({
  label,
  value,
  sublabel,
  tone = "default",
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  tone?: "default" | "accent" | "sage" | "crimson" | "amber";
}) {
  return (
    <div className="border-t border-border pt-3.5 pb-1">
      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-secondary">
        {label}
      </p>
      <p
        className={cn(
          "mt-1.5 font-display text-[28px] font-medium leading-none tracking-[-0.03em] tabular-nums",
          tone === "default" && "text-ink",
          tone === "accent" && "text-accent",
          tone === "sage" && "text-[#515A46]",
          tone === "crimson" && "text-crimson",
          tone === "amber" && "text-amber"
        )}
      >
        {value}
      </p>
      {sublabel && <p className="mt-1.5 text-xs text-ink-secondary">{sublabel}</p>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-[26px] font-medium leading-[1.15] tracking-[-0.025em] text-ink sm:text-[30px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-ink-secondary">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[6px] border border-dashed border-border-strong bg-surface/50 px-6 py-12 text-center">
      {icon && <div className="mb-3 rounded-full bg-subtle p-2.5 text-ink-secondary">{icon}</div>}
      <p className="font-display text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-secondary">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-[1px]">
      <div
        className={cn(
          "animate-dropdown w-full overflow-hidden rounded-[6px] border border-border-strong bg-surface shadow-pop",
          maxWidth
        )}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="font-display text-base font-medium tracking-[-0.015em] text-ink">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-ink-secondary">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-ink-secondary hover:bg-subtle hover:text-ink"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-[4px] bg-subtle", className)} />;
}
