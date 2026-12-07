import "./load-env.js";
import express from "express";
import { isDatabaseConfigured, query, setLocalDb } from "./db/pool.js";
import { studentsRouter } from "./routes/students.js";
import { visitsRouter } from "./routes/visits.js";
import { riskRouter } from "./routes/risk.js";
import { notifyRouter } from "./routes/notify.js";
import { widerRouter } from "./routes/wider.js";
import { staffRouter } from "./routes/staff.js";
import { careRouter } from "./routes/care.js";
import { familyRouter } from "./routes/family.js";
import { counselRouter } from "./routes/counsel.js";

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
        `alter table health_visits add column if not exists follow_done_at timestamptz`,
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
        `alter table health_visits add column if not exists emergency_at timestamptz`,
        `alter table health_visits add column if not exists emergency_closed_at timestamptz`,
        `alter table health_visits drop constraint if exists health_visits_parent_ack_check`,
        `alter table health_visits add constraint health_visits_parent_ack_check
          check (parent_ack in ('none', 'seen', 'contacted_school', 'call', 'coming', 'received', 'contacted', 'responded'))`,
        `alter table students add column if not exists abha_id text not null default ''`,
        `create table if not exists app_settings (
          key text primary key,
          value text not null default '',
          updated_at timestamptz not null default now()
        )`,
        `create table if not exists push_subscriptions (
          id uuid primary key default gen_random_uuid(),
          student_id uuid not null references students (id) on delete cascade,
          endpoint text not null unique,
          p256dh text not null,
          auth text not null,
          created_at timestamptz not null default now()
        )`,
        `create table if not exists vaccinations (
          id uuid primary key default gen_random_uuid(),
          student_id uuid not null references students (id) on delete cascade,
          vaccine text not null,
          dose integer not null default 1,
          given_on date not null,
          created_at timestamptz not null default now(),
          unique (student_id, vaccine, dose)
        )`,
        `create table if not exists growth_measures (
          id uuid primary key default gen_random_uuid(),
          student_id uuid not null references students (id) on delete cascade,
          measured_on date not null default current_date,
          height_cm numeric(5,1),
          weight_kg numeric(5,1),
          created_at timestamptz not null default now(),
          unique (student_id, measured_on)
        )`,
        `create table if not exists health_checkups (
          id uuid primary key default gen_random_uuid(),
          student_id uuid not null references students (id) on delete cascade,
          kind text not null,
          checked_on date not null,
          summary text not null default '',
          file_name text not null default '',
          file_type text not null default '',
          file_data text not null default '',
          added_by text not null default 'staff' check (added_by in ('staff', 'parent')),
          added_name text not null default '',
          created_at timestamptz not null default now()
        )`,
        `create index if not exists health_checkups_student_idx on health_checkups (student_id, checked_on desc)`,
        `create table if not exists deworming_doses (
          id uuid primary key default gen_random_uuid(),
          student_id uuid not null references students (id) on delete cascade,
          given_on date not null,
          medicine text not null default 'Albendazole 400 mg',
          created_at timestamptz not null default now(),
          unique (student_id, given_on)
        )`,
        `create table if not exists health_camps (
          id uuid primary key default gen_random_uuid(),
          title text not null,
          kind text not null default 'other' check (kind in ('eye', 'dental', 'vaccination', 'checkup', 'counsellor', 'other')),
          camp_on date not null,
          details text not null default '',
          classes text not null default '',
          needs_consent boolean not null default true,
          created_by text not null default '',
          cancelled_at timestamptz,
          created_at timestamptz not null default now()
        )`,
        `create table if not exists camp_consents (
          id uuid primary key default gen_random_uuid(),
          camp_id uuid not null references health_camps (id) on delete cascade,
          student_id uuid not null references students (id) on delete cascade,
          answer text not null check (answer in ('yes', 'no')),
          note text not null default '',
          answered_at timestamptz not null default now(),
          unique (camp_id, student_id)
        )`,
        `create table if not exists parent_messages (
          id uuid primary key default gen_random_uuid(),
          student_id uuid not null references students (id) on delete cascade,
          kind text not null check (kind in ('fever', 'allergy', 'injury', 'treatment', 'other', 'update')),
          details text not null default '',
          temperature numeric(4,1),
          allergy text not null default '',
          diagnosis text not null default '',
          medicine text not null default '',
          status text not null default 'open' check (status in ('open', 'seen', 'added')),
          reply text not null default '',
          seen_by text not null default '',
          seen_at timestamptz,
          created_at timestamptz not null default now()
        )`,
        `create index if not exists parent_messages_student_idx on parent_messages (student_id, created_at desc)`,
        `alter table health_camps enable row level security`,
        `alter table camp_consents enable row level security`,
        `alter table parent_messages enable row level security`,
        `alter table health_checkups enable row level security`,
        `alter table deworming_doses enable row level security`,
        `alter table app_settings enable row level security`,
        `alter table push_subscriptions enable row level security`,
        `alter table vaccinations enable row level security`,
        `alter table growth_measures enable row level security`,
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
app.use("/care", requireDatabase, careRouter);
app.use("/family", requireDatabase, familyRouter);
app.use("/counsel", requireDatabase, counselRouter);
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
