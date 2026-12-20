import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import type { UserRole } from "./constants";

const COOKIE_NAME = "hackops_session";

function getSecretKey(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ?? "hackops-local-dev-secret-key-8c3d7f2a9b1e4c6d5a0f8e2b7c4d1a9f";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    sub: payload.userId,
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || !payload.email || !payload.role) return null;
    return {
      userId: String(payload.sub),
      email: String(payload.email),
      name: String(payload.name ?? ""),
      role: String(payload.role) as UserRole,
    };
  } catch {
    return null;
  }
}

function isSecureCookie(): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  return Boolean(process.env.VERCEL);
}

export async function setSessionCookie(response: NextResponse, payload: SessionPayload) {
  const token = await signSessionToken(payload);
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const verified = await verifySessionToken(token);
  if (!verified) return null;

  // Re-validate user exists and role matches database source of truth
  const dbUser = await prisma.user.findUnique({
    where: { id: verified.userId },
    select: { id: true, email: true, name: true, role: true },
  });
  if (!dbUser) return null;

  return {
    userId: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role as UserRole,
  };
}

export async function requireApiSession(allowedRoles?: UserRole[]) {
  const session = await getSession();
  if (!session) {
    return {
      session: null,
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return {
      session: null,
      error: NextResponse.json({ error: "Insufficient permissions for this action" }, { status: 403 }),
    };
  }
  return { session, error: null };
}

export function getSessionCookieName() {
  return COOKIE_NAME;
}
