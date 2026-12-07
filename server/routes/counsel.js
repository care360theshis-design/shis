// Counsellor appointments. Parents (or students) book online from the Mental health page,
// no sign-in needed; the medical room and counsellors see the list on the staff desk.
import { randomBytes } from "node:crypto";
import { Router } from "express";
import { query } from "../db/pool.js";

export const counselRouter = Router();

/** Who sees which classes. Classes are whole numbers 6 to 12. */
export const COUNSELLORS = [
  { id: "debolina", name: "Ms Debolina", from: 6, to: 8 },
  { id: "mehul", name: "Ms Mehul", from: 9, to: 10 },
  { id: "prachi", name: "Ms Prachi", from: 11, to: 12 },
];

/** Half-hour-ish slots in the school day (24-hour times). */
export const SLOTS = ["08:40", "09:20", "10:00", "11:20", "12:00", "12:40"];

const text = (value, max) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const day = (value) => (value ? new Date(value).toISOString().slice(0, 10) : null);

export function counsellorFor(classNumber) {
  const n = Number(classNumber);
  return COUNSELLORS.find((item) => n >= item.from && n <= item.to) || null;
}

/** A school day from tomorrow to 30 days out, Monday to Friday (India date). */
export function openDay(value, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.getUTCDay() === 0 || date.getUTCDay() === 6) return false;
  const today = new Date(now.getTime() + 5.5 * 3600 * 1000);
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const days = (date.getTime() - start) / 86400000;
  return days >= 1 && days <= 30;
}

let ready = null;
function ensureTable() {
  if (!ready) {
    ready = (async () => {
      await query(`create table if not exists counsel_bookings (
        id uuid primary key default gen_random_uuid(),
        ref text not null unique,
        student_name text not null,
        "class" text not null,
        section text not null,
        counsellor text not null,
        booked_on date not null,
        slot text not null,
        parent_name text not null default '',
        phone text not null default '',
        note text not null default '',
        place text not null default '',
        status text not null default 'booked' check (status in ('booked', 'done', 'cancelled')),
        created_at timestamptz not null default now()
      )`);
      await query(`create unique index if not exists counsel_slot_idx on counsel_bookings (counsellor, booked_on, slot) where status = 'booked'`);
      await query(`alter table counsel_bookings enable row level security`);
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

/** Public: the counsellors, the slots, and which slots are taken on a day. No names. */
counselRouter.get("/slots", async (req, res, next) => {
  try {
    await ensureTable();
    const counsellor = COUNSELLORS.find((item) => item.id === req.query.counsellor);
    const date = String(req.query.date || "");
    let taken = [];
    if (counsellor && openDay(date)) {
      const rows = await query(`select slot from counsel_bookings where counsellor = $1 and booked_on = $2 and status = 'booked'`, [counsellor.id, date]);
      taken = rows.rows.map((row) => row.slot);
    }
    res.json({ counsellors: COUNSELLORS, slots: SLOTS, taken });
  } catch (error) {
    next(error);
  }
});

/** Public: book a slot. Returns what goes on the printed slip. */
counselRouter.post("/book", async (req, res, next) => {
  try {
    await ensureTable();
    const studentName = text(req.body?.studentName, 80);
    const classNumber = Number(req.body?.classNumber);
    const section = text(req.body?.section, 3).toUpperCase();
    const date = String(req.body?.date || "");
    const slot = String(req.body?.slot || "");
    const parentName = text(req.body?.parentName, 80);
    const phone = String(req.body?.phone || "").replace(/[^\d+]/g, "").slice(0, 15);
    const note = text(req.body?.note, 400);
    const place = String(req.headers["x-client-ip"] || "unknown").slice(0, 64);
    const counsellor = counsellorFor(classNumber);

    if (!/^[A-Za-z][A-Za-z .'-]{1,79}$/.test(studentName)) {
      return res.status(400).json({ error: "Write the student's full name in English letters." });
    }
    if (!counsellor) return res.status(400).json({ error: "Choose the class (6 to 12)." });
    if (!/^[A-Z]{1,2}$/.test(section)) return res.status(400).json({ error: "Write the section, for example A." });
    if (!openDay(date)) return res.status(400).json({ error: "Choose a school day from tomorrow up to 30 days ahead, Monday to Friday." });
    if (!SLOTS.includes(slot)) return res.status(400).json({ error: "Choose a time." });
    if (!/^[A-Za-z][A-Za-z .'-]{1,79}$/.test(parentName)) return res.status(400).json({ error: "Write the parent's or guardian's name in English letters." });
    if (phone.replace(/\D/g, "").length < 10) return res.status(400).json({ error: "Enter a 10-digit phone number." });

    const recent = await query(`select count(*)::int as n from counsel_bookings where place = $1 and created_at > now() - interval '1 hour'`, [place]);
    if (recent.rows[0].n >= 5) return res.status(429).json({ error: "Too many bookings from here. Please call the medical room." });

    const ref = randomBytes(4).toString("hex").slice(0, 6).toUpperCase();
    try {
      await query(
        `insert into counsel_bookings (ref, student_name, "class", section, counsellor, booked_on, slot, parent_name, phone, note, place)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [ref, studentName, String(classNumber), section, counsellor.id, date, slot, parentName, phone, note, place],
      );
    } catch (error) {
      if (String(error?.code) === "23505" || /unique|duplicate/i.test(String(error?.message))) {
        return res.status(409).json({ error: "That time was just taken. Please choose another." });
      }
      throw error;
    }
    await query(
      `insert into audit_logs (actor_role, action, entity, entity_id, student_id, detail) values ('parent', 'counsel_booked', 'counsel_bookings', $1, null, $2::jsonb)`,
      [ref, JSON.stringify({ counsellor: counsellor.id, date, slot })],
    ).catch(() => undefined);
    res.status(201).json({ ref, studentName, classNumber: String(classNumber), section, counsellor: counsellor.name, date, slot });
  } catch (error) {
    next(error);
  }
});

/** Staff: bookings from 14 days ago onwards. */
counselRouter.get("/bookings", async (_req, res, next) => {
  try {
    await ensureTable();
    const rows = await query(
      `select id, ref, student_name, "class", section, counsellor, booked_on, slot, parent_name, phone, note, status, created_at
       from counsel_bookings where booked_on >= current_date - 14 order by booked_on, slot limit 300`,
    );
    res.json({
      bookings: rows.rows.map((row) => ({
        id: row.id,
        ref: row.ref,
        studentName: row.student_name,
        classNumber: row.class,
        section: row.section,
        counsellor: COUNSELLORS.find((item) => item.id === row.counsellor)?.name || row.counsellor,
        date: day(row.booked_on),
        slot: row.slot,
        parentName: row.parent_name,
        phone: row.phone,
        note: row.note,
        status: row.status,
      })),
    });
  } catch (error) {
    next(error);
  }
});

/** Staff: mark a booking done or cancelled. */
counselRouter.post("/bookings/:id/status", async (req, res, next) => {
  try {
    await ensureTable();
    const status = String(req.body?.status || "");
    if (!["done", "cancelled", "booked"].includes(status)) return res.status(400).json({ error: "Unknown status." });
    await query(`update counsel_bookings set status = $1 where id = $2`, [status, req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    if (/unique|duplicate/i.test(String(error?.message))) {
      res.status(409).json({ error: "Someone else has that time now." });
      return;
    }
    next(error);
  }
});
