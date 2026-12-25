import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const rawSessionSecret = (process.env.SESSION_SECRET || "").trim();
const effectiveSessionSecret =
  rawSessionSecret.length >= 16
    ? rawSessionSecret
    : crypto.randomBytes(32).toString("hex");

export const config = {
  port: Number(process.env.PORT || 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  databaseUrl: (process.env.DATABASE_URL || "").trim(),
  isDbEnabled: Boolean((process.env.DATABASE_URL || "").trim()),
  sessionSecret: effectiveSessionSecret,
  usingEphemeralSecret: rawSessionSecret.length < 16,
  dailyRequestLimit: Math.max(1, Number(process.env.DAILY_REQUEST_LIMIT || 60)),
  aiApiKey: (process.env.AI_API_KEY || "").trim(),
  aiBaseUrl: (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
  aiModel: (process.env.AI_MODEL || "gpt-4o-mini").trim(),
  aiVisionModel: (process.env.AI_VISION_MODEL || process.env.AI_MODEL || "gpt-4o-mini").trim(),
  teacherPassword: (process.env.TEACHER_PASSWORD || "").trim(),
  rateLimitPerMinute: Math.max(5, Number(process.env.RATE_LIMIT_PER_MIN || 30)),
  isProduction: process.env.NODE_ENV === "production",
};

export function getMissingEnv(): string[] {
  const missing: string[] = [];
  if (!config.aiApiKey) missing.push("AI_API_KEY");
  return missing;
}
