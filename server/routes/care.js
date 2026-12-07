import { Router } from "express";
import { query } from "../db/pool.js";
import { pushToParent, saveSetting, saveSubscription, setting, vapidKeys } from "../push.js";
import { bmiForAge, CHECKUP_KINDS, dewormingStatus, sexOf, vaccineSchedule, VACCINE_NAMES } from "../care-logic.js";

export const careRouter = Router();

export const EMERGENCY_TEXT = "Emergency at school. Please call the medical room now.";

const dateOnly = (value) => {
  const text = String(value || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(new Date(text).getTime()) ? text : "";
};

async function activeStudent(studentSchoolId) {
  const found = await query(
    `select id, name, student_school_id, "class" || section as class_key, phone, gender, date_of_birth
     from students where student_school_id = $1 and status = 'active'`,
    [String(studentSchoolId || "").trim()],
  );
  return found.rows[0] || null;
}

async function parentStudent(studentSchoolId, code) {
  const found = await query(
    `select id, name, student_school_id, gender, date_of_birth
     from students where student_school_id = $1 and parent_code = $2 and status = 'active'`,
    [String(studentSchoolId || "").trim(), String(code || "")],
  );
  return found.rows[0] || null;
}

/** Check-ups and reports for one child, without the files themselves. */
async function listCheckups(studentId) {
  const rows = await query(
    `select id, kind, checked_on, summary, file_name, file_type, added_by, added_name, created_at, (file_data <> '') as has_file
     from health_checkups where student_id = $1 order by checked_on desc, created_at desc limit 100`,
    [studentId],
  );
  return rows.rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    checkedOn: new Date(row.checked_on).toISOString().slice(0, 10),
    summary: row.summary,
    fileName: row.file_name,
    fileType: row.file_type,
    hasFile: Boolean(row.has_file),
    addedBy: row.added_by,
    addedName: row.added_name,
  }));
}

const FILE_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_CHARS = 640000;

function readCheckup(body) {
  const kind = String(body?.kind || "").trim().slice(0, 60);
  const checkedOn = dateOnly(body?.checkedOn);
  const summary = String(body?.summary || "").trim().slice(0, 2000);
  const fileData = String(body?.fileData || "");
  const fileName = String(body?.fileName || "").replace(/[^\w.\- ()]/g, "").slice(0, 120);
  if (!kind || !checkedOn) return { error: "Choose the type of check-up and the date." };
  if (new Date(checkedOn) > new Date()) return { error: "The date cannot be in the future." };
  if (!summary && !fileData) return { error: "Write what was found, or attach the report." };
  let fileType = "";
  if (fileData) {
    const match = fileData.match(/^data:([\w/+.-]+);base64,[A-Za-z0-9+/=]+$/);
    if (!match || !FILE_TYPES.has(match[1])) return { error: "Attach a PDF or a photo (JPEG, PNG or WebP)." };
    if (fileData.length > MAX_FILE_CHARS) return { error: "The file is too large. Keep it under 450 KB, or take a photo of the page." };
    fileType = match[1];
  }
  return { kind, checkedOn, summary, fileData, fileName: fileData ? fileName || "report" : "", fileType };
}

