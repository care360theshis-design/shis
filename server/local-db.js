import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// Tests point this at a throwaway folder so they never touch the local sample data.
const dataDir = process.env.SHIS_LOCAL_DB_DIR || fileURLToPath(new URL("../data/shis", import.meta.url));

export async function startLocalDb() {
  mkdirSync(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
  await db.waitReady;
  const existing = await db.query("select to_regclass('public.students') as name");
  if (!existing.rows[0]?.name) {
    await db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
    await db.exec(readFileSync(new URL("./seed.sql", import.meta.url), "utf8"));
  }
  await db.exec(readFileSync(new URL("./wider.sql", import.meta.url), "utf8"));
  console.log("[shis-db] local Postgres ready");
  return db;
}
