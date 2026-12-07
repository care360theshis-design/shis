import { Router } from "express";
import { failed, gate, passed } from "../guard.js";
import { makeStaffToken } from "../staff-token.js";
import { staffCredentialsOk } from "../staff-check.js";

export const staffRouter = Router();

staffRouter.post("/login", async (req, res) => {
  const name = String(req.body?.name || "").trim();
  const password = String(req.body?.password || "");
  const gated = await gate("staff", req, req.body?.answer, req.body?.token, name);
  if (gated.status) {
    res.status(gated.status).json(gated.body);
    return;
  }
  if (!staffCredentialsOk(name, password)) {
    await failed(gated.key, gated.idKey);
    res.status(401).json({ error: "That name and password do not open the medical room." });
    return;
  }
  await passed(gated.key, gated.idKey);
  res.json({ ok: true, token: makeStaffToken() });
});
