import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { sponsorSchema } from "@/lib/validators";

export async function GET(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId");
  if (!eventId) return NextResponse.json({ error: "eventId is required" }, { status: 400 });

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event || event.organizerId !== session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const sponsors = await prisma.sponsor.findMany({
    where: { eventId },
    orderBy: [{ amount: "desc" }, { createdAt: "desc" }],
  });

  const confirmedIncome = sponsors
    .filter((s) => s.status === "CONFIRMED")
    .reduce((sum, s) => sum + s.amount, 0);
  const pendingIncome = sponsors
    .filter((s) => s.status === "PENDING")
    .reduce((sum, s) => sum + s.amount, 0);

  return NextResponse.json({ sponsors, confirmedIncome, pendingIncome });
}

export async function POST(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = sponsorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid sponsor details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const event = await prisma.event.findUnique({ where: { id: d.eventId } });
    if (!event || event.organizerId !== session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const created = await prisma.sponsor.create({
      data: {
        eventId: d.eventId,
        name: d.name.trim(),
        tier: d.tier,
        amount: d.amount,
        contactName: d.contactName?.trim() || null,
        contactEmail: d.contactEmail?.trim() || null,
        website: d.website?.trim() || null,
        status: d.status,
        notes: d.notes?.trim() || null,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("Create sponsor error:", err);
    return NextResponse.json({ error: "Failed to add sponsor" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  const existing = await prisma.sponsor.findUnique({ where: { id }, include: { event: true } });
  if (!existing || existing.event.organizerId !== session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  await prisma.sponsor.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
