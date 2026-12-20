"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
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
  StatusBadge,
  Textarea,
} from "@/components/ui/primitives";
import { SPONSOR_TIERS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

interface SponsorItem {
  id: string;
  name: string;
  tier: string;
  amount: number;
  contactName: string | null;
  contactEmail: string | null;
  status: string;
  notes: string | null;
}

export default function OrganizerSponsorsPage() {
  const { toast } = useToast();
  const [eventId, setEventId] = useState("");
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [confirmedIncome, setConfirmedIncome] = useState(0);
  const [pendingIncome, setPendingIncome] = useState(0);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    tier: "GOLD",
    amount: 5000,
    contactName: "",
    contactEmail: "",
    status: "CONFIRMED",
    notes: "",
  });

  const load = useCallback(async (eid: string) => {
    if (!eid) return;
    const res = await fetch(`/api/sponsors?eventId=${eid}`);
    if (res.ok) {
      const data = await res.json();
      setSponsors(data.sponsors ?? []);
      setConfirmedIncome(data.confirmedIncome ?? 0);
      setPendingIncome(data.pendingIncome ?? 0);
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
      const res = await fetch("/api/sponsors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, eventId, amount: Number(form.amount) }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not add sponsor", description: data.error, variant: "error" });
      } else {
        toast({ title: "Sponsor recorded", variant: "success" });
        setOpen(false);
        await load(eventId);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/sponsors?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Sponsor removed", variant: "info" });
      await load(eventId);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Financial Management"
        title="Sponsors"
        description="Track confirmed and pending sponsorship contributions powering the event budget."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            Add sponsor
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label="Confirmed sponsorship" value={formatCurrency(confirmedIncome)} tone="sage" />
        <StatTile label="Pending commitments" value={formatCurrency(pendingIncome)} tone="amber" />
        <StatTile label="Total partners" value={sponsors.length} />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-border bg-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">Sponsor</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sponsors.map((sp) => (
                <tr key={sp.id} className="hover:bg-canvas/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{sp.name}</p>
                    {sp.notes && <p className="text-[11px] text-ink-muted">{sp.notes}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={sp.tier === "PLATINUM" ? "accent" : "neutral"}>{sp.tier}</Badge>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-ink">
                    {formatCurrency(sp.amount)}
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">
                    {sp.contactName ?? "—"}
                    {sp.contactEmail ? <span className="block text-[11px] text-ink-muted">{sp.contactEmail}</span> : null}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={sp.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(sp.id)}
                      className="rounded p-1.5 text-ink-muted hover:bg-crimson-soft hover:text-crimson"
                      aria-label="Remove sponsor"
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

      <Modal open={open} onClose={() => setOpen(false)} title="Add Sponsor">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Organization name</Label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label>Tier</Label>
              <Select value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })}>
                {SPONSOR_TIERS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Amount (USD)</Label>
              <Input
                type="number"
                required
                min={1}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="CONFIRMED">Confirmed</option>
                <option value="PENDING">Pending</option>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Contact name</Label>
              <Input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
            </div>
            <div>
              <Label>Contact email</Label>
              <Input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save sponsor</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
