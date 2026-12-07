import { parentNoticeOn } from "./notify.js";
import { pushToParent } from "../push.js";
import { Router } from "express";
import { query } from "../db/pool.js";
import { refreshClass } from "./risk.js";

export async function bunkingHint(studentId) {
  const recent = await query(
    `select temperature, notes
     from health_visits
     where student_id = $1 and visited_at > now() - interval '14 days'`,
    [studentId],
  );
  let mild = 0;
  for (const visit of recent.rows) {
    if (visit.notes === "Must see a doctor") continue;
    const match = String(visit.temperature || "").match(/([\d.]+)\s*°C/);
    const celsius = match ? Number(match[1]) : null;
    if (celsius == null || (celsius >= 36 && celsius <= 37.5)) mild += 1;
  }
  if (mild < 3) return { review: false, text: "" };
  return {
    review: true,
    text: "Three or more visits in 14 days with a normal or missing temperature. This can mean bunking. Only a person may choose that note.",
  };
}

export const visitsRouter = Router();

const KINDS = new Set(["visit", "advisory", "emergency"]);

visitsRouter.get("/", async (req, res, next) => {
  try {
    const studentSchoolId = String(req.query.student || "").trim();
    const result = await query(
      `select hv.id, s.student_school_id, s.name, s."class" || s.section as class_key,
              hv.symptoms, hv.injuries, hv.temperature, hv.action, hv.notes, hv.visited_at,
              hv.alert_status, hv.alert_text, hv.notice_kind, hv.parent_ack, hv.parent_reply,
              hv.approved_at, hv.approved_by, hv.follow_up, hv.follow_done_at
       from health_visits hv
       join students s on s.id = hv.student_id
       where ($1 = '' or s.student_school_id = $1)
         and s.status = 'active'
       order by hv.visited_at desc
       limit 200`,
      [studentSchoolId],
    );
    res.json({ visits: result.rows });
  } catch (error) {
    next(error);
  }
});

/** A plain phone notification for an approved notice: no siren, no alarm. Emergencies use their own push. */
async function noticePush(studentId, name, visitId, note) {
  const text = String(note || "").trim();
  await pushToParent(studentId, {
    title: "Bal Bharati medical room",
    body: `${name}: ${text ? text.slice(0, 160) : "A new notice from the medical room. Open SHIS to see it."}`,
    tag: `shis-notice-${visitId}`,
    url: "/login?role=parent",
  }).catch(() => 0);
}

visitsRouter.post("/note", async (req, res, next) => {
  try {
    const studentSchoolId = String(req.body?.studentSchoolId || "").trim();
    const text = String(req.body?.text || "").trim().slice(0, 1000);
    const kind = req.body?.kind === "emergency" ? "emergency" : "advisory";
    if (!/^\d{6}$/.test(studentSchoolId) || !text) {
      res.status(400).json({ error: "Choose a student and write the note." });
      return;
    }
    const student = await query(
      `select id, name from students where student_school_id = $1 and status = 'active'`,
      [studentSchoolId],
    );
    if (!student.rows[0]) {
      res.status(404).json({ error: "No active student with that ID" });
      return;
    }
    const action = kind === "emergency" ? "Emergency note" : "Note to parent";
    const inserted = await query(
      `insert into health_visits (student_id, symptoms, injuries, action, notes, notice_kind, alert_status, alert_text)
       values ($1, '{}', '{}', $2, $3, $4, 'sent', $3)
       returning id`,
      [student.rows[0].id, action, text, kind],
    );
    await noticePush(student.rows[0].id, student.rows[0].name, inserted.rows[0].id, text);
    res.status(201).json({ id: inserted.rows[0].id, name: student.rows[0].name });
  } catch (error) {
    next(error);
  }
});

visitsRouter.post("/:id/dismiss", async (req, res, next) => {
  try {
    const note = String(req.body?.note || "").trim().slice(0, 1000);
    const updated = await query(
      `update health_visits hv
       set alert_status = 'dismissed',
           alert_text = $2,
           updated_at = now()
       from students s
       where hv.id = $1 and hv.student_id = s.id and hv.alert_status = 'draft'
       returning hv.id, s.name, s.student_school_id`,
      [req.params.id, note],
    );
    if (!updated.rows[0]) {
      res.status(404).json({ error: "That notice is no longer waiting." });
      return;
    }
    res.json({ id: updated.rows[0].id, studentSchoolId: updated.rows[0].student_school_id, name: updated.rows[0].name, noted: Boolean(note) });
  } catch (error) {
    next(error);
  }
});

