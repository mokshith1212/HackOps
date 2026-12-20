import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { budgetItemSchema } from "@/lib/validators";
import { BUDGET_CATEGORIES } from "@/lib/constants";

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

  const [sponsors, items] = await Promise.all([
    prisma.sponsor.findMany({ where: { eventId } }),
    prisma.budgetItem.findMany({
      where: { eventId },
      include: { recordedBy: { select: { name: true } } },
      orderBy: { incurredAt: "desc" },
    }),
  ]);

  const totalIncome = sponsors
    .filter((s) => s.status === "CONFIRMED")
    .reduce((sum, s) => sum + s.amount, 0);
  const pendingIncome = sponsors
    .filter((s) => s.status === "PENDING")
    .reduce((sum, s) => sum + s.amount, 0);
  const totalExpenses = items
    .filter((i) => i.type === "EXPENSE")
    .reduce((sum, i) => sum + i.amount, 0);
  const remainingBudget = totalIncome - totalExpenses;
  const utilizationPct = totalIncome > 0 ? Math.round((totalExpenses / totalIncome) * 1000) / 10 : 0;
  const isOverrun = remainingBudget < 0;

  const byCategory = BUDGET_CATEGORIES.map((cat) => {
    const amount = items
      .filter((i) => i.type === "EXPENSE" && i.category === cat.value)
      .reduce((sum, i) => sum + i.amount, 0);
    return {
      category: cat.value,
      label: cat.label,
      color: cat.color,
      amount,
      sharePct: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 1000) / 10 : 0,
    };
  });

  return NextResponse.json({
    items,
    summary: {
      totalIncome,
      pendingIncome,
      totalExpenses,
      remainingBudget,
      utilizationPct,
      isOverrun,
      byCategory,
    },
  });
}

export async function POST(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = budgetItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid expense entry" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const event = await prisma.event.findUnique({ where: { id: d.eventId } });
    if (!event || event.organizerId !== session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const created = await prisma.budgetItem.create({
      data: {
        eventId: d.eventId,
        title: d.title.trim(),
        category: d.category,
        amount: d.amount,
        type: d.type,
        vendor: d.vendor?.trim() || null,
        notes: d.notes?.trim() || null,
        recordedById: session.userId,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("Create budget item error:", err);
    return NextResponse.json({ error: "Failed to record budget item" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const { session, error } = await requireApiSession(["ORGANIZER"]);
  if (error) return error;

  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  const existing = await prisma.budgetItem.findUnique({ where: { id }, include: { event: true } });
  if (!existing || existing.event.organizerId !== session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  await prisma.budgetItem.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
