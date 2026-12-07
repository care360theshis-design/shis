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
