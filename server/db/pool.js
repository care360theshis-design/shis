import pg from "pg";
import { supabaseUrl } from "../supabase-url.js";

function databaseUrl() {
  const raw = supabaseUrl || process.env.DATABASE_URL?.trim() || "";
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    const supabase = parsed.hostname.includes("supabase");
    if (supabase && (parsed.port === "5432" || parsed.port === "")) parsed.port = "6543";
    return parsed.toString();
  } catch {
    return raw;
  }
}

export function isDatabaseConfigured() {
  return databaseUrl().length > 0;
}

let pool;
let localDb = null;

export function setLocalDb(db) {
  localDb = db;
}

export function getPool() {
  if (localDb || !isDatabaseConfigured()) return null;
  if (!pool) {
    const url = databaseUrl();
    const supabase = url.includes("supabase.co") || url.includes("supabase.com");
    pool = new pg.Pool({
      connectionString: url,
      max: Number(process.env.PG_POOL_MAX) || 2,
      idleTimeoutMillis: 1000,
      connectionTimeoutMillis: 8000,
      ssl: supabase ? { rejectUnauthorized: false } : undefined,
    });
    pool.on("error", (error) => {
      console.error("[shis-db] pool error", error.message);
    });
  }
  return pool;
}

export async function query(text, params = []) {
  if (localDb) return localDb.query(text, params);
  const active = getPool();
  if (!active) {
    const error = new Error("DATABASE_URL is not set");
    error.status = 503;
    throw error;
  }
  return active.query(text, params);
}
