import { scryptSync, timingSafeEqual } from "node:crypto";

// The staff name and password come from the server's settings (STAFF_NAME and
// STAFF_PASSWORD in Vercel). Until those are set, the desk falls back to a
// built-in sample login. Only a one-way hash of that sample password is kept
// here, so the password itself is not written in the code.
const FALLBACK_NAME = "admin";
const FALLBACK_SALT = "shis-staff-v1";
const FALLBACK_HASH = "8c3f93d14cf15df94441f63c78e1082a649ce01b177dba5bcd76944fa629af3f";

function same(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** True when the name and password open the medical desk. */
export function staffCredentialsOk(name, password, env = process.env) {
  const expectedName = env.STAFF_NAME || FALLBACK_NAME;
  if (!same(String(name || "").trim(), expectedName)) return false;
  if (env.STAFF_PASSWORD) return same(String(password || ""), env.STAFF_PASSWORD);
  const hashed = scryptSync(String(password || ""), FALLBACK_SALT, 32).toString("hex");
  return same(hashed, FALLBACK_HASH);
}

/** True when the server has its own staff login set, not the sample one. */
export function staffLoginConfigured(env = process.env) {
  return Boolean(env.STAFF_NAME && env.STAFF_PASSWORD);
}

/** A server-only value for signing tokens. It never contains the sample password. */
export function staffSecretSeed(env = process.env) {
  return `${env.DATABASE_URL || ""}|${env.STAFF_NAME || FALLBACK_NAME}|${env.STAFF_PASSWORD || FALLBACK_HASH}`;
}
