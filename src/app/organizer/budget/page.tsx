"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  StatTile,
  Textarea,
} from "@/components/ui/primitives";
import { BUDGET_CATEGORIES } from "@/lib/constants";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

interface BudgetSummary {
  totalIncome: number;
  pendingIncome: number;
  totalExpenses: number;
  remainingBudget: number;
  utilizationPct: number;
  isOverrun: boolean;
  byCategory: Array<{
    category: string;
    label: string;
    color: string;
    amount: number;
    sharePct: number;
  }>;
}

interface BudgetItem {
  id: string;
  title: string;
  category: string;
  amount: number;
  vendor: string | null;
  notes: string | null;
  incurredAt: string;
}

export default function OrganizerBudgetPage() {
  const { toast } = useToast();
  const [eventId, setEventId] = useState("");
  const [items, setItems] = useState<BudgetItem[]>([]);
  const [summary, setSummary] = useState<BudgetSummary | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "FOOD",
    amount: 1200,
    vendor: "",
    notes: "",
  });

  const load = useCallback(async (eid: string) => {
    if (!eid) return;
    const res = await fetch(`/api/budget?eventId=${eid}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setSummary(data.summary ?? null);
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
    load(eventId);
  }, [eventId, load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/budget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, eventId, amount: Number(form.amount), type: "EXPENSE" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not record expense", description: data.error, variant: "error" });
      } else {
        toast({ title: "Expense recorded", variant: "success" });
        setOpen(false);
        setForm({ title: "", category: "FOOD", amount: 1200, vendor: "", notes: "" });
        await load(eventId);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/budget?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Expense removed", variant: "info" });
      await load(eventId);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Financial Management"
        title="Budget & Expenses"
        description="Monitor confirmed sponsorship income against categorized expenses with automatic overrun detection."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            Record expense
          </Button>
        }
      />

      {summary?.isOverrun && (
        <div className="flex items-start gap-3 rounded-lg border border-crimson-line bg-crimson-soft px-4 py-3.5 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-crimson" />
          <div>
            <p className="font-semibold text-crimson">
              Budget Overrun Alert — Exceeded by {formatCurrency(Math.abs(summary.remainingBudget))}
            </p>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Total expenses ({formatCurrency(summary.totalExpenses)}) exceed confirmed sponsorship income ({formatCurrency(summary.totalIncome)}). Confirm pending pledges or adjust planned spending.
            </p>
          </div>
        </div>
      )}

      {summary && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              label="Confirmed income"
              value={formatCurrency(summary.totalIncome)}
              sublabel={`+${formatCurrency(summary.pendingIncome)} pending`}
            />
            <StatTile label="Total expenses" value={formatCurrency(summary.totalExpenses)} />
            <StatTile
              label="Remaining budget"
              value={formatCurrency(summary.remainingBudget)}
              tone={summary.isOverrun ? "crimson" : "sage"}
            />
            <StatTile
              label="Utilization"
              value={`${summary.utilizationPct}%`}
              tone={summary.isOverrun ? "crimson" : summary.utilizationPct > 85 ? "amber" : "sage"}
            />
          </div>

          <Card className="p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Budget Utilization Progress</span>
              <span className="font-mono text-ink-secondary">
                {formatCurrency(summary.totalExpenses)} / {formatCurrency(summary.totalIncome)}
              </span>
            </div>
            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className={cn(
                  "h-full transition-all duration-300",
                  summary.isOverrun
                    ? "bg-crimson"
                    : summary.utilizationPct > 85
                    ? "bg-amber"
                    : "bg-sage"
                )}
                style={{ width: `${Math.min(100, Math.max(0, summary.utilizationPct))}%` }}
              />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-5">
              {summary.byCategory.map((cat) => (
                <div key={cat.category} className="rounded-md border border-border bg-canvas/70 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                    {cat.label}
                  </div>
                  <p className="mt-1 font-mono text-sm font-semibold text-ink">
                    {formatCurrency(cat.amount)}
                  </p>
                  <p className="text-[11px] text-ink-muted">{cat.sharePct}% share</p>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-border bg-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">Line Item</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-canvas/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{item.title}</p>
                    {item.notes && <p className="text-[11px] text-ink-muted">{item.notes}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="neutral">{item.category}</Badge>
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{item.vendor ?? "—"}</td>
                  <td className="px-4 py-3 text-ink-muted">{formatDate(item.incurredAt)}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-ink">
                    {formatCurrency(item.amount)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="rounded p-1.5 text-ink-muted hover:bg-crimson-soft hover:text-crimson"
                      aria-label="Delete expense"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Record Expense">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Expense description</Label>
            <Input
              required
              placeholder="e.g. Late-night pizza & coffee restock"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Category</Label>
              <Select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {BUDGET_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Amount (USD)</Label>
              <Input
                type="number"
                min={1}
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
              />
            </div>
          </div>
          <div>
            <Label>Vendor</Label>
            <Input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Record expense</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
