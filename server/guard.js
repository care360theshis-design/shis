import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { query } from "./db/pool.js";

// After this many wrong tries a person must answer a quick question.
const FREE_TRIES = 3;
// After this many, logins from that place stop for a few minutes.
const LOCK_AFTER = 8;
const LOCK_MS = 5 * 60 * 1000;
const CHECK_MS = 10 * 60 * 1000;

let ready;
async function ensureTable() {
  if (!ready) {
    ready = (async () => {
      await query(
        `create table if not exists login_attempts (
           key text primary key,
           fails int not null default 0,
           last_fail timestamptz not null default now()
         )`,
      );
      await query("alter table login_attempts enable row level security");
    })().catch((error) => {
      ready = undefined;
      throw error;
    });
  }
  return ready;
}

function secret() {
  return createHmac("sha256", "shis-human-check")
    .update(`${process.env.DATABASE_URL || ""}|${process.env.STAFF_PASSWORD || "shispass"}`)
    .digest();
}

function sign(text) {
  return createHmac("sha256", secret()).update(text).digest("hex");
}

function newCheck() {
  const a = randomInt(2, 10);
  const b = randomInt(2, 10);
  const expires = Date.now() + CHECK_MS;
  const base = `${expires}.${a}.${b}`;
  return { question: `What is ${a} + ${b}?`, token: `${base}.${sign(base)}` };
}

function checkPassed(answer, token) {
  const [expires, a, b, mac] = String(token || "").split(".");
  if (!expires || !a || !b || !mac || Number(expires) < Date.now()) return false;
  const expected = Buffer.from(sign(`${expires}.${a}.${b}`));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  return Number(String(answer || "").trim()) === Number(a) + Number(b);
}

/**
 * Call before looking at a password. Returns { key } when the try may go ahead,
 * or { status, body } to send straight back. If the database cannot be reached
 * the check steps aside so a real person is never locked out by an outage.
 */
export async function gate(scope, req, answer, token) {
  const place = String(req.headers["x-client-ip"] || "unknown").slice(0, 64);
  const key = `${scope}:${place}`;
  try {
    await ensureTable();
    const found = await query("select fails, last_fail from login_attempts where key = $1", [key]);
    const row = found.rows[0];
    if (!row) return { key };
    const quiet = Date.now() - new Date(row.last_fail).getTime();
    if (row.fails >= LOCK_AFTER && quiet < LOCK_MS) {
      return { status: 429, body: { error: "Too many wrong tries. Please wait 5 minutes and try again." } };
    }
    if (quiet >= LOCK_MS) {
      await query("delete from login_attempts where key = $1", [key]);
      return { key };
    }
    if (row.fails >= FREE_TRIES && !checkPassed(answer, token)) {
      const check = newCheck();
      return {
        status: 200,
        body: {
          needCheck: true,
          question: check.question,
          token: check.token,
          wrongAnswer: Boolean(answer),
        },
      };
    }
    return { key };
  } catch (error) {
    console.error("[guard] steps aside:", error?.message || error);
    return { key: null };
  }
}

export async function failed(key) {
  if (!key) return;
  try {
    await query(
      `insert into login_attempts (key, fails, last_fail) values ($1, 1, now())
       on conflict (key) do update set fails = login_attempts.fails + 1, last_fail = now()`,
      [key],
    );
  } catch (error) {
    console.error("[guard] could not record a wrong try:", error?.message || error);
  }
}

export async function passed(key) {
  if (!key) return;
  try {
    await query("delete from login_attempts where key = $1 and fails > 0", [key]);
  } catch {
    // Not worth failing a good login over.
  }
}
