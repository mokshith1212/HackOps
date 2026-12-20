import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { generateRegistrationPass } from "@/lib/crypto";
import { z } from "zod";

const registerBodySchema = z.object({
  dietaryNotes: z.string().max(120).optional(),
  tshirtSize: z.enum(["XS", "S", "M", "L", "XL", "XXL"]).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireApiSession(["PARTICIPANT"]);
  if (error) return error;

  const { id: eventId } = await context.params;
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = registerBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid registration preferences" }, { status: 400 });
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { _count: { select: { registrations: true } } },
    });

    if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

    if (event.status === "COMPLETED" || event.status === "DRAFT") {
      return NextResponse.json({ error: "Event is not open for registration" }, { status: 400 });
    }

    if (new Date() > event.registrationDeadline && event.status !== "LIVE") {
      return NextResponse.json({ error: "Registration deadline has passed" }, { status: 400 });
    }

    const existing = await prisma.registration.findUnique({
      where: { userId_eventId: { userId: session.userId, eventId } },
    });
    if (existing) {
      return NextResponse.json({ error: "You are already registered for this event" }, { status: 409 });
    }

    const pass = generateRegistrationPass();
    const status = event._count.registrations >= event.maxParticipants ? "WAITLISTED" : "CONFIRMED";

    // Never return rawToken, qrTokenHash, or qrTokenEncrypted to client
    const registration = await prisma.registration.create({
      data: {
        userId: session.userId,
        eventId,
        status,
        dietaryNotes: parsed.data.dietaryNotes?.trim() || "Standard",
        tshirtSize: parsed.data.tshirtSize ?? "M",
        qrTokenHash: pass.qrTokenHash,
        qrTokenEncrypted: pass.qrTokenEncrypted,
        passCode: pass.passCode,
      },
      select: {
        id: true,
        eventId: true,
        status: true,
        passCode: true,
        dietaryNotes: true,
        tshirtSize: true,
        registeredAt: true,
      },
    });

    return NextResponse.json(registration, { status: 201 });
  } catch (err) {
    console.error("Event registration error:", err);
    return NextResponse.json({ error: "Failed to register for event" }, { status: 500 });
  }
}
