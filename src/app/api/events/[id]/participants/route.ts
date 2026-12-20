import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { safeJsonArray } from "@/lib/utils";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  const { id: eventId } = await context.params;
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event || event.organizerId !== session.userId) {
    return NextResponse.json({ error: "Event not found or unauthorized" }, { status: 404 });
  }

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").toLowerCase().trim();
  const checkedInFilter = url.searchParams.get("checkedIn");

  const registrations = await prisma.registration.findMany({
    where: { eventId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          organization: true,
          skills: true,
          teamMemberships: {
            where: { team: { eventId } },
            include: { team: { select: { id: true, name: true, tableNumber: true } } },
          },
        },
      },
      checkIns: {
        select: { id: true, type: true, scannedAt: true },
      },
    },
    orderBy: { registeredAt: "desc" },
  });

  const rows = registrations
    .map((r) => {
      const team = r.user.teamMemberships[0]?.team ?? null;
      const checkInTypes = r.checkIns.map((c) => c.type);
      return {
        registrationId: r.id,
        userId: r.user.id,
        name: r.user.name,
        email: r.user.email,
        organization: r.user.organization,
        skills: safeJsonArray(r.user.skills),
        status: r.status,
        passCode: r.passCode,
        dietaryNotes: r.dietaryNotes,
        tshirtSize: r.tshirtSize,
        registeredAt: r.registeredAt,
        team,
        checkedIn: checkInTypes.includes("CHECK_IN"),
        entitlements: checkInTypes,
      };
    })
    .filter((row) => {
      if (q) {
        const hay = `${row.name} ${row.email} ${row.organization ?? ""} ${row.passCode} ${row.team?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (checkedInFilter === "yes" && !row.checkedIn) return false;
      if (checkedInFilter === "no" && row.checkedIn) return false;
      return true;
    });

  return NextResponse.json(rows);
}
