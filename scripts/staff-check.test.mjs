import { test } from "node:test";
import assert from "node:assert/strict";
import { staffCredentialsOk, staffLoginConfigured, staffSecretSeed } from "../server/staff-check.js";

test("the sample staff login works when no login is set on the server", () => {
  assert.equal(staffCredentialsOk("admin", "shispass", {}), true);
  assert.equal(staffCredentialsOk(" admin ", "shispass", {}), true);
});

test("a wrong sample name or password is refused", () => {
  assert.equal(staffCredentialsOk("admin", "wrong", {}), false);
  assert.equal(staffCredentialsOk("nurse", "shispass", {}), false);
  assert.equal(staffCredentialsOk("", "", {}), false);
});

test("once the server has its own login, the sample login stops working", () => {
  const env = { STAFF_NAME: "nurse", STAFF_PASSWORD: "a-better-one" };
  assert.equal(staffCredentialsOk("nurse", "a-better-one", env), true);
  assert.equal(staffCredentialsOk("admin", "shispass", env), false);
  assert.equal(staffCredentialsOk("nurse", "shispass", env), false);
  assert.equal(staffLoginConfigured(env), true);
  assert.equal(staffLoginConfigured({}), false);
});

test("the signing seed never contains the sample password", () => {
  assert.equal(staffSecretSeed({}).includes("shispass"), false);
});
