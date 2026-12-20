"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { HackOpsLogo } from "@/components/layout/logo";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

const DEMO_ACCOUNTS = [
  {
    key: "organizer",
    label: "Organizer",
    email: "organizer@hackops.dev",
    name: "Ananya Kulkarni",
    desc: "Events, QR check-ins, judging ties & finance ledger",
  },
  {
    key: "participant",
    label: "Participant",
    email: "participant@hackops.dev",
    name: "Rohan Verma",
    desc: "Team GridPulse, encrypted QR pass & submission",
  },
  {
    key: "mentor",
    label: "Mentor",
    email: "mentor@hackops.dev",
    name: "Priya Nair",
    desc: "Floor triage queue & atomic ticket resolution",
  },
  {
    key: "judge",
    label: "Judge",
    email: "judge@hackops.dev",
    name: "Dr. Vikram Rao",
    desc: "Assigned teams & weighted evaluation scorecards",
  },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const preselected = searchParams.get("role");
  const initialDemo = DEMO_ACCOUNTS.find((a) => a.key === preselected);

  const [email, setEmail] = useState(initialDemo?.email ?? "");
  const [password, setPassword] = useState(initialDemo ? "HackOps2026!" : "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submitLogin(loginEmail: string, loginPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed");
        setLoading(false);
        return;
      }
      toast({
        title: `Welcome back, ${data.user.name}`,
        description: `Opening ${data.user.role.toLowerCase()} workspace.`,
        variant: "success",
      });
      router.push(data.redirectTo);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="grid w-full max-w-4xl gap-10 lg:grid-cols-12 lg:items-start">
      <Card className="p-7 sm:p-8 lg:col-span-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">
          Workspace Access
        </p>
        <h1 className="mt-1 font-display text-[26px] font-medium tracking-[-0.025em] text-ink">
          Sign in to HackOps
        </h1>
        <p className="mt-1 text-[13px] text-ink-secondary">
          Enter your credentials or select a seeded evaluation role.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitLogin(email, password);
          }}
          className="mt-6 space-y-4"
        >
          <div>
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <p className="rounded-[4px] border border-crimson-line bg-crimson-soft px-3 py-2 text-xs text-crimson">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
            Sign in
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-ink-secondary">
          New to HackOps?{" "}
          <Link href="/register" className="font-medium text-accent hover:underline">
            Create an account
          </Link>
        </p>
      </Card>

      <div className="lg:col-span-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
          Demo Evaluation Accounts
        </p>
        <div className="mt-3 divide-y divide-border border-y border-border">
          {DEMO_ACCOUNTS.map((acct) => (
            <button
              key={acct.key}
              type="button"
              disabled={loading}
              onClick={() => {
                setEmail(acct.email);
                setPassword("HackOps2026!");
                submitLogin(acct.email, "HackOps2026!");
              }}
              className="group flex w-full items-start justify-between gap-4 py-4 text-left transition-colors hover:bg-subtle/50 px-2 disabled:opacity-50"
            >
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-display text-[16px] font-medium text-ink">
                    {acct.label}
                  </span>
                  <span className="text-[11px] text-ink-secondary">{acct.email}</span>
                </div>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {acct.name} — {acct.desc}
                </p>
              </div>
              <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-ink-secondary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs text-ink-secondary">
          Shared demo password:{" "}
          <code className="rounded-[3px] border border-border bg-surface px-1.5 py-0.5 font-mono text-ink">
            HackOps2026!
          </code>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <div className="flex h-14 items-center justify-between border-b border-border px-4 sm:px-6">
        <HackOpsLogo href="/" compact />
        <Link href="/events" className="text-xs font-medium text-ink-secondary hover:text-ink">
          Browse events
        </Link>
      </div>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Suspense fallback={<div className="text-sm text-ink-secondary">Loading…</div>}>
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
