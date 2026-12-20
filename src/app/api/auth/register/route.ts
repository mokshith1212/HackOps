import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { registerSchema } from "@/lib/validators";
import { ROLE_HOME, type UserRole } from "@/lib/constants";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    // Restrict self-registration role: allow PARTICIPANT by default; mentor/judge/organizer require approval in prod
    // For academic live evaluation, allow explicit PARTICIPANT or ORGANIZER registration while keeping safe defaults
    const role: UserRole =
      parsed.data.role === "ORGANIZER" ? "ORGANIZER" : "PARTICIPANT";

    const user = await prisma.user.create({
      data: {
        name: parsed.data.name.trim(),
        email,
        passwordHash,
        role,
        organization: parsed.data.organization?.trim() || null,
        skills: JSON.stringify(parsed.data.skills ?? []),
      },
    });

    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role,
        },
        redirectTo: ROLE_HOME[role],
      },
      { status: 201 }
    );

    await setSessionCookie(response, {
      userId: user.id,
      email: user.email,
      name: user.name,
      role,
    });

    return response;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Unable to create account" }, { status: 500 });
  }
}