async function insertCheckup(studentId, item, addedBy, addedName) {
  const inserted = await query(
    `insert into health_checkups (student_id, kind, checked_on, summary, file_name, file_type, file_data, added_by, added_name)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
    [studentId, item.kind, item.checkedOn, item.summary, item.fileName, item.fileType, item.fileData, addedBy, addedName],
  );
  await query(
    `insert into audit_logs (actor_role, action, entity, entity_id, student_id, detail)
     values ($1, 'add_checkup', 'health_checkups', $2, $3, $4::jsonb)`,
    [addedBy === "parent" ? "parent" : "medical", inserted.rows[0].id, studentId, JSON.stringify({ kind: item.kind, file: Boolean(item.fileData) })],
  ).catch(() => undefined);
  return inserted.rows[0].id;
}

/** Everything a parent's portal needs about vaccines, growth, deworming, check-ups and the school phone. */
export async function familyCare(student) {
  const [given, growth, schoolPhone, deworm, checkups] = await Promise.all([
    query(`select id, vaccine, dose, given_on from vaccinations where student_id = $1 order by given_on`, [student.id]),
    query(`select measured_on, height_cm, weight_kg from growth_measures where student_id = $1 order by measured_on`, [student.id]),
    setting("school_phone"),
    query(`select id, given_on, medicine from deworming_doses where student_id = $1 order by given_on desc`, [student.id]),
    listCheckups(student.id),
  ]);
  const sex = sexOf(student.gender);
  return {
    schoolPhone,
    deworming: { ...dewormingStatus(deworm.rows), rows: deworm.rows.map((row) => ({ id: row.id, givenOn: new Date(row.given_on).toISOString().slice(0, 10), medicine: row.medicine })) },
    checkups,
    vaccines: vaccineSchedule(student.date_of_birth, given.rows),
    growth: {
      sex,
      dateOfBirth: student.date_of_birth,
      points: growth.rows.map((row) => ({
        measuredOn: new Date(row.measured_on).toISOString().slice(0, 10),
        heightCm: row.height_cm == null ? null : Number(row.height_cm),
        weightKg: row.weight_kg == null ? null : Number(row.weight_kg),
        check: sex ? bmiForAge(sex, student.date_of_birth, row.measured_on, row.height_cm, row.weight_kg) : null,
      })),
      note: "Compared with the WHO 2007 growth reference (BMI-for-age, 5 to 19 years). A screening line, not a diagnosis.",
    },
  };
}

// ---------- Emergency (staff) ----------

careRouter.post("/emergency", async (req, res, next) => {
  try {
    const by = String(req.body?.by || "Medical room").trim().slice(0, 80) || "Medical room";
    const visitId = String(req.body?.visitId || "").trim();
    const note = String(req.body?.note || "").trim().slice(0, 1000);
    const text = note || EMERGENCY_TEXT;
    let row = null;
    if (visitId) {
      const updated = await query(
        `update health_visits hv
         set notice_kind = 'emergency', alert_status = 'sent', parent_ack = 'none',
             alert_text = case when hv.alert_text = '' then $2 else hv.alert_text end,
             emergency_at = now(), approved_at = coalesce(hv.approved_at, now()),
             approved_by = case when hv.approved_by = '' then $3 else hv.approved_by end, updated_at = now()
         from students s
         where hv.id = $1 and hv.student_id = s.id and s.status = 'active'
         returning hv.id, hv.student_id, hv.symptoms, hv.injuries, s.name, s.student_school_id, s.phone`,
        [visitId, text, by],
      );
      row = updated.rows[0] || null;
    } else {
      const student = await activeStudent(req.body?.studentSchoolId);
      if (student) {
        const inserted = await query(
          `insert into health_visits (student_id, symptoms, injuries, action, notes, notice_kind, alert_status, alert_text, emergency_at, approved_at, approved_by)
           values ($1, '{}', '{}', 'Emergency raised by the medical room', '', 'emergency', 'sent', $2, now(), now(), $3)
           returning id, student_id, symptoms, injuries`,
          [student.id, text, by],
        );
        row = { ...inserted.rows[0], name: student.name, student_school_id: student.student_school_id, phone: student.phone };
      }
    }
    if (!row) {
      res.status(404).json({ error: "That student or visit was not found." });
      return;
    }
    await query(
      `insert into audit_logs (actor_role, action, entity, entity_id, student_id, detail)
       values ('medical', 'raise_emergency', 'health_visits', $1, $2, $3::jsonb)`,
      [row.id, row.student_id, JSON.stringify({ by })],
    ).catch(() => undefined);
    const what = [...(row.symptoms || []), ...(row.injuries || [])].join(", ");
    const phones = await pushToParent(row.student_id, {
      title: "EMERGENCY · Bal Bharati medical room",
      body: `${row.name}: ${EMERGENCY_TEXT}${note ? ` ${note.slice(0, 160)}` : what ? ` (${what})` : ""}`,
      tag: `shis-emergency-${row.id}`,
      url: "/login?role=parent&emergency=1",
      emergency: true,
    }).catch(() => 0);
    res.json({ id: row.id, name: row.name, studentSchoolId: row.student_school_id, phone: row.phone || "", phones });
  } catch (error) {
    next(error);
  }
});

careRouter.get("/emergencies", async (_req, res, next) => {
  try {
    const result = await query(
      `select hv.id, s.name, s.student_school_id, s."class" || s.section as class_key, s.phone,
              hv.symptoms, hv.injuries, hv.parent_ack, hv.parent_reply, hv.emergency_at, hv.approved_by
       from health_visits hv
       join students s on s.id = hv.student_id
       where hv.notice_kind = 'emergency' and hv.alert_status = 'sent'
         and coalesce(hv.emergency_at, hv.visited_at) > now() - interval '18 hours'
         and hv.emergency_closed_at is null
       order by coalesce(hv.emergency_at, hv.visited_at) desc`,
    );
    const phones = await query(
      `select student_id, count(*)::int as n from push_subscriptions group by student_id`,
    );
    const ids = await query(
      `select id, student_school_id from students where id = any($1::uuid[])`,
      [phones.rows.map((row) => row.student_id)],
    );
    const byId = new Map(ids.rows.map((row) => [row.student_school_id, phones.rows.find((p) => p.student_id === row.id)?.n || 0]));
    res.json({ emergencies: result.rows.map((row) => ({ ...row, alertPhones: byId.get(row.student_school_id) || 0 })) });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/emergency/:id/close", async (req, res, next) => {
  try {
    const updated = await query(
      `update health_visits set emergency_closed_at = now(), updated_at = now() where id = $1 and notice_kind = 'emergency' returning id`,
      [req.params.id],
    );
    if (!updated.rows[0]) {
      res.status(404).json({ error: "That emergency was not found." });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/**
 * BMI-for-age groups for Classes 9 and 10, from each child's latest measurement.
 * Counts only: no names, no ids. Public, for the Food and nutrition page.
 */
careRouter.get("/bmi-summary", async (_req, res, next) => {
  try {
    const rows = await query(
      `select distinct on (s.id) s.gender, s.date_of_birth, g.measured_on, g.height_cm, g.weight_kg
       from students s join growth_measures g on g.student_id = s.id
       where s.status = 'active' and upper(trim(s."class")) in ('9', '09', 'IX', '10', 'X')
       order by s.id, g.measured_on desc`,
    );
    const counts = { thin: 0, normal: 0, overweight: 0, obese: 0 };
    for (const row of rows.rows) {
      const sex = sexOf(row.gender);
      const check = sex ? bmiForAge(sex, row.date_of_birth, row.measured_on, row.height_cm, row.weight_kg) : null;
      if (!check || check.band === "outside") continue;
      counts[check.band === "severe_thin" ? "thin" : check.band] += 1;
    }
    const measured = counts.thin + counts.normal + counts.overweight + counts.obese;
    // Too few children and a group could point to one child, so hold the counts back.
    res.json({ counts: measured >= 10 ? counts : null, measured });
  } catch (error) {
    next(error);
  }
});

careRouter.get("/school-phone", async (_req, res, next) => {
  try {
    res.json({ phone: await setting("school_phone") });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/school-phone", async (req, res, next) => {
  try {
    const phone = String(req.body?.phone || "").replace(/[^\d+\- ]/g, "").trim().slice(0, 20);
    if (phone && phone.replace(/\D/g, "").length < 7) {
      res.status(400).json({ error: "Enter a full telephone number." });
      return;
    }
    await saveSetting("school_phone", phone);
    res.json({ phone });
  } catch (error) {
    next(error);
  }
});

// ---------- Phone alerts (parent) ----------

careRouter.get("/push-key", async (_req, res, next) => {
  try {
    res.json({ publicKey: (await vapidKeys()).publicKey });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/push-subscribe", async (req, res, next) => {
  try {
    const student = await parentStudent(req.body?.student, req.body?.code);
    if (!student) {
      res.status(404).json({ error: "That ID and code do not open a record." });
      return;
    }
    const ok = await saveSubscription(student.id, req.body?.subscription);
    if (!ok) {
      res.status(400).json({ error: "This phone did not give an alert address." });
      return;
    }
    res.status(201).json({ ok: true });
  } catch (error) {
    next(error);
  }
});

// ---------- Vaccinations and growth (staff) ----------

careRouter.get("/record", async (req, res, next) => {
  try {
    const student = await activeStudent(req.query.student);
    if (!student) {
      res.status(404).json({ error: "No active student with that ID" });
      return;
    }
    const care = await familyCare(student);
    const given = await query(`select id, vaccine, dose, given_on from vaccinations where student_id = $1 order by given_on`, [student.id]);
    res.json({ ...care, given: given.rows, vaccineNames: VACCINE_NAMES });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/vaccine", async (req, res, next) => {
  try {
    const student = await activeStudent(req.body?.studentSchoolId);
    const vaccine = String(req.body?.vaccine || "").trim().slice(0, 60);
    const dose = Number(req.body?.dose);
    const givenOn = dateOnly(req.body?.givenOn);
    if (!student || !vaccine || !Number.isInteger(dose) || dose < 1 || dose > 9 || !givenOn) {
      res.status(400).json({ error: "Choose the vaccine, the dose number and the date it was given." });
      return;
    }
    if (new Date(givenOn) > new Date()) {
      res.status(400).json({ error: "The date given cannot be in the future." });
      return;
    }
    await query(
      `insert into vaccinations (student_id, vaccine, dose, given_on) values ($1, $2, $3, $4)
       on conflict (student_id, vaccine, dose) do update set given_on = excluded.given_on`,
      [student.id, vaccine, dose, givenOn],
    );
    res.status(201).json({ ok: true });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/vaccine/:id/remove", async (req, res, next) => {
  try {
    await query(`delete from vaccinations where id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/growth", async (req, res, next) => {
  try {
    const student = await activeStudent(req.body?.studentSchoolId);
    const height = Number(req.body?.heightCm);
    const weight = Number(req.body?.weightKg);
    const measuredOn = dateOnly(req.body?.measuredOn) || new Date().toISOString().slice(0, 10);
    if (!student || !(height >= 60 && height <= 230) || !(weight >= 8 && weight <= 200)) {
      res.status(400).json({ error: "Enter height in cm (60 to 230) and weight in kg (8 to 200)." });
      return;
    }
    await query(
      `insert into growth_measures (student_id, measured_on, height_cm, weight_kg) values ($1, $2, $3, $4)
       on conflict (student_id, measured_on) do update set height_cm = excluded.height_cm, weight_kg = excluded.weight_kg`,
      [student.id, measuredOn, height, weight],
    );
    await query(`update students set height_cm = $2, weight_kg = $3, updated_at = now() where id = $1`, [student.id, height, weight]).catch(() => undefined);
    const sex = sexOf(student.gender);
    res.status(201).json({ check: sex ? bmiForAge(sex, student.date_of_birth, measuredOn, height, weight) : null });
  } catch (error) {
    next(error);
  }
});

