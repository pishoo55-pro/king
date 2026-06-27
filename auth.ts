// ============================================================================
// Auth helpers — simple username/password with session token in cookie
// Uses the JSON store (no Prisma)
// ============================================================================

import { scryptSync, randomBytes, timingSafeEqual, createHmac } from "crypto";
import { cookies } from "next/headers";
import { findOne, updateById, insert } from "./store";

// Session lifetime (24 hours)
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24;

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "DEV_ONLY_INSECURE_SECRET_please_set_SESSION_SECRET_in_production_KSK_2026"
  );
}

// ---------------------------------------------------------------------------
// Password hashing — format: "saltHex:hashHex"
// ---------------------------------------------------------------------------
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHash] = stored.split(":");
  if (!salt || !expectedHash) return false;
  const hash = scryptSync(password, salt, 64).toString("hex");
  try {
    return timingSafeEqual(Buffer.from(hash), Buffer.from(expectedHash));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// User type
// ---------------------------------------------------------------------------
export interface User {
  id: number;
  username: string;
  passwordHash: string;
  displayName: string;
  role: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function findUserByUsername(username: string): Promise<User | null> {
  return findOne<User>("users", (u) => u.username === username);
}

export async function updateUserLogin(id: number): Promise<void> {
  await updateById<User>("users", id, { lastLoginAt: new Date().toISOString() });
}

// ---------------------------------------------------------------------------
// Session token — HMAC-signed base64url payload
// ---------------------------------------------------------------------------
interface SessionPayload {
  userId: number;
  username: string;
  displayName: string;
  role: string;
  exp: number;
}

function signPayload(payload: SessionPayload): string {
  const secret = getSessionSecret();
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  const secret = getSessionSecret();
  const expectedSig = createHmac("sha256", secret).update(body).digest("base64url");
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  } catch {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf-8")) as SessionPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

const SESSION_COOKIE_NAME = "ksk_session";

export async function setSessionCookie(payload: Omit<SessionPayload, "exp">): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const token = signPayload({ ...payload, exp });
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

// ---------------------------------------------------------------------------
// Auth requirement helpers
// ---------------------------------------------------------------------------
export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function requireAuth(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new AuthError("غير مصرح — الرجاء تسجيل الدخول", 401);
  }
  return session;
}

// ---------------------------------------------------------------------------
// Audit log — simple append-only collection
// ---------------------------------------------------------------------------
export interface AuditLogEntry {
  id: number;
  userId: number | null;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  ipAddress: string;
  createdAt: string;
}

export async function writeAuditLog(params: {
  userId?: number | null;
  action: string;
  entityType?: string;
  entityId?: string | number;
  details?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  try {
    const entry: Omit<AuditLogEntry, "id"> = {
      userId: params.userId ?? null,
      action: params.action,
      entityType: params.entityType || "",
      entityId: String(params.entityId || ""),
      details: params.details ? JSON.stringify(params.details) : "",
      ipAddress: params.ipAddress || "",
      createdAt: new Date().toISOString(),
    };
    await insert<AuditLogEntry & { id: number }>("audit_log", entry);
  } catch (e) {
    console.error("[audit] write failed:", e);
  }
}
