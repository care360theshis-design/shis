// Communication and consent between parents and the medical room:
// health camps with consent, concerns a parent raises, and health-info updates.
import { Router } from "express";
import { query } from "../db/pool.js";
import { pushToParent } from "../push.js";

export const familyRouter = Router();

export const CAMP_KINDS = ["eye", "dental", "vaccination", "checkup", "counsellor", "other"];
export const CONCERN_KINDS = ["fever", "allergy", "injury", "treatment", "other"];

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const dateOnly = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(String(value || "")) ? String(value) : "");
const day = (value) => (value ? new Date(value).toISOString().slice(0, 10) : null);

/** "8A, 9" → ["8A", "9"]. Empty means every class. */
export function classTokens(value) {
  return String(value || "")
    .toUpperCase()
    .split(/[\s,]+/)
    .filter((token) => /^[0-9]{1,2}[A-Z]?$/.test(token));
}

/** True when a camp's class list covers this child. */
export function campCovers(classes, childClass, childSection) {
  const tokens = classTokens(classes);
  if (!tokens.length) return true;
  const key = `${childClass}${childSection}`.toUpperCase();
  return tokens.some((token) => token === key || token === String(childClass).toUpperCase());
}

async function parentChild(studentSchoolId, code) {
  const found = await query(
    `select id, name, student_school_id, "class", section, allergy, medical_history
     from students where student_school_id = $1 and parent_code = $2 and status = 'active'`,
    [String(studentSchoolId || "").trim(), String(code || "")],
  );
  return found.rows[0] || null;
}

async function audit(action, entityId, studentId, detail = {}) {
  await query(
    `insert into audit_logs (actor_role, action, entity, entity_id, student_id, detail)
     values ('medical', $1, 'family', $2, $3, $4::jsonb)`,
    [action, entityId, studentId, JSON.stringify(detail)],
  ).catch(() => undefined);
}

const messageOut = (row) => ({
  id: row.id,
  kind: row.kind,
  details: row.details,
  temperature: row.temperature == null ? null : Number(row.temperature),
  allergy: row.allergy,
  diagnosis: row.diagnosis,
  medicine: row.medicine,
  status: row.status,
  reply: row.reply,
  seenBy: row.seen_by,
  seenAt: row.seen_at,
  createdAt: row.created_at,
});

/** What a parent's portal shows: camps for the child's class with their answer, and their own messages. */
export async function familyInbox(child) {
  const [camps, messages] = await Promise.all([
    query(
      `select c.id, c.title, c.kind, c.camp_on, c.details, c.classes, c.needs_consent, c.cancelled_at,
              cc.answer, cc.note as answer_note, cc.answered_at
       from health_camps c
       left join camp_consents cc on cc.camp_id = c.id and cc.student_id = $1
       where c.camp_on >= current_date - 30
       order by c.camp_on`,
      [child.id],
    ),
    query(`select * from parent_messages where student_id = $1 order by created_at desc limit 30`, [child.id]),
  ]);
  return {
    camps: camps.rows
      .filter((row) => campCovers(row.classes, child.class, child.section))
      .map((row) => ({
        id: row.id,
        title: row.title,
        kind: row.kind,
        campOn: day(row.camp_on),
        details: row.details,
        needsConsent: row.needs_consent,
        cancelled: Boolean(row.cancelled_at),
        answer: row.answer || null,
        answerNote: row.answer_note || "",
        answeredAt: row.answered_at,
      })),
    messages: messages.rows.map(messageOut),
  };
}

// ---------- Parent ----------

familyRouter.post("/parent/concern", async (req, res, next) => {
  try {
    const child = await parentChild(req.body?.student, req.body?.code);
    if (!child) {
      res.status(404).json({ error: "That ID and code do not open a record." });
      return;
    }
    const kind = String(req.body?.kind || "");
    const details = text(req.body?.details, 600);
    const raw = req.body?.temperature;
    const temperature = raw === "" || raw == null ? null : Number(raw);
    if (!CONCERN_KINDS.includes(kind)) {
      res.status(400).json({ error: "Choose what the concern is about." });
      return;
    }
    if (!details && kind !== "fever") {
      res.status(400).json({ error: "Write a line about it so the nurse knows what to look for." });
      return;
    }
    if (temperature != null && (!Number.isFinite(temperature) || temperature < 94 || temperature > 108)) {
      res.status(400).json({ error: "Write the temperature in °F, for example 100.4." });
      return;
    }
    const inserted = await query(
      `insert into parent_messages (student_id, kind, details, temperature) values ($1, $2, $3, $4) returning id`,
      [child.id, kind, details, temperature],
    );
    res.status(201).json({ id: inserted.rows[0].id });
  } catch (error) {
    next(error);
  }
});