visitsRouter.post("/:id/approve", async (req, res, next) => {
  try {
    const note = String(req.body?.note || "").trim().slice(0, 1000);
    const by = String(req.body?.approvedBy || "Medical room").trim().slice(0, 80) || "Medical room";
    const updated = await query(
      `update health_visits hv
       set alert_status = 'sent',
           alert_text = $2,
           approved_at = now(),
           approved_by = $3,
           updated_at = now()
       from students s
       where hv.id = $1 and hv.student_id = s.id and hv.alert_status = 'draft'
       returning hv.id, hv.student_id, s.student_school_id, s.name`,
      [req.params.id, note, by],
    );
    if (!updated.rows[0]) {
      res.status(404).json({ error: "That notice is no longer waiting." });
      return;
    }
    const row = updated.rows[0];
    await query(
      `insert into audit_logs (actor_role, action, entity, entity_id, detail)
       values ('medical', 'approve_notice', 'health_visits', $1, $2::jsonb)`,
      [row.id, JSON.stringify({ approvedBy: by, noted: Boolean(note) })],
    ).catch(() => undefined);
    await noticePush(row.student_id, row.name, row.id, note);
    res.json({ id: row.id, studentSchoolId: row.student_school_id, name: row.name, noted: Boolean(note) });
  } catch (error) {
    next(error);
  }
});

visitsRouter.post("/:id/follow", async (req, res, next) => {
  try {
    // on: ask the student to come back. done: the follow-up happened, so the visit leaves the list.
    const done = Boolean(req.body?.done);
    const on = done ? false : Boolean(req.body?.on);
    const updated = await query(
      `update health_visits
          set follow_up = $2,
              follow_done_at = case when $3 then now() when $2 then null else follow_done_at end,
              updated_at = now()
        where id = $1
        returning id, follow_done_at`,
      [req.params.id, on, done],
    );
    if (!updated.rows[0]) {
      res.status(404).json({ error: "That visit was not found." });
      return;
    }
    if (done) {
      await query(
        `insert into audit_logs (actor_role, action, entity, entity_id, detail)
         values ('medical', 'follow_up_done', 'health_visits', $1, '{}'::jsonb)`,
        [updated.rows[0].id],
      ).catch(() => undefined);
    }
    res.json({ id: updated.rows[0].id, followUp: on, doneAt: updated.rows[0].follow_done_at });
  } catch (error) {
    next(error);
  }
});

visitsRouter.post("/", async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const studentSchoolId = String(body.studentSchoolId || "").trim();
    const symptoms = Array.isArray(body.symptoms)
      ? body.symptoms.map((item) => String(item).trim()).filter(Boolean)
      : [];
    const injuries = Array.isArray(body.injuries)
      ? body.injuries.map((item) => String(item).trim()).filter(Boolean)
      : [];
    const action = String(body.action || "").trim();
    const notes = String(body.notes || "");
    const temperature = body.temperature ? String(body.temperature) : null;
    const noticeKind = KINDS.has(body.noticeKind) ? body.noticeKind : "visit";

    const noSymptomOk = notes === "Bunking" || notes === "Healthy";
    if (!studentSchoolId || (symptoms.length === 0 && injuries.length === 0 && !noSymptomOk) || !action) {
      res.status(400).json({
        error: "studentSchoolId, a symptom or injury, and action are required",
      });
      return;
    }

    const student = await query(
      `select id, "class" || section as class_key, status
       from students
       where student_school_id = $1`,
      [studentSchoolId],
    );
    const row = student.rows[0];
    if (!row || row.status !== "active") {
      res.status(404).json({ error: "No active student with that ID" });
      return;
    }

    const notifyParent = await parentNoticeOn(studentSchoolId, row.class_key);
    const parentText = notifyParent
      ? "Your child was seen in the medical room. This is a record of that visit, not a diagnosis."
      : "";
    const followUp = Boolean(body.followUp) || notes === "Must see a doctor";
    const inserted = await query(
      `insert into health_visits (student_id, symptoms, injuries, temperature, action, notes, notice_kind, alert_status, alert_text, follow_up)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       returning id, visited_at`,
      [row.id, symptoms, injuries, temperature, action, notes, noticeKind, notifyParent ? "sent" : "draft", parentText, followUp],
    );
    const visit = inserted.rows[0];

    for (const symptom of symptoms) {
      await query(
        `insert into symptom_reports (visit_id, student_id, class_key, reported_on, symptom)
         values ($1, $2, $3, $4::date, $5)
         on conflict (visit_id, symptom) do nothing`,
        [visit.id, row.id, row.class_key, visit.visited_at, symptom],
      );
    }

    await query(
      `insert into audit_logs (actor_role, action, entity, entity_id, student_id, detail)
       values ('medical', 'log_visit', 'health_visits', $1, $2, $3::jsonb)`,
      [visit.id, row.id, JSON.stringify({ classKey: row.class_key, symptoms, injuries, noticeKind })],
    );

    const risk = await refreshClass(row.class_key);
    const bunking = await bunkingHint(row.id);
    res.status(201).json({
      id: visit.id,
      studentSchoolId,
      classKey: row.class_key,
      symptoms,
      injuries,
      visitedAt: visit.visited_at,
      risk,
      parentNotified: notifyParent,
      bunking,
    });
  } catch (error) {
    next(error);
  }
});
