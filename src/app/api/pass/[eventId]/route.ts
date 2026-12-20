import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { decryptQrToken } from "@/lib/crypto";

export async function GET(
  _req: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  const { session, error } = await requireApiSession(["PARTICIPANT", "ORGANIZER"]);
  if (error) return error;

  const { eventId } = await context.params;
  const registration = await prisma.registration.findUnique({
    where: {
      userId_eventId: { userId: session.userId, eventId },
    },
    include: {
      event: {
        select: { id: true, title: true, venue: true, startsAt: true, endsAt: true, status: true },
      },
      user: {
        select: { name: true, email: true, organization: true },
      },
      checkIns: {
        select: { type: true, scannedAt: true },
      },
    },
  });

  if (!registration) {
    return NextResponse.json({ error: "No registration found for this event" }, { status: 404 });
  }

  // Decrypt token ONLY in server memory to render the QR image data URL.
  // Never return the raw token string or encrypted payload in the API response.
  const rawToken = decryptQrToken(registration.qrTokenEncrypted);
  const qrDataUrl = await QRCode.toDataURL(rawToken, {
    width: 320,
    margin: 2,
    color: {
      dark: "#24231F",
      light: "#FFFFFF",
    },
    errorCorrectionLevel: "M",
  });

  const membership = await prisma.teamMember.findFirst({
    where: { userId: session.userId, team: { eventId } },
    include: { team: { select: { name: true, tableNumber: true } } },
  });

  return NextResponse.json({
    registrationId: registration.id,
    passCode: registration.passCode,
    status: registration.status,
    dietaryNotes: registration.dietaryNotes,
    tshirtSize: registration.tshirtSize,
    registeredAt: registration.registeredAt,
    qrDataUrl,
    event: registration.event,
    participant: registration.user,
    team: membership?.team ?? null,
    entitlements: registration.checkIns,
  });
}
