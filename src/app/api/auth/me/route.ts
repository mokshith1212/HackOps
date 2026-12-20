import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { profileUpdateSchema } from "@/lib/validators";
import { safeJsonArray } from "@/lib/utils";

export async function GET() {
  const { session, error } = await requireApiSession();
  if (error) return error;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      organization: true,
      title: true,
      bio: true,
      skills: true,
      githubUrl: true,
      linkedinUrl: true,
      phone: true,
      createdAt: true,
    },
  });

  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  return NextResponse.json({
    ...user,
    skills: safeJsonArray(user.skills),
  });
}

export async function PATCH(req: Request) {
  const { session, error } = await requireApiSession();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid profile data" },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: session.userId },
      data: {
        name: parsed.data.name.trim(),
        organization: parsed.data.organization?.trim() || null,
        title: parsed.data.title?.trim() || null,
        bio: parsed.data.bio?.trim() || null,
        skills: JSON.stringify(parsed.data.skills),
        githubUrl: parsed.data.githubUrl || null,
        linkedinUrl: parsed.data.linkedinUrl || null,
        phone: parsed.data.phone?.trim() || null,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        organization: true,
        title: true,
        bio: true,
        skills: true,
        githubUrl: true,
        linkedinUrl: true,
        phone: true,
      },
    });

    return NextResponse.json({
      ...updated,
      skills: safeJsonArray(updated.skills),
    });
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
