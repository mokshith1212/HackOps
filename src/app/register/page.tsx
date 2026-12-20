"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { HackOpsLogo } from "@/components/layout/logo";
import { Button, Card, Input, Label, Select } from "@/components/ui/primitives";
import { SKILL_CATEGORIES } from "@/lib/constants";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organization, setOrganization] = useState("");
  const [role, setRole] = useState<"PARTICIPANT" | "ORGANIZER">("PARTICIPANT");
  const [skills, setSkills] = useState<string[]>(["Frontend", "Backend"]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function toggleSkill(skill: string) {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, organization, role, skills }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Registration failed");
        setLoading(false);
        return;
      }
      toast({
        title: "Account created",
        description: `Signed in as ${data.user.name}.`,
        variant: "success",
      });
      router.push(data.redirectTo);
      router.refresh();
    } catch {
      setError("Network error while creating account.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <div className="flex h-14 items-center justify-between border-b border-border px-4 sm:px-6">
        <HackOpsLogo href="/" compact />
        <Link href="/login" className="text-xs font-medium text-ink-secondary hover:text-ink">
          Already have an account? Sign in
        </Link>
      </div>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-lg p-6 sm:p-8">
          <h1 className="font-display text-[26px] font-medium tracking-[-0.025em] text-ink">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Register as a participant to join hackathons, or as an organizer to host one.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="name">Full name</Label>
                <Input
                  id="name"
                  required
                  placeholder="Aarav Mehta"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="role">Account role</Label>
                <Select
                  id="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as "PARTICIPANT" | "ORGANIZER")}
                >
                  <option value="PARTICIPANT">Participant</option>
                  <option value="ORGANIZER">Organizer</option>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                required
                placeholder="aarav@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="org">College / Organization</Label>
                <Input
                  id="org"
                  placeholder="RV College of Engineering"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                />
              </div>
            </div>

            {role === "PARTICIPANT" && (
              <div>
                <Label>Skills (used for teammate discovery)</Label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {SKILL_CATEGORIES.slice(0, 8).map((skill) => {
                    const active = skills.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleSkill(skill)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-ink bg-ink text-canvas"
                            : "border-border-strong bg-surface text-ink-secondary hover:bg-subtle"
                        )}
                      >
                        {skill}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {error && (
              <p className="rounded-md border border-crimson-line bg-crimson-soft px-3 py-2 text-xs text-crimson">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" loading={loading} className="w-full">
              Create account
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </Card>
      </main>
    </div>
  );
}
