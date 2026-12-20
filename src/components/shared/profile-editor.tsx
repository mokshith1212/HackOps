"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Button, Card, Input, Label, Textarea, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { SKILL_CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function ProfileEditor() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "",
    organization: "",
    title: "",
    bio: "",
    skills: [] as string[],
    githubUrl: "",
    linkedinUrl: "",
    phone: "",
  });

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setForm({
          name: d.name ?? "",
          email: d.email ?? "",
          role: d.role ?? "",
          organization: d.organization ?? "",
          title: d.title ?? "",
          bio: d.bio ?? "",
          skills: Array.isArray(d.skills) ? d.skills : [],
          githubUrl: d.githubUrl ?? "",
          linkedinUrl: d.linkedinUrl ?? "",
          phone: d.phone ?? "",
        });
      })
      .finally(() => setLoading(false));
  }, []);

  function toggleSkill(skill: string) {
    setForm((prev) => ({
      ...prev,
      skills: prev.skills.includes(skill)
        ? prev.skills.filter((s) => s !== skill)
        : [...prev.skills, skill],
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not save profile", description: data.error, variant: "error" });
      } else {
        toast({ title: "Profile updated", description: "Changes saved to your account.", variant: "success" });
      }
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Card className="space-y-4 p-6">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-24 w-full" />
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl p-6">
      <form onSubmit={handleSave} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="p-name">Full name</Label>
            <Input
              id="p-name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="p-email">Email address</Label>
            <Input id="p-email" value={form.email} disabled />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="p-org">Organization / College</Label>
            <Input
              id="p-org"
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="p-title">Role title</Label>
            <Input
              id="p-title"
              placeholder="e.g. Full-stack Student, Staff Engineer"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="p-bio">Short bio</Label>
          <Textarea
            id="p-bio"
            rows={3}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
        </div>

        <div>
          <Label>Skills & focus areas</Label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {SKILL_CATEGORIES.map((skill) => {
              const active = form.skills.includes(skill);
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="p-gh">GitHub URL</Label>
            <Input
              id="p-gh"
              type="url"
              placeholder="https://github.com/username"
              value={form.githubUrl}
              onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="p-phone">Phone (optional)</Label>
            <Input
              id="p-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-border pt-4">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" />
            Save profile
          </Button>
        </div>
      </form>
    </Card>
  );
}
