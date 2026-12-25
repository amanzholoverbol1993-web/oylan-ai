import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { config } from "../config.js";

export const SESSION_COOKIE = "oylan_sid";
export const TEACHER_COOKIE = "oylan_teacher_sid";

export type UserRole = "student" | "teacher" | "admin";

export interface SessionPayload {
  uid: string;
  role: UserRole;
  name?: string;
  grade?: number;
  consentSource?: "parent" | "school";
  exp: number;
}

function sign(value: string): string {
  return crypto
    .createHmac("sha256", config.sessionSecret)
    .update(value)
    .digest("base64url");
}

export function createSessionCookieValue(
  data: {
    uid: string;
    role?: UserRole;
    name?: string;
    grade?: number;
    consentSource?: "parent" | "school";
  },
  ttlMs = 1000 * 60 * 60 * 24 * 14
): string {
  const payload = Buffer.from(
    JSON.stringify({
      ...data,
      role: data.role || "student",
      exp: Date.now() + ttlMs,
    })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function verifySessionCookieValue(token?: string): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionPayload;
    if (!data.uid || !data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export interface AuthedRequest extends Request {
  userId?: string;
  userRole?: UserRole;
  sessionData?: SessionPayload;
}

export function requireSession(req: AuthedRequest, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  const session = verifySessionCookieValue(cookies[SESSION_COOKIE]);
  if (!session) {
    res.status(401).json({
      code: "SESSION_EXPIRED",
      error: "Сессия уақыты аяқталды. Сабақты жалғастыру үшін қайта кіріңіз.",
    });
    return;
  }
  req.userId = session.uid;
  req.userRole = session.role || "student";
  req.sessionData = session;
  next();
}

export function requireTeacherRole(req: AuthedRequest, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  const session = verifySessionCookieValue(cookies[TEACHER_COOKIE]);
  if (!session || (session.role !== "teacher" && session.role !== "admin")) {
    res.status(403).json({
      code: "TEACHER_AUTH_REQUIRED",
      error: "Бұл бөлімге тек мұғалім немесе әкімші кіре алады.",
    });
    return;
  }
  req.userId = session.uid;
  req.userRole = session.role;
  req.sessionData = session;
  next();
}