// ---------- Emergency card (staff, opened from the QR) ----------

careRouter.get("/card", async (req, res, next) => {
  try {
    const found = await query(
      `select id, name, student_school_id, "class", section, phone, blood_group, allergy, medical_history,
              medicine_permission, photo, date_of_birth, abha_id
       from students where student_school_id = $1 and status = 'active'`,
      [String(req.query.student || "").trim()],
    );
    const row = found.rows[0];
    if (!row) {
      res.status(404).json({ error: "No active student with that ID" });
      return;
    }
    await query(
      `insert into audit_logs (actor_role, action, entity, entity_id, student_id, detail)
       values ('medical', 'open_emergency_card', 'students', $1, $1, '{}'::jsonb)`,
      [row.id],
    ).catch(() => undefined);
    res.json({
      card: {
        name: row.name,
        admissionNumber: row.student_school_id,
        classKey: `${row.class}${row.section}`,
        phone: row.phone || "",
        bloodGroup: row.blood_group || "",
        allergy: row.allergy || "",
        conditions: row.medical_history || "",
        medicine: row.medicine_permission || "unset",
        photo: row.photo || "",
        abhaId: row.abha_id || "",
      },
      schoolPhone: await setting("school_phone"),
    });
  } catch (error) {
    next(error);
  }
});

