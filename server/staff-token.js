import { createHmac, timingSafeEqual } from "node:crypto";
import { staffSecretSeed } from "./staff-check.js";

// A staff sign-in is a signed, expiring token. The signing secret comes from
// values only the server knows (the database URL and the staff password), so
// nothing in the public repo is enough to forge one.
//
// A demo token is the same, marked "demo-". It can look but never save, and the
// desk hides names, phones and photos for it.
const LIFETIME_MS = 12 * 60 * 60 * 1000;
const DEMO_LIFETIME_MS = 60 * 60 * 1000;

function secret() {
  return createHmac("sha256", "shis-staff-token").update(staffSecretSeed()).digest();
}

function sign(stamp) {
  return createHmac("sha256", secret()).update(String(stamp)).digest("hex");
}

export function makeStaffToken() {
  const expires = Date.now() + LIFETIME_MS;
  return `${expires}.${sign(expires)}`;
}

export function makeDemoToken() {
  const stamp = `demo-${Date.now() + DEMO_LIFETIME_MS}`;
  return `${stamp}.${sign(stamp)}`;
}

function read(token) {
  const [stamp, mac] = String(token || "").split(".");
  const match = /^(demo-)?(\d+)$/.exec(stamp || "");
  if (!match || !mac || Number(match[2]) < Date.now()) return null;
  const expected = Buffer.from(sign(stamp));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { demo: Boolean(match[1]) };
}

/** True for a staff token or a demo token that is still valid. */
export function staffTokenValid(token) {
  return read(token) !== null;
}

/** True only for a valid demo token. */
export function staffTokenIsDemo(token) {
  return read(token)?.demo === true;
}
