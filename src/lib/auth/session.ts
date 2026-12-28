import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { AdminRole } from "@prisma/client";

export const SESSION_COOKIE_NAME = "smartqr_admin_session";

export interface AdminSessionPayload {
  userId: string;
  email: string;
  name: string;
  role: AdminRole;
  businessId: string | null;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET environment variable must be at least 16 characters");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signAdminToken(payload: AdminSessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifyAdminToken(token: string): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : "",
      role: payload.role as AdminRole,
      businessId: typeof payload.businessId === "string" ? payload.businessId : null,
    };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyAdminToken(token);
}

export class AuthorizationError extends Error {
  public readonly status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

/**
 * Enforces strict multi-tenant authorization.
 * SUPER_ADMIN may access any business; business-scoped users may only access their own businessId.
 */
export function assertBusinessAccess(
  session: AdminSessionPayload | null,
  targetBusinessId: string
): AdminSessionPayload {
  if (!session) {
    throw new AuthorizationError("Authentication required", 401);
  }
  if (session.role === "SUPER_ADMIN") {
    return session;
  }
  if (!session.businessId || session.businessId !== targetBusinessId) {
    throw new AuthorizationError("Forbidden: cross-tenant access denied", 403);
  }
  return session;
}

export function assertSuperAdmin(session: AdminSessionPayload | null): AdminSessionPayload {
  if (!session) {
    throw new AuthorizationError("Authentication required", 401);
  }
  if (session.role !== "SUPER_ADMIN") {
    throw new AuthorizationError("Forbidden: SUPER_ADMIN role required", 403);
  }
  return session;
}
