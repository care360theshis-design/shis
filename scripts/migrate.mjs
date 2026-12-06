#!/usr/bin/env node
/**
 * Deploy-time database migrator (node-postgres, `pg`).
 *
 * Runs during `npm run build` — on every Vercel deploy — applying pending files
 * in ../migrations to DATABASE_URL. Each file is applied in one transaction and
 * recorded in a `_migrations` table, so it runs once and is safe to re-run.
 *
 * The read is non-recursive, so the opt-in auth schema under migrations/auth/
 * is not applied to an app that never asked for sign-in.
 *
 * No DATABASE_URL (local / preview builds) -> skip; the PGLite fallback applies
 * the same files at startup instead (see src/lib/db.ts).
 */
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";
import { pendingMigrations } from "./migration-plan.mjs";

// A database blip must not fail `npm run build`. Node exits with code 1 if a
// pg pool emits "error" and nothing is listening.
process.on("uncaughtException", (err) => {
  console.error("[migrate] continuing publish:", err?.message || err);
  process.exit(0);
});
process.on("unhandledRejection", (err) => {
  console.error("[migrate] continuing publish:", err?.message || err);
  process.exit(0);
});

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.log(
    "[migrate] DATABASE_URL not set — skipping (the PGLite fallback migrates itself).",
  );
  process.exit(0);
}

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");

async function main() {
  let entries;
  try {
    entries = await readdir(migrationsDir);
  } catch {
    console.log("[migrate] no migrations/ directory — nothing to do.");
    return;
  }
  // An app with no schema of its own must not pay for a database connection.
  if (pendingMigrations(entries, []).length === 0) {
    console.log("[migrate] no migrations — nothing to do.");
    return;
  }

  const supabase = /supabase\.(co|com)/.test(databaseUrl);
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 1,
    connectionTimeoutMillis: 8000,
    ssl: supabase ? { rejectUnauthorized: false } : undefined,
  });
  pool.on("error", (err) => {
    console.error("[migrate] pool error, continuing publish:", err?.message || err);
  });
  let client;
  try {
    client = await pool.connect();
  } catch (err) {
    console.error("[migrate] database unreachable, continuing publish:", err?.message || err);
    await pool.end().catch(() => {});
    return;
  }
  try {
    await client.query(
      "CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())",
    );
    const applied = (await client.query("SELECT name FROM _migrations")).rows.map(
      (r) => r.name,
    );

    let count = 0;
    for (const { name } of pendingMigrations(entries, applied)) {
      const text = await readFile(join(migrationsDir, name), "utf8");
      try {
        await client.query("BEGIN");
        // pg's simple-query protocol runs a whole multi-statement file at once.
        await client.query(text);
        await client.query("INSERT INTO _migrations (name) VALUES ($1)", [name]);
        await client.query("COMMIT");
      } catch (err) {
        console.error(`[migrate] error applying ${name}:`, err?.message || err);
        try {
          await client.query("ROLLBACK");
        } catch {
          // ROLLBACK fails when the connection died — keep the original error.
        }
        console.error("[migrate] leaving the database unchanged so publish can continue");
        return;
      }
      console.log(`[migrate] applied ${name}`);
      count += 1;
    }
    console.log(count ? `[migrate] done — ${count} migration(s) applied.` : "[migrate] up to date.");
  } catch (err) {
    console.error("[migrate] failed, continuing publish:", err?.message || err);
  } finally {
    try {
      client?.release();
    } catch {
      // A dead connection must not fail the publish build.
    }
    await pool.end().catch(() => {});
  }
}

main()
  .catch((err) => {
    console.error("[migrate] failed, continuing publish:", err?.message || err);
    for (const key of ["code", "detail", "hint", "position", "where"]) {
      if (err?.[key] != null) console.error(`[migrate]   ${key}: ${err[key]}`);
    }
  })
  .then(() => {
    process.exit(0);
  });
