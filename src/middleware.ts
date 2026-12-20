import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = "hackops_session";

const ROLE_PREFIXES: Array<{ prefix: string; role: string }> = [
  { prefix: "/organizer", role: "ORGANIZER" },
  { prefix: "/participant", role: "PARTICIPANT" },
  { prefix: "/mentor", role: "MENTOR" },
  { prefix: "/judge", role: "JUDGE" },
];

const ROLE_HOME: Record<string, string> = {
  ORGANIZER: "/organizer",
  PARTICIPANT: "/participant",
  MENTOR: "/mentor",
  JUDGE: "/judge",
};

function getSecretKey(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ?? "hackops-local-dev-secret-key-8c3d7f2a9b1e4c6d5a0f8e2b7c4d1a9f";
  return new TextEncoder().encode(secret);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const matched = ROLE_PREFIXES.find(
    (item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`)
  );
  if (!matched) return NextResponse.next();

  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const role = String(payload.role ?? "");
    if (role !== matched.role) {
      const target = ROLE_HOME[role] ?? "/login";
      return NextResponse.redirect(new URL(target, req.url));
    }
    return NextResponse.next();
  } catch {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }
}

export const config = {
  matcher: ["/organizer/:path*", "/participant/:path*", "/mentor/:path*", "/judge/:path*"],
};
