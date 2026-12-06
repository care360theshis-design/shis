import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

function applyDatabaseUrl() {
  const current = process.env.DATABASE_URL || "";
  if (current.includes("supabase")) return;
  const candidates = [join(process.cwd(), ".env"), "/workspace/.env"];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 1) continue;
      if (trimmed.slice(0, eq).trim() !== "DATABASE_URL") continue;
      process.env.DATABASE_URL = trimmed.slice(eq + 1).trim();
      return;
    }
  }
}

export async function readLocalApi(path: string, init?: RequestInit) {
  applyDatabaseUrl();
  const { callApi } = await import("../../../server/invoke.js");
  return callApi(path, init);
}