familyRouter.post("/parent/update", async (req, res, next) => {
  try {
    const child = await parentChild(req.body?.student, req.body?.code);
    if (!child) {
      res.status(404).json({ error: "That ID and code do not open a record." });
      return;
    }
    const allergy = req.body?.allergy == null ? null : text(req.body.allergy, 200);
    const diagnosis = text(req.body?.diagnosis, 300);
    const medicine = text(req.body?.medicine, 300);
    const details = text(req.body?.details, 600);
    const allergyChanged = allergy != null && allergy !== (child.allergy || "");
    if (!allergyChanged && !diagnosis && !medicine) {
      res.status(400).json({ error: "Change the allergy, or add a new diagnosis or medicine." });
      return;
    }
    // The allergy is the parent's to state, so it goes on the file at once. The nurse still sees the change.
    if (allergyChanged) await query(`update students set allergy = $2, updated_at = now() where id = $1`, [child.id, allergy]);
    const inserted = await query(
      `insert into parent_messages (student_id, kind, details, allergy, diagnosis, medicine, status)
       values ($1, 'update', $2, $3, $4, $5, $6) returning id`,
      [child.id, details, allergyChanged ? allergy || "(removed)" : "", diagnosis, medicine, diagnosis || medicine ? "open" : "added"],
    );
    res.status(201).json({ id: inserted.rows[0].id, allergySaved: allergyChanged });
  } catch (error) {
    next(error);
  }
});

