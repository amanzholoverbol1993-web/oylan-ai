import pg from "pg";
import { config } from "../config.js";

const { Pool } = pg;

let pool: pg.Pool | null = null;

export function getDbPool(): pg.Pool {
  if (!config.databaseUrl) {
    throw new Error("DATABASE_URL бапталмаған (базасыз режим белсенді).");
  }
  if (!pool) {
    pool = new Pool({
      connectionString: config.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return pool;
}

export async function checkDbHealth(): Promise<{
  ok: boolean;
  optional: boolean;
  mode: "postgres" | "ephemeral";
  error?: string;
}> {
  if (!config.isDbEnabled) {
    return {
      ok: true,
      optional: true,
      mode: "ephemeral",
    };
  }
  try {
    const res = await getDbPool().query("select 1 as ok");
    return { ok: res.rows?.[0]?.ok === 1, optional: true, mode: "postgres" };
  } catch (err) {
    return {
      ok: false,
      optional: true,
      mode: "postgres",
      error: err instanceof Error ? err.message : "PostgreSQL байланыс қатесі",
    };
  }
}
