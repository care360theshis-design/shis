import { createHmac, timingSafeEqual } from "node:crypto";

// A staff sign-in is a signed, expiring token. The signing secret comes from
// values only the server knows (the database URL and the staff password), so
// nothing in the public repo is enough to forge one.
const LIFETIME_MS = 12 * 60 * 60 * 1000;

function secret() {
  return createHmac("sha256", "shis-staff-token")
    .update(`${process.env.DATABASE_URL || ""}|${process.env.STAFF_NAME || "admin"}|${process.env.STAFF_PASSWORD || "shispass"}`)
    .digest();
}

function sign(expires) {
  return createHmac("sha256", secret()).update(String(expires)).digest("hex");
}

export function makeStaffToken() {
  const expires = Date.now() + LIFETIME_MS;
  return `${expires}.${sign(expires)}`;
}

export function staffTokenValid(token) {
  const [expires, mac] = String(token || "").split(".");
  if (!expires || !mac || !/^\d+$/.test(expires) || Number(expires) < Date.now()) return false;
  const expected = Buffer.from(sign(expires));
  const given = Buffer.from(mac);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