familyRouter.post("/parent/consent", async (req, res, next) => {
  try {
    const child = await parentChild(req.body?.student, req.body?.code);
    if (!child) {
      res.status(404).json({ error: "That ID and code do not open a record." });
      return;
    }
    const answer = String(req.body?.answer || "");
    if (answer !== "yes" && answer !== "no") {
      res.status(400).json({ error: "Answer yes or no." });
      return;
    }
    const camp = await query(`select id, classes, needs_consent, cancelled_at from health_camps where id = $1`, [String(req.body?.campId || "")]).catch(() => ({ rows: [] }));
    const row = camp.rows[0];
    if (!row || row.cancelled_at || !row.needs_consent || !campCovers(row.classes, child.class, child.section)) {
      res.status(404).json({ error: "That camp is not open for consent." });
      return;
    }
    await query(
      `insert into camp_consents (camp_id, student_id, answer, note) values ($1, $2, $3, $4)
       on conflict (camp_id, student_id) do update set answer = excluded.answer, note = excluded.note, answered_at = now()`,
      [row.id, child.id, answer, text(req.body?.note, 300)],
    );
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

// ---------- Staff ----------

familyRouter.get("/inbox", async (_req, res, next) => {
  try {
    const rows = await query(
      `select m.*, s.name, s.student_school_id, s."class" || s.section as class_key, s.phone
       from parent_messages m join students s on s.id = m.student_id
       where m.status = 'open' or m.created_at > now() - interval '14 days'
       order by (m.status = 'open') desc, m.created_at desc
       limit 80`,
    );
    res.json({
      messages: rows.rows.map((row) => ({
        ...messageOut(row),
        name: row.name,
        studentSchoolId: row.student_school_id,
        classKey: row.class_key,
        phone: row.phone || "",
      })),
      open: rows.rows.filter((row) => row.status === "open").length,
    });
  } catch (error) {
    next(error);
  }
});

familyRouter.post("/message/:id/seen", async (req, res, next) => {
  try {
    const by = text(req.body?.by, 80) || "Medical room";
    const updated = await query(
      `update parent_messages set status = case when status = 'added' then 'added' else 'seen' end,
              reply = $2, seen_by = $3, seen_at = now()
       where id = $1 returning id, student_id`,
      [req.params.id, text(req.body?.reply, 400), by],
    );
    if (!updated.rows[0]) {
      res.status(404).json({ error: "That message was not found." });
      return;
    }
    await audit("parent_message_seen", updated.rows[0].id, updated.rows[0].student_id);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

familyRouter.post("/message/:id/add-to-file", async (req, res, next) => {
  try {
    const by = text(req.body?.by, 80) || "Medical room";
    const found = await query(`select * from parent_messages where id = $1 and kind = 'update'`, [req.params.id]);
    const row = found.rows[0];
    if (!row) {
      res.status(404).json({ error: "That update was not found." });
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const lines = [row.diagnosis && `${row.diagnosis} (from parent, ${stamp})`, row.medicine && `Medicine: ${row.medicine} (from parent, ${stamp})`].filter(Boolean);
    if (lines.length) {
      await query(
        `update students set medical_history = case when coalesce(medical_history, '') = '' then $2 else medical_history || E'\\n' || $2 end, updated_at = now()
         where id = $1`,
        [row.student_id, lines.join("\n")],
      );
    }
    await query(`update parent_messages set status = 'added', seen_by = $2, seen_at = now(), reply = case when reply = '' then 'Added to the school health file.' else reply end where id = $1`, [row.id, by]);
    await audit("parent_update_added", row.id, row.student_id, { lines });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

async function campList(where = "") {
  const camps = await query(`select * from health_camps ${where} order by camp_on desc limit 40`);
  const ids = camps.rows.map((row) => row.id);
  const answers = ids.length
    ? await query(
        `select cc.camp_id, cc.answer, cc.note, s.name, s.student_school_id, s."class" || s.section as class_key
         from camp_consents cc join students s on s.id = cc.student_id
         where cc.camp_id = any($1::uuid[]) order by s."class", s.section, s.name`,
        [ids],
      )
    : { rows: [] };
  const roll = await query(`select "class", section from students where status = 'active'`);
  return camps.rows.map((camp) => {
    const mine = answers.rows.filter((row) => row.camp_id === camp.id);
    const covered = roll.rows.filter((row) => campCovers(camp.classes, row.class, row.section)).length;
    const yes = mine.filter((row) => row.answer === "yes");
    const no = mine.filter((row) => row.answer === "no");
    return {
      id: camp.id,
      title: camp.title,
      kind: camp.kind,
      campOn: day(camp.camp_on),
      details: camp.details,
      classes: camp.classes,
      needsConsent: camp.needs_consent,
      cancelled: Boolean(camp.cancelled_at),
      createdBy: camp.created_by,
      covered,
      yes: yes.length,
      no: no.length,
      waiting: Math.max(0, covered - yes.length - no.length),
      answers: mine.map((row) => ({ name: row.name, studentSchoolId: row.student_school_id, classKey: row.class_key, answer: row.answer, note: row.note })),
    };
  });
}

familyRouter.get("/camps", async (_req, res, next) => {
  try {
    res.json({ camps: await campList() });
  } catch (error) {
    next(error);
  }
});

/** Upcoming camps for the public home page: no names, no answers. */
familyRouter.get("/camps/public", async (_req, res, next) => {
  try {
    const rows = await query(
      `select title, kind, camp_on, classes from health_camps
       where cancelled_at is null and camp_on >= current_date order by camp_on limit 6`,
    );
    res.json({ camps: rows.rows.map((row) => ({ title: row.title, kind: row.kind, campOn: day(row.camp_on), classes: row.classes })) });
  } catch (error) {
    next(error);
  }
});

familyRouter.post("/camps", async (req, res, next) => {
  try {
    const title = text(req.body?.title, 120);
    const kind = String(req.body?.kind || "");
    const campOn = dateOnly(req.body?.campOn);
    const classes = classTokens(req.body?.classes).join(", ");
    const today = new Date().toISOString().slice(0, 10);
    if (!title || !CAMP_KINDS.includes(kind) || !campOn) {
      res.status(400).json({ error: "Give the camp a name, a type and a date." });
      return;
    }
    if (campOn < today) {
      res.status(400).json({ error: "The camp date has already passed." });
      return;
    }
    const inserted = await query(
      `insert into health_camps (title, kind, camp_on, details, classes, needs_consent, created_by)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [title, kind, campOn, text(req.body?.details, 800), classes, req.body?.needsConsent !== false, text(req.body?.by, 80) || "Medical room"],
    );
    const id = inserted.rows[0].id;
    await audit("camp_posted", id, null, { title, campOn, classes });
    // Tell every parent phone that turned alerts on, for the classes the camp covers.
    const phones = await query(
      `select distinct s.id, s."class", s.section from push_subscriptions p join students s on s.id = p.student_id where s.status = 'active'`,
    );
    let sent = 0;
    for (const row of phones.rows.filter((item) => campCovers(classes, item.class, item.section))) {
      sent += await pushToParent(row.id, {
        title: `Health camp: ${title}`,
        body: `${campOn}${req.body?.needsConsent !== false ? " · Please give or refuse consent in the parent portal." : ""}`,
        tag: `camp-${id}`,
        url: "/login?role=parent",
      }).catch(() => 0);
    }
    res.status(201).json({ id, phones: sent });
  } catch (error) {
    next(error);
  }
});

familyRouter.post("/camps/:id/cancel", async (req, res, next) => {
  try {
    await query(`update health_camps set cancelled_at = now() where id = $1 and cancelled_at is null`, [req.params.id]);
    await audit("camp_cancelled", req.params.id, null);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
