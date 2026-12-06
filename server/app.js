import "./load-env.js";
import express from "express";
import { isDatabaseConfigured, query, setLocalDb } from "./db/pool.js";
import { studentsRouter } from "./routes/students.js";
import { visitsRouter } from "./routes/visits.js";
import { riskRouter } from "./routes/risk.js";
import { notifyRouter } from "./routes/notify.js";
import { widerRouter } from "./routes/wider.js";
import { staffRouter } from "./routes/staff.js";

const databaseUrl = process.env.DATABASE_URL || "";
if (databaseUrl.includes("127.0.0.1") || databaseUrl.includes("localhost")) {
  const { startLocalDb } = await import("./local-db.js");
  setLocalDb(await startLocalDb());
}

const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "700kb" }));

app.get("/health", async (_req, res) => {
  if (!isDatabaseConfigured()) {
    res.json({
      ok: true,
      database: "missing",
      hint: "Add DATABASE_URL. Use the URI from Supabase → Project Settings → Database, with the real password, not the word [password].",
    });
    return;
  }
  try {
    const { query } = await import("./db/pool.js");
    await query("select 1 as ok");
    res.json({
      ok: true,
      database: "connected",
      mode: databaseUrl.includes("127.0.0.1") || databaseUrl.includes("localhost") ? "local" : "supabase",
    });
  } catch (error) {
    const message = String(error.message || "");
    const unreachable = message.includes("ENOTFOUND") || message.includes("ECONNREFUSED") || message.includes("timeout");
    res.status(503).json({
      ok: false,
      database: unreachable ? "unreachable" : "rejected",
      hint: unreachable
        ? "The database host did not resolve."
        : "Postgres refused the login. Check the database password.",
    });
  }
});

let schemaReady = null;
function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const statements = [
        `alter table students add column if not exists allergy text not null default ''`,
        `alter table students add column if not exists medicine_permission text not null default 'unset'`,
        `alter table health_visits add column if not exists approved_at timestamptz`,
        `alter table health_visits add column if not exists approved_by text not null default ''`,
        `alter table health_visits add column if not exists follow_up boolean not null default false`,
        `alter table health_visits add column if not exists parent_reply text not null default ''`,
        `create table if not exists student_absences (
          id uuid primary key default gen_random_uuid(),
          student_id uuid not null references students (id) on delete cascade,
          absent_on date not null default current_date,
          note text not null default '',
          created_at timestamptz not null default now(),
          unique (student_id, absent_on)
        )`,
        `create table if not exists wellbeing_reports (
          id uuid primary key default gen_random_uuid(),
          student_id uuid not null references students (id) on delete cascade,
          feeling text not null,
          status text not null default 'pending',
          created_at timestamptz not null default now()
        )`,
        `update health_visits set approved_at = coalesce(updated_at, visited_at) where alert_status = 'sent' and approved_at is null`,
      ];
      for (const statement of statements) await query(statement);
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

function requireDatabase(_req, res, next) {
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      error: "Database not configured",
      hint: "Add DATABASE_URL to .env. The Supabase project is TheSHIS. Run server/schema.sql first.",
    });
    return;
  }
  ensureSchema().then(() => next()).catch(next);
}

app.use("/staff", staffRouter);
app.use("/students", requireDatabase, studentsRouter);
app.use("/visits", requireDatabase, visitsRouter);
app.use("/risk", requireDatabase, riskRouter);
app.use("/notify", requireDatabase, notifyRouter);
app.use("/", requireDatabase, widerRouter);

app.use((error, _req, res, _next) => {
  const message = String(error.message || "");
  const down =
    error.status === 503 ||
    message.includes("ENOTFOUND") ||
    message.includes("ECONNREFUSED") ||
    message.includes("password authentication failed") ||
    message.includes("tenant/user");
  if (!down) console.error(error);
  res.status(down ? 503 : error.status || 500).json({
    error: down ? "Database unreachable" : "Request failed",
    hint: down ? "The database did not accept the connection." : undefined,
  });
});

export default app;
