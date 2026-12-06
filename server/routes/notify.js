import { Router } from "express";
import { query } from "../db/pool.js";

export const notifyRouter = Router();

// Students who were already getting parent notices before this switch existed.
const STARTING_STUDENTS = ["216427", "216483", "216175"];

let ready;
export async function ensureNotifyTable() {
  if (!ready) {
    ready = (async () => {
      await query(
        `create table if not exists notify_rules (
           scope text not null check (scope in ('student', 'class')),
           key text not null,
           created_at timestamptz not null default now(),
           primary key (scope, key)
         )`,
      );
      await query("alter table notify_rules enable row level security");
      const existing = await query("select 1 from notify_rules limit 1");
      if (existing.rows.length === 0) {
        for (const id of STARTING_STUDENTS) {
          await query("insert into notify_rules (scope, key) values ('student', $1) on conflict do nothing", [id]);
        }
      }
    })().catch((error) => {
      ready = undefined;
      throw error;
    });
  }
  return ready;
}

/** True when the parent should be told straight away for this student or class. */
export async function parentNoticeOn(studentSchoolId, classKey) {
  await ensureNotifyTable();
  const found = await query(
    `select 1 from notify_rules
     where (scope = 'student' and key = $1) or (scope = 'class' and key = $2)
     limit 1`,
    [String(studentSchoolId), String(classKey)],
  );
  return found.rows.length > 0;
}

notifyRouter.get("/", async (_req, res, next) => {
  try {
    await ensureNotifyTable();
    const [rules, students] = await Promise.all([
      query("select scope, key from notify_rules order by scope, key"),
      query(
        `select student_school_id, name, "class" || section as class_key
         from students where status = 'active' order by "class", section, name`,
      ),
    ]);
    const classes = [...new Set(students.rows.map((row) => row.class_key))];
    res.json({
      rules: rules.rows,
      classes,
      students: students.rows.map((row) => ({
        id: row.student_school_id,
        name: row.name,
        classKey: row.class_key,
      })),
    });
  } catch (error) {
    next(error);
  }
});

notifyRouter.post("/", async (req, res, next) => {
  try {
    await ensureNotifyTable();
    const scope = req.body?.scope === "class" ? "class" : req.body?.scope === "student" ? "student" : "";
    const key = String(req.body?.key || "").trim();
    if (!scope || !key) {
      res.status(400).json({ error: "Choose a student or a class." });
      return;
    }
    if (req.body?.on) {
      await query("insert into notify_rules (scope, key) values ($1, $2) on conflict do nothing", [scope, key]);
    } else {
      await query("delete from notify_rules where scope = $1 and key = $2", [scope, key]);
    }
    await query(
      `insert into audit_logs (actor_role, action, entity, entity_id, detail)
       values ('medical', 'notify_rule', 'notify_rules', null, $1::jsonb)`,
      [JSON.stringify({ scope, key, on: Boolean(req.body?.on) })],
    );
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
