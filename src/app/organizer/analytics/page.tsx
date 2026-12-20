"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts";
import { Card, PageHeader, Skeleton, StatTile } from "@/components/ui/primitives";
import { formatCurrency, formatDurationMinutes } from "@/lib/utils";

interface AnalyticsData {
  eventTitle: string;
  metrics: {
    totalRegistrations: number;
    confirmedTeams: number;
    checkedInParticipants: number;
    noShowParticipants: number;
    submissionsCount: number;
    pendingMentorTickets: number;
    resolvedMentorTickets: number;
    avgWaitMinutes: number;
    completedEvaluations: number;
    totalAssignments: number;
    totalIncome: number;
    totalExpenses: number;
    remainingBudget: number;
    budgetUtilizationPct: number;
  };
  teamsByTrack: Array<{ name: string; color: string; teams: number; tickets: number }>;
  entitlementsBreakdown: Array<{ label: string; redeemed: number; total: number }>;
  expensesByCategory: Array<{ name: string; value: number; color: string }>;
}

export default function OrganizerAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/events")
      .then((r) => r.json())
      .then(async (events) => {
        if (Array.isArray(events) && events.length > 0) {
          const live = events.find((e: { status: string }) => e.status === "LIVE") ?? events[0];
          const res = await fetch(`/api/analytics/${live.id}`);
          if (res.ok) setData(await res.json());
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-64" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      </div>
    );
  }

  const m = data.metrics;
  const checkInRate =
    m.totalRegistrations > 0 ? Math.round((m.checkedInParticipants / m.totalRegistrations) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={data.eventTitle}
        title="Operations Analytics"
        description="Real-time metrics derived directly from PostgreSQL/SQLite tables across attendance, queues, judging, and finance."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Check-in rate" value={`${checkInRate}%`} sublabel={`${m.noShowParticipants} no-shows`} tone="sage" />
        <StatTile label="Avg. mentor wait" value={formatDurationMinutes(m.avgWaitMinutes)} sublabel={`${m.resolvedMentorTickets} resolved`} />
        <StatTile
          label="Judging progress"
          value={`${m.completedEvaluations}/${m.totalAssignments}`}
          tone="accent"
        />
        <StatTile
          label="Budget remaining"
          value={formatCurrency(m.remainingBudget)}
          tone={m.remainingBudget < 0 ? "crimson" : "sage"}
          sublabel={`${m.budgetUtilizationPct}% utilized`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-1 text-sm font-semibold text-ink">Check-Ins & Resource Redemption</h2>
          <p className="mb-4 text-xs text-ink-secondary">
            Unique verified scans across entrance, meals, and swag kits.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.entitlementsBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#77756E" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#77756E" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#D5CFC3",
                    borderRadius: "4px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="redeemed" name="Redeemed" fill="#78836A" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-1 text-sm font-semibold text-ink">Expenses by Category</h2>
          <p className="mb-4 text-xs text-ink-secondary">
            Distribution of {formatCurrency(m.totalExpenses)} total event expenditure.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.expensesByCategory} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#77756E" }} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" width={105} tick={{ fontSize: 11, fill: "#24231F" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#D5CFC3",
                    borderRadius: "4px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="value" name="Spend" radius={[0, 2, 2, 0]}>
                  {data.expensesByCategory.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h2 className="mb-1 text-sm font-semibold text-ink">Teams & Mentor Tickets by Track</h2>
          <p className="mb-4 text-xs text-ink-secondary">
            Workload distribution across competition tracks helps rebalance mentor coverage.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.teamsByTrack}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#77756E" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#77756E" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#D5CFC3",
                    borderRadius: "4px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="teams" name="Teams" fill="#24231F" radius={[2, 2, 0, 0]} />
                <Bar dataKey="tickets" name="Mentor Tickets" fill="#C66B43" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
