import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "./prisma";

export const AUTH_COOKIE_NAME = "velorail_token";

export interface JwtPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
}

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "velorail-metis-iitgn-super-secret-jwt-key-2026";
  return new TextEncoder().encode(secret);
}

export async function signToken(payload: JwtPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifyToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.userId === "string" &&
      typeof payload.email === "string" &&
      typeof payload.name === "string" &&
      (payload.role === "PASSENGER" || payload.role === "ADMIN")
    ) {
      return {
        userId: payload.userId,
        email: payload.email,
        name: payload.name,
        role: payload.role,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<JwtPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export function setAuthCookie(res: NextResponse, token: string): void {
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export function clearAuthCookie(res: NextResponse): void {
  res.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function requireAuth(): Promise<
  { user: JwtPayload; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }
  return { user };
}

export async function requireAdmin(): Promise<
  { user: JwtPayload; error?: never } | { user?: never; error: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.error) return auth;
  if (auth.user.role !== "ADMIN") {
    return {
      error: NextResponse.json(
        { error: "Forbidden: Admin privileges required" },
        { status: 403 }
      ),
    };
  }
  return { user: auth.user };
}

/**
 * Resolves the authoritative PostgreSQL User ID from a JWT payload.
 * Handles stale Demo-Mode JWTs (e.g. user_onkar_1) seamlessly after DB seeding
 * by falling back to email lookup.
 */
export async function resolvePostgresUserId(
  jwtUser: JwtPayload
): Promise<string | null> {
  const byId = await prisma.user.findUnique({
    where: { id: jwtUser.userId },
    select: { id: true },
  });
  if (byId) return byId.id;

  const byEmail = await prisma.user.findUnique({
    where: { email: jwtUser.email },
    select: { id: true },
  });
  return byEmail?.id ?? null;
}
