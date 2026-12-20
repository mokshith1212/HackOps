import { redirect } from "next/navigation";
import { getSession, type SessionPayload } from "./auth";
import { prisma } from "./prisma";
import { ROLE_HOME, type UserRole } from "./constants";

export async function requirePageSession(role: UserRole): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== role) redirect(ROLE_HOME[session.role]);
  return session;
}

export async function getPrimaryEventForOrganizer(organizerId: string) {
  const events = await prisma.event.findMany({
    where: { organizerId },
    include: { tracks: { orderBy: { createdAt: "asc" } } },
    orderBy: [{ status: "asc" }, { startsAt: "asc" }],
  });
  return {
    events,
    activeEvent: events.find((e) => e.status === "LIVE") ?? events[0] ?? null,
  };
}

export async function getPrimaryActiveEvent() {
  const events = await prisma.event.findMany({
    include: { tracks: { orderBy: { createdAt: "asc" } } },
    orderBy: [{ status: "asc" }, { startsAt: "asc" }],
  });
  return {
    events,
    activeEvent: events.find((e) => e.status === "LIVE") ?? events[0] ?? null,
  };
}
