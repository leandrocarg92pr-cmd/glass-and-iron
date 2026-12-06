// pnpm baseline:capture: runs the baseline suite with UPDATE_BASELINE=1 on any OS (cmd.exe has no `VAR=1 cmd`).
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const vitest = join(dirname(createRequire(import.meta.url).resolve("vitest/package.json")), "vitest.mjs");
const r = spawnSync(process.execPath, [vitest, "run", "tests/baseline", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, UPDATE_BASELINE: "1" },
});
process.exit(r.status ?? 1);
