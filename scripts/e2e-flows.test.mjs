/**
 * End-to-end flows against the real API and a throwaway local database.
 * Each test walks one path a nurse or a parent takes, through the same routes the site uses.
 * Run with: node --test scripts/e2e-flows.test.mjs
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "shis-e2e-"));
process.env.SHIS_LOCAL_DB_DIR = dir;
process.env.DATABASE_URL = "postgresql://localhost:5432/e2e";
delete process.env.STAFF_NAME;
delete process.env.STAFF_PASSWORD;

const { default: app } = await import("../server/app.js");
const { query } = await import("../server/db/pool.js");

let server;
let base;
let place = 0;

async function call(path, { method = "GET", body, ip } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { "content-type": "application/json", "x-client-ip": ip || `test-${++place}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  // Wake the schema, then add one sample child for the parent flows.
  await call("/students");
  await query(
    `insert into students (student_school_id, name, "class", section, status, parent_code, enrolled_from)
     values ('900001', 'Test Child', '9', 'A', 'active', 'e2e-code', current_date)
     on conflict (student_school_id) do update set status = 'active', parent_code = 'e2e-code'`,
  );
});

after(() => {
  server?.close();
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // Windows may still hold the folder for a moment; it lives in the temp folder anyway.
  }
});

test("a nurse signs in with the sample staff login", async () => {
  const good = await call("/staff/login", { method: "POST", body: { name: "admin", password: "shispass" } });
  assert.equal(good.status, 200);
  assert.ok(good.body.token);
  const bad = await call("/staff/login", { method: "POST", body: { name: "admin", password: "nope" } });
  assert.equal(bad.status, 401);
});

test("one staff ID locks after 5 wrong passwords, even from different places", async () => {
  for (let i = 0; i < 5; i += 1) {
    const wrong = await call("/staff/login", { method: "POST", body: { name: "locktest", password: "wrong" } });
    assert.equal(wrong.status, 401);
  }
  const locked = await call("/staff/login", { method: "POST", body: { name: "locktest", password: "wrong" } });
  assert.equal(locked.status, 429);
  assert.match(locked.body.error, /locked/i);
});

test("a visit needs a symptom or injury, unless the note is Bunking or Healthy", async () => {
  const empty = await call("/visits", { method: "POST", body: { studentSchoolId: "900001", symptoms: [], injuries: [], action: "Recorded in the medical room", notes: "" } });
  assert.equal(empty.status, 400);
  const bunking = await call("/visits", { method: "POST", body: { studentSchoolId: "900001", symptoms: [], injuries: [], action: "Recorded in the medical room", notes: "Bunking" } });
  assert.equal(bunking.status, 201);
});

test("a student sent home half day shows on the staff list and in the parent's record", async () => {
  const action = "Left school half day — Sprain. Collected by ambulance.";
  const saved = await call("/visits", { method: "POST", body: { studentSchoolId: "900001", symptoms: [], injuries: ["Sprain"], action, notes: "Must see a doctor" } });
  assert.equal(saved.status, 201);

  const staffList = await call("/visits?student=900001");
  assert.ok(staffList.body.visits.some((visit) => visit.action === action));

  const parent = await call("/notices?student=900001&code=e2e-code");
  assert.equal(parent.status, 200);
  const visits = parent.body.visits || parent.body.notices || [];
  assert.ok(visits.some((visit) => visit.action === action));
});

test("a parent with the wrong code is turned away", async () => {
  const wrong = await call("/notices?student=900001&code=not-it");
  assert.equal(wrong.status, 404);
});

test("emergency: a log becomes an emergency, the parent is alerted and answers On my way", async () => {
  const saved = await call("/visits", { method: "POST", body: { studentSchoolId: "900001", symptoms: ["Fever"], injuries: [], action: "Recorded in the medical room", notes: "Must see a doctor" } });
  assert.equal(saved.status, 201);
  // No message is needed.
  const raised = await call("/care/emergency", { method: "POST", body: { visitId: saved.body.id, by: "Nurse" } });
  assert.equal(raised.status, 200);
  assert.equal(raised.body.phones, 0);

  const board = await call("/care/emergencies");
  const row = board.body.emergencies.find((item) => item.id === saved.body.id);
  assert.ok(row, "staff board lists the emergency");
  assert.equal(row.parent_ack, "none");

  const parent = await call("/notices?student=900001&code=e2e-code");
  const notice = parent.body.notices.find((item) => item.id === saved.body.id);
  assert.equal(notice.notice_kind, "emergency");
  assert.equal(notice.alert_status, "sent");

  const ack = await call(`/notices/${saved.body.id}/ack`, { method: "POST", body: { code: "e2e-code", ack: "coming" } });
  assert.equal(ack.status, 200);
  const after = await call("/care/emergencies");
  assert.equal(after.body.emergencies.find((item) => item.id === saved.body.id).parent_ack, "coming");

  const closed = await call(`/care/emergency/${saved.body.id}/close`, { method: "POST", body: {} });
  assert.equal(closed.status, 200);
  const gone = await call("/care/emergencies");
  assert.ok(!gone.body.emergencies.some((item) => item.id === saved.body.id));
});

test("emergency can be raised for a student with no visit, and a parent phone can sign up for alerts", async () => {
  const raised = await call("/care/emergency", { method: "POST", body: { studentSchoolId: "900001" } });
  assert.equal(raised.status, 200);
  const key = await call("/care/push-key");
  assert.match(key.body.publicKey, /^[A-Za-z0-9_-]{80,}$/);
  const badCode = await call("/care/push-subscribe", { method: "POST", body: { student: "900001", code: "nope", subscription: {} } });
  assert.equal(badCode.status, 404);
  const ok = await call("/care/push-subscribe", {
    method: "POST",
    body: { student: "900001", code: "e2e-code", subscription: { endpoint: "https://push.invalid/abc", keys: { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" } } },
  });
  assert.equal(ok.status, 201);
});

test("vaccines and growth: recorded by staff, shown to the parent with a next due dose and a WHO check", async () => {
  await query(`update students set date_of_birth = '2014-05-01', gender = 'Female' where student_school_id = '900001'`);
  const dose = await call("/care/vaccine", { method: "POST", body: { studentSchoolId: "900001", vaccine: "HPV", dose: 1, givenOn: "2024-01-10" } });
  assert.equal(dose.status, 201);
  const future = await call("/care/vaccine", { method: "POST", body: { studentSchoolId: "900001", vaccine: "HPV", dose: 2, givenOn: "2999-01-01" } });
  assert.equal(future.status, 400);
  const grew = await call("/care/growth", { method: "POST", body: { studentSchoolId: "900001", heightCm: 150, weightKg: 40, measuredOn: "2025-01-15" } });
  assert.equal(grew.status, 201);
  assert.equal(grew.body.check.band, "normal");

  const parent = await call("/notices?student=900001&code=e2e-code");
  assert.ok(parent.body.care.vaccines.rows.some((row) => row.vaccine === "HPV" && row.dose === 1 && row.status === "given"));
  assert.equal(parent.body.care.growth.points.length, 1);
  assert.equal(parent.body.care.growth.sex, "girl");

  const card = await call("/care/card?student=900001");
  assert.equal(card.body.card.admissionNumber, "900001");
});

test("check-ups and reports: staff and parent both add, both can open, a parent removes only their own", async () => {
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  const staff = await call("/care/checkup", { method: "POST", body: { studentSchoolId: "900001", kind: "Eye check-up", checkedOn: "2025-02-01", summary: "Vision 6/6 both eyes", by: "Nurse" } });
  assert.equal(staff.status, 201);
  const empty = await call("/care/checkup", { method: "POST", body: { studentSchoolId: "900001", kind: "Lab report", checkedOn: "2025-02-01", summary: "" } });
  assert.equal(empty.status, 400);
  const badFile = await call("/care/parent/checkup", { method: "POST", body: { student: "900001", code: "e2e-code", kind: "Lab report", checkedOn: "2025-02-02", summary: "", fileName: "x.exe", fileData: "data:application/x-msdownload;base64,AAAA" } });
  assert.equal(badFile.status, 400);
  const wrongCode = await call("/care/parent/checkup", { method: "POST", body: { student: "900001", code: "nope", kind: "Lab report", checkedOn: "2025-02-02", fileName: "r.png", fileData: png } });
  assert.equal(wrongCode.status, 404);
  const mine = await call("/care/parent/checkup", { method: "POST", body: { student: "900001", code: "e2e-code", kind: "Lab report", checkedOn: "2025-02-02", summary: "", fileName: "r.png", fileData: png } });
  assert.equal(mine.status, 201);

  // Both sides see both reports.
  const record = await call("/care/record?student=900001");
  const kinds = record.body.checkups.map((item) => `${item.kind}:${item.addedBy}`);
  assert.ok(kinds.includes("Eye check-up:staff") && kinds.includes("Lab report:parent"));
  assert.ok(record.body.checkups.every((item) => !("fileData" in item)), "the list carries no file data");
  const parent = await call("/notices?student=900001&code=e2e-code");
  assert.equal(parent.body.care.checkups.length, record.body.checkups.length);

  const staffOpens = await call(`/care/checkup/${mine.body.id}/file`);
  assert.equal(staffOpens.body.fileData, png);
  const parentOpens = await call("/care/parent/checkup-file", { method: "POST", body: { student: "900001", code: "e2e-code", id: mine.body.id } });
  assert.equal(parentOpens.body.fileType, "image/png");

  const notTheirs = await call("/care/parent/checkup-remove", { method: "POST", body: { student: "900001", code: "e2e-code", id: staff.body.id } });
  assert.equal(notTheirs.status, 403);
  const removed = await call("/care/parent/checkup-remove", { method: "POST", body: { student: "900001", code: "e2e-code", id: mine.body.id } });
  assert.equal(removed.status, 200);
  const staffRemoved = await call(`/care/checkup/${staff.body.id}/remove`, { method: "POST", body: {} });
  assert.equal(staffRemoved.status, 200);
  const after = await call("/care/record?student=900001");
  assert.ok(!after.body.checkups.some((item) => item.id === staff.body.id || item.id === mine.body.id));
});

test("deworming: one tablet or a whole class, shown to the parent with the next round", async () => {
  const today = new Date().toISOString().slice(0, 10);
  const one = await call("/care/deworm", { method: "POST", body: { studentSchoolId: "900001", givenOn: today } });
  assert.equal(one.status, 201);
  const future = await call("/care/deworm", { method: "POST", body: { studentSchoolId: "900001", givenOn: "2999-01-01" } });
  assert.equal(future.status, 400);
  const parent = await call("/notices?student=900001&code=e2e-code");
  assert.equal(parent.body.care.deworming.last, today);
  assert.equal(parent.body.care.deworming.coveredThisRound, true);
  assert.match(parent.body.care.deworming.nextRound, /-(02|08)-10$/);

  const whole = await call("/care/deworm-class", { method: "POST", body: { classKey: "9A", givenOn: "2025-02-10" } });
  assert.equal(whole.status, 201);
  assert.ok(whole.body.added >= 1);
  const bad = await call("/care/deworm-class", { method: "POST", body: { classKey: "nine", givenOn: "2025-02-10" } });
  assert.equal(bad.status, 400);
});

test("camps and consent: staff post a camp, the right parents see it and answer, staff see the count", async () => {
  await query(`update students set "class" = '9', section = 'A' where student_school_id = '900001'`);
  const later = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const past = await call("/family/camps", { method: "POST", body: { title: "Old", kind: "eye", campOn: "2020-01-01" } });
  assert.equal(past.status, 400);
  const mine = await call("/family/camps", { method: "POST", body: { title: "Eye camp", kind: "eye", campOn: later, classes: "9a, 10", details: "Bring glasses", needsConsent: true } });
  assert.equal(mine.status, 201);
  const other = await call("/family/camps", { method: "POST", body: { title: "Dental camp", kind: "dental", campOn: later, classes: "8B" } });
  assert.equal(other.status, 201);

  const parent = await call("/notices?student=900001&code=e2e-code");
  const titles = parent.body.family.camps.map((camp) => camp.title);
  assert.ok(titles.includes("Eye camp"), "9A sees a camp for 9A");
  assert.ok(!titles.includes("Dental camp"), "9A does not see a camp for 8B");

  const wrongClass = await call("/family/parent/consent", { method: "POST", body: { student: "900001", code: "e2e-code", campId: other.body.id, answer: "yes" } });
  assert.equal(wrongClass.status, 404);
  const yes = await call("/family/parent/consent", { method: "POST", body: { student: "900001", code: "e2e-code", campId: mine.body.id, answer: "yes", note: "Wears glasses" } });
  assert.equal(yes.status, 200);
  const changed = await call("/family/parent/consent", { method: "POST", body: { student: "900001", code: "e2e-code", campId: mine.body.id, answer: "no" } });
  assert.equal(changed.status, 200);

  const staff = await call("/family/camps");
  const camp = staff.body.camps.find((item) => item.id === mine.body.id);
  assert.equal(camp.no, 1);
  assert.equal(camp.yes, 0);
  assert.equal(camp.classes, "9A, 10");
  const pub = await call("/family/camps/public");
  assert.ok(pub.body.camps.some((item) => item.title === "Eye camp"));
  assert.ok(pub.body.camps.every((item) => !("answers" in item)));

  await call(`/family/camps/${mine.body.id}/cancel`, { method: "POST", body: {} });
  const closed = await call("/family/parent/consent", { method: "POST", body: { student: "900001", code: "e2e-code", campId: mine.body.id, answer: "yes" } });
  assert.equal(closed.status, 404);
});

test("a parent raises a concern and updates health info; the nurse sees it, replies and adds it to the file", async () => {
  const bad = await call("/family/parent/concern", { method: "POST", body: { student: "900001", code: "e2e-code", kind: "fever", details: "", temperature: "250" } });
  assert.equal(bad.status, 400);
  const fever = await call("/family/parent/concern", { method: "POST", body: { student: "900001", code: "e2e-code", kind: "fever", details: "Gave paracetamol at 7", temperature: "100.4" } });
  assert.equal(fever.status, 201);
  const nothing = await call("/family/parent/update", { method: "POST", body: { student: "900001", code: "e2e-code", diagnosis: "", medicine: "" } });
  assert.equal(nothing.status, 400);
  const update = await call("/family/parent/update", { method: "POST", body: { student: "900001", code: "e2e-code", allergy: "Peanuts", diagnosis: "Asthma", medicine: "Inhaler before games" } });
  assert.equal(update.status, 201);
  assert.equal(update.body.allergySaved, true);

  const inbox = await call("/family/inbox");
  assert.ok(inbox.body.open >= 2);
  const row = inbox.body.messages.find((item) => item.id === fever.body.id);
  assert.equal(row.temperature, 100.4);
  assert.equal(row.studentSchoolId, "900001");

  const seen = await call(`/family/message/${fever.body.id}/seen`, { method: "POST", body: { reply: "We will check at 10", by: "Nurse" } });
  assert.equal(seen.status, 200);
  const added = await call(`/family/message/${update.body.id}/add-to-file`, { method: "POST", body: { by: "Nurse" } });
  assert.equal(added.status, 200);

  const file = await query(`select allergy, medical_history from students where student_school_id = '900001'`);
  assert.equal(file.rows[0].allergy, "Peanuts");
  assert.match(file.rows[0].medical_history, /Asthma/);
  assert.match(file.rows[0].medical_history, /Inhaler before games/);

  const parent = await call("/notices?student=900001&code=e2e-code");
  const mine = parent.body.family.messages.find((item) => item.id === fever.body.id);
  assert.equal(mine.status, "seen");
  assert.equal(mine.reply, "We will check at 10");
  assert.equal(parent.body.family.messages.find((item) => item.id === update.body.id).status, "added");
});

test("BMI summary for Classes 9 and 10: counts only, held back until 10 children are measured", async () => {
  const few = await call("/care/bmi-summary");
  assert.equal(few.status, 200);
  assert.equal(few.body.counts, null);
  // Ten boys in class 10, about 14 and a half, 160 cm tall: 7 healthy, 2 obese, 1 thin.
  const weights = [50, 50, 50, 50, 50, 50, 50, 77, 77, 37];
  for (const [index, weight] of weights.entries()) {
    const id = `91000${index}`;
    await query(
      `insert into students (student_school_id, name, "class", section, status, gender, date_of_birth, enrolled_from)
       values ($1, $2, '10', 'B', 'active', 'Male', '2011-03-01', current_date) on conflict (student_school_id) do nothing`,
      [id, `BMI Child ${index}`],
    );
    const saved = await call("/care/growth", { method: "POST", body: { studentSchoolId: id, heightCm: 160, weightKg: weight, measuredOn: "2025-09-01" } });
    assert.equal(saved.status, 201, JSON.stringify(saved.body));
  }
  const summary = await call("/care/bmi-summary");
  const { counts, measured } = summary.body;
  assert.ok(measured >= 10);
  assert.equal(counts.thin + counts.normal + counts.overweight + counts.obese, measured);
  assert.ok(counts.normal >= 7 && counts.obese >= 2 && counts.thin >= 1);
  assert.ok(!JSON.stringify(summary.body).includes("BMI Child"));
});

test("counsellor booking: the class picks the counsellor, a time is taken once, staff see it and mark it done", async () => {
  // Next weekday at least 2 days out, and the next Sunday, in India time.
  const at = (days) => new Date(Date.now() + 5.5 * 3600 * 1000 + days * 86400000);
  let ahead = 2;
  while ([0, 6].includes(at(ahead).getUTCDay())) ahead += 1;
  const date = at(ahead).toISOString().slice(0, 10);
  let sun = 1;
  while (at(sun).getUTCDay() !== 0) sun += 1;
  const sunday = at(sun).toISOString().slice(0, 10);

  const form = { studentName: "Riya Sharma", classNumber: "9", section: "c", date, slot: "09:20", parentName: "Anil Sharma", phone: "98100 00000" };
  const booked = await call("/counsel/book", { method: "POST", body: form });
  assert.equal(booked.status, 201, JSON.stringify(booked.body));
  assert.equal(booked.body.counsellor, "Ms Mehul");
  assert.equal(booked.body.section, "C");
  assert.match(booked.body.ref, /^[0-9A-F]{6}$/);

  const again = await call("/counsel/book", { method: "POST", body: { ...form, studentName: "Someone Else" } });
  assert.equal(again.status, 409);
  const slots = await call(`/counsel/slots?counsellor=mehul&date=${date}`);
  assert.deepEqual(slots.body.taken, ["09:20"]);
  assert.ok(!JSON.stringify(slots.body).includes("Riya"));

  assert.equal((await call("/counsel/book", { method: "POST", body: { ...form, date: sunday, slot: "10:00" } })).status, 400);
  assert.equal((await call("/counsel/book", { method: "POST", body: { ...form, classNumber: "5", slot: "10:00" } })).status, 400);
  const young = await call("/counsel/book", { method: "POST", body: { ...form, classNumber: "7", slot: "09:20" } });
  assert.equal(young.body.counsellor, "Ms Debolina");

  const list = await call("/counsel/bookings");
  const mine = list.body.bookings.find((row) => row.ref === booked.body.ref);
  assert.equal(mine.studentName, "Riya Sharma");
  assert.equal((await call(`/counsel/bookings/${mine.id}/status`, { method: "POST", body: { status: "done" } })).status, 200);
  const freed = await call(`/counsel/slots?counsellor=mehul&date=${date}`);
  assert.deepEqual(freed.body.taken, []);
});