// ---------- Check-ups, reports and deworming ----------

careRouter.post("/checkup", async (req, res, next) => {
  try {
    const student = await activeStudent(req.body?.studentSchoolId);
    if (!student) {
      res.status(404).json({ error: "No active student with that ID" });
      return;
    }
    const item = readCheckup(req.body);
    if (item.error) {
      res.status(400).json({ error: item.error });
      return;
    }
    const id = await insertCheckup(student.id, item, "staff", String(req.body?.by || "Medical room").slice(0, 80));
    res.status(201).json({ id });
  } catch (error) {
    next(error);
  }
});

careRouter.get("/checkup/:id/file", async (req, res, next) => {
  try {
    const found = await query(`select file_name, file_type, file_data from health_checkups where id = $1`, [req.params.id]);
    const row = found.rows[0];
    if (!row?.file_data) {
      res.status(404).json({ error: "No file on that report." });
      return;
    }
    res.json({ fileName: row.file_name, fileType: row.file_type, fileData: row.file_data });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/checkup/:id/remove", async (req, res, next) => {
  try {
    await query(`delete from health_checkups where id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/deworm", async (req, res, next) => {
  try {
    const student = await activeStudent(req.body?.studentSchoolId);
    const givenOn = dateOnly(req.body?.givenOn);
    const medicine = String(req.body?.medicine || "Albendazole 400 mg").trim().slice(0, 60) || "Albendazole 400 mg";
    if (!student || !givenOn || new Date(givenOn) > new Date()) {
      res.status(400).json({ error: "Choose the date the tablet was given." });
      return;
    }
    await query(
      `insert into deworming_doses (student_id, given_on, medicine) values ($1, $2, $3)
       on conflict (student_id, given_on) do update set medicine = excluded.medicine`,
      [student.id, givenOn, medicine],
    );
    res.status(201).json({ ok: true });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/deworm/:id/remove", async (req, res, next) => {
  try {
    await query(`delete from deworming_doses where id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/** A whole class given the tablet on one day (National Deworming Day). */
careRouter.post("/deworm-class", async (req, res, next) => {
  try {
    const classKey = String(req.body?.classKey || "").trim().toUpperCase();
    const givenOn = dateOnly(req.body?.givenOn);
    const skip = Array.isArray(req.body?.skip) ? req.body.skip.map(String) : [];
    if (!/^[0-9]{1,2}[A-Z]$/.test(classKey) || !givenOn || new Date(givenOn) > new Date()) {
      res.status(400).json({ error: "Choose a class such as 8B and the date." });
      return;
    }
    const result = await query(
      `insert into deworming_doses (student_id, given_on)
       select id, $2::date from students
       where status = 'active' and "class" || section = $1 and not (student_school_id = any($3::text[]))
       on conflict (student_id, given_on) do nothing
       returning id`,
      [classKey, givenOn, skip],
    );
    res.status(201).json({ added: result.rows.length });
  } catch (error) {
    next(error);
  }
});

// Parent side: same records, opened with the admission number and parent password.
careRouter.post("/parent/checkup", async (req, res, next) => {
  try {
    const student = await parentStudent(req.body?.student, req.body?.code);
    if (!student) {
      res.status(404).json({ error: "That ID and code do not open a record." });
      return;
    }
    const item = readCheckup(req.body);
    if (item.error) {
      res.status(400).json({ error: item.error });
      return;
    }
    const id = await insertCheckup(student.id, item, "parent", "Parent");
    res.status(201).json({ id });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/parent/checkup-file", async (req, res, next) => {
  try {
    const student = await parentStudent(req.body?.student, req.body?.code);
    if (!student) {
      res.status(404).json({ error: "That ID and code do not open a record." });
      return;
    }
    const found = await query(
      `select file_name, file_type, file_data from health_checkups where id = $1 and student_id = $2`,
      [String(req.body?.id || ""), student.id],
    );
    const row = found.rows[0];
    if (!row?.file_data) {
      res.status(404).json({ error: "No file on that report." });
      return;
    }
    res.json({ fileName: row.file_name, fileType: row.file_type, fileData: row.file_data });
  } catch (error) {
    next(error);
  }
});

careRouter.post("/parent/checkup-remove", async (req, res, next) => {
  try {
    const student = await parentStudent(req.body?.student, req.body?.code);
    if (!student) {
      res.status(404).json({ error: "That ID and code do not open a record." });
      return;
    }
    const removed = await query(
      `delete from health_checkups where id = $1 and student_id = $2 and added_by = 'parent' returning id`,
      [String(req.body?.id || ""), student.id],
    );
    if (!removed.rows[0]) {
      res.status(403).json({ error: "Only reports you added can be removed here. Ask the medical room for school reports." });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

careRouter.get("/checkup-kinds", (_req, res) => res.json({ kinds: CHECKUP_KINDS }));
