import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Json } from "./normalize";

export const FIXTURE_DIR = fileURLToPath(new URL("./fixtures/", import.meta.url));

export type Group = Record<string, Json>;

/** Written at capture beside the fixtures; not a group of cases. */
export const META_FILE = "_meta.json";
export interface Meta {
  legacySha256: string;
  capturedOn: string;
  node: string;
}

export function readFixtures(): Record<string, Group> {
  if (!existsSync(FIXTURE_DIR)) return {};
  const out: Record<string, Group> = {};
  for (const f of readdirSync(FIXTURE_DIR).filter((f) => f.endsWith(".json") && f !== META_FILE))
    out[f.replace(/\.json$/, "")] = JSON.parse(readFileSync(FIXTURE_DIR + f, "utf8"));
  return out;
}

/** One case per line, so a changed baseline shows up as a readable diff. */
export function writeFixtures(groups: Record<string, Group>): void {
  mkdirSync(FIXTURE_DIR, { recursive: true });
  for (const [g, entries] of Object.entries(groups)) {
    const lines = Object.keys(entries).sort().map((id) => `${JSON.stringify(id)}: ${JSON.stringify(entries[id])}`);
    writeFileSync(`${FIXTURE_DIR}${g}.json`, `{\n${lines.join(",\n")}\n}\n`);
  }
}

export function readMeta(): Meta | null {
  return existsSync(FIXTURE_DIR + META_FILE) ? JSON.parse(readFileSync(FIXTURE_DIR + META_FILE, "utf8")) : null;
}

export function writeMeta(meta: Meta): void {
  mkdirSync(FIXTURE_DIR, { recursive: true });
  writeFileSync(FIXTURE_DIR + META_FILE, `${JSON.stringify(meta, null, 2)}\n`);
}
