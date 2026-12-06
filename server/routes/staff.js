import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { failed, gate, passed } from "../guard.js";
import { makeStaffToken } from "../staff-token.js";

export const staffRouter = Router();

function same(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

staffRouter.post("/login", async (req, res) => {
  const name = String(req.body?.name || "").trim();
  const password = String(req.body?.password || "");
  const gated = await gate("staff", req, req.body?.answer, req.body?.token);
  if (gated.status) {
    res.status(gated.status).json(gated.body);
    return;
  }
  const expectedName = process.env.STAFF_NAME || "admin";
  const expectedPassword = process.env.STAFF_PASSWORD || "shispass";
  if (!same(name, expectedName) || !same(password, expectedPassword)) {
    await failed(gated.key);
    res.status(401).json({ error: "That name and password do not open the medical room." });
    return;
  }
  await passed(gated.key);
  res.json({ ok: true, token: makeStaffToken() });
});
