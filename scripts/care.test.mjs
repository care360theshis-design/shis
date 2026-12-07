import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { encryptPayload, makeVapidKeys, vapidHeader } from "../server/push.js";
import { bmiAtZ, bmiForAge, dewormingStatus, vaccineSchedule } from "../server/care-logic.js";

test("push encryption matches the RFC 8291 worked example", () => {
  const ephemeral = crypto.createECDH("prime256v1");
  ephemeral.setPrivateKey(Buffer.from("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", "base64url"));
  const body = encryptPayload(
    "When I grow up, I want to be a watermelon",
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
    "BTBZMqHH6r4Tts7J_aSIgg",
    Buffer.from("DGv6ra1nlYgDCS1FRnbzlw", "base64url"),
    ephemeral,
  );
  assert.equal(
    body.toString("base64url"),
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
  );
});

test("VAPID header is a verifiable ES256 token for the push service", () => {
  const keys = makeVapidKeys();
  const header = vapidHeader("https://fcm.googleapis.com/fcm/send/abc", keys);
  const [, token, key] = header.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(key, keys.publicKey);
  const [h, c, sig] = token.split(".");
  const claims = JSON.parse(Buffer.from(c, "base64url"));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  const raw = Buffer.from(keys.publicKey, "base64url");
  const publicKey = crypto.createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") } });
  assert.ok(crypto.verify("sha256", Buffer.from(`${h}.${c}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url")));
});

test("WHO BMI-for-age matches the published table", () => {
  // WHO 2007, girls 10 years: +2 SD = 22.6, median = 16.6. Boys 15 years: median 19.8.
  assert.equal(bmiAtZ("girl", 120, 2).toFixed(1), "22.6");
  assert.equal(bmiAtZ("girl", 120, 0).toFixed(1), "16.6");
  assert.equal(bmiAtZ("boy", 180, 0).toFixed(1), "19.8");
  assert.equal(bmiForAge("boy", "2014-01-01", "2024-01-01", 140, 32.8).band, "normal");
  assert.equal(bmiForAge("girl", "2014-01-01", "2024-01-01", 140, 46).band, "obese");
  assert.equal(bmiForAge("girl", "2014-01-01", "2024-01-01", 140, 25.5).band, "thin");
});

test("vaccine engine: due, overdue, gap after the first dose, and catch-up wording", () => {
  const today = new Date("2025-01-01");
  const plan = vaccineSchedule("2015-03-10", [{ vaccine: "HPV", dose: 1, given_on: "2024-11-01" }], today);
  const row = (v, d) => plan.rows.find((r) => r.vaccine === v && r.dose === d);
  assert.equal(row("DPT", 5).status, "check_card");
  assert.equal(row("HPV", 1).status, "given");
  assert.equal(row("HPV", 2).dueOn, "2025-05-01");
  assert.equal(row("HPV", 2).status, "upcoming");
  assert.equal(row("Td / Tdap", 1).dueOn, "2025-03-10");
  assert.equal(row("MR / MMR", 1).status, "check_card");
  assert.equal(plan.next.vaccine, "Td / Tdap");
  assert.equal(vaccineSchedule("2018-06-01", [], today).rows.find((r) => r.vaccine === "DPT").status, "overdue");
  assert.equal(vaccineSchedule("2019-06-01", [], today).rows.find((r) => r.vaccine === "DPT").status, "due");
  const young = vaccineSchedule("2020-06-01", [], today);
  assert.equal(young.rows.find((r) => r.vaccine === "DPT").status, "upcoming");
});

test("deworming: rounds on 10 Feb and 10 Aug, a dose from a month before counts", () => {
  const today = new Date(2026, 8, 1); // 1 Sep 2026
  const none = dewormingStatus([], today);
  assert.equal(none.lastRound, "2026-08-10");
  assert.equal(none.nextRound, "2027-02-10");
  assert.equal(none.coveredThisRound, false);
  assert.equal(none.last, null);
  const early = dewormingStatus([{ given_on: "2026-07-15" }, { given_on: "2026-02-10" }], today);
  assert.equal(early.coveredThisRound, true);
  assert.equal(early.last, "2026-07-15");
  assert.deepEqual(early.doses, ["2026-07-15", "2026-02-10"]);
  const old = dewormingStatus([{ given_on: "2026-02-10" }], today);
  assert.equal(old.coveredThisRound, false);
  const january = dewormingStatus([], new Date(2027, 0, 5));
  assert.equal(january.lastRound, "2026-08-10");
  assert.equal(january.nextRound, "2027-02-10");
});
