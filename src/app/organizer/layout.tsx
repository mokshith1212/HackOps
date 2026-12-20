import React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { requirePageSession } from "@/lib/server-helpers";

export default async function OrganizerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requirePageSession("ORGANIZER");
  return (
    <AppShell
      user={{ name: session.name, email: session.email, role: session.role }}
    >
      {children}
    </AppShell>
  );
}
