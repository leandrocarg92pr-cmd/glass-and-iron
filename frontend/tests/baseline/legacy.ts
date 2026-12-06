/* eslint-disable @typescript-eslint/no-implied-eval */
// Loads the legacy vanilla-JS sources from the repository root exactly as they are, with their globals
// injected explicitly instead of read from the page. Nothing here changes their behaviour.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { DomainModule, Engines, TubeEngine, TxEngine } from "./engines";

export const LEGACY_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const src = (file: string) => readFileSync(LEGACY_ROOT + file, "utf8");

/** The text between two markers of a legacy file; fails loudly if a marker moved. */
function slice(file: string, from: string, to: string): string {
  const s = src(file);
  const a = s.indexOf(from);
  const b = s.indexOf(to, a + from.length);
  if (a < 0 || b < 0) throw new Error(`legacy ${file}: markers not found (${from} … ${to})`);
  return s.slice(a, b);
}

/** The ui.js slices the cases use: the grading (fx, keyOf, grade, bandText) and the healing of saved designs. */
function uiSlices() {
  return {
    fxSrc: slice("ui.js", "const fx = ", "\nconst keyOf"),
    keyOfSrc: slice("ui.js", "const keyOf = ", "\nlet stores"),
    gradeSrc: slice("ui.js", "const DIAG_CODES = ", "\nfunction diagnostics("),
    healSrc: slice("ui.js", "let healed = [];", "\nlet proj = null;"),
  };
}

/**
 * SHA-256 of every legacy source text the cases read (engine.js, tube.js, templates.js and the four ui.js
 * slices), with CRLF turned into LF so Windows and Linux checkouts agree. Stored at capture in fixtures/_meta.json.
 */
export function legacySourceHash(): string {
  const h = createHash("sha256");
  const parts: [string, string][] = [
    ["engine.js", src("engine.js")],
    ["tube.js", src("tube.js")],
    ["templates.js", src("templates.js")],
    ...Object.entries(uiSlices()).map(([k, v]): [string, string] => [`ui.js:${k}`, v]),
  ];
  for (const [name, text] of parts) h.update(`${name}\n${text.replace(/\r\n/g, "\n")}\n`);
  return h.digest("hex");
}

export function loadLegacy(): Engines {
  const TUBE = new Function(`${src("tube.js")}\n;return TUBE;`)() as TubeEngine;
  // engine.js reads TUBE as a global (the cathode source impedance in respond()).
  const TX = new Function("TUBE", `${src("engine.js")}\n;return TX;`)(TUBE) as TxEngine;
  const T = new Function("TUBE", `${src("templates.js")}\n;return { MATERIALS, template, tubeDefault, CLASSICS };`)(TUBE);

  // ui.js: the diagnostic grading. TR is the translation hook; identity keeps the English text.
  const { fxSrc, keyOfSrc, gradeSrc, healSrc } = uiSlices();
  const G = new Function("TR", `${fxSrc}\n${keyOfSrc}\n${gradeSrc}\n;return { grade, bandText, keyOf };`)((s: string) => s);

  // ui.js: healing of saved designs (healStore, healAll, healProj) with its module-level `healed` list.
  const H = new Function("template", "TUBE", "MATERIALS",
    `${healSrc}\n;return { healStore, healProj, healed: () => healed, reset: () => { healed = []; } };`,
  )(T.template, TUBE, T.MATERIALS);

  const domain: DomainModule = {
    MATERIALS: T.MATERIALS,
    CLASSICS: T.CLASSICS,
    template: T.template,
    tubeDefault: T.tubeDefault,
    keyOf: G.keyOf,
    grade: G.grade,
    bandText: G.bandText,
    heal: (store, key) => {
      H.reset();
      const out = H.healStore(store, key);
      return { store: out, healed: [...H.healed()] };
    },
    healProj: H.healProj,
  };
  return { TX, TUBE, domain };
}
