import { spawn } from "node:child_process";
import { join } from "node:path";
import { mergeAppEnv, readAppEnv, projectRoot } from "./with-app-env.mjs";

const root = projectRoot();
const env = mergeAppEnv(readAppEnv(root), process.env);
const viteBin = join(root, "node_modules", "vite", "bin", "vite.js");

const child = spawn(process.execPath, [viteBin, "build"], {
  cwd: root,
  env,
  stdio: "inherit",
});

child.on("error", (error) => {
  console.error("[publish-build]", error?.message || error);
  process.exit(1);
});

child.on("exit", (code) => {
  process.exit(code ?? 1);
});
