/* eslint-disable @typescript-eslint/no-explicit-any */
// Repair of saved data (legacy ui.js: healStore, healAll, healProj). A saved design may be incomplete (older
// version, hand-edited or damaged file): what is missing is filled from the template, and the filled paths are listed.
import { TUBE } from "../engine/tube";
import { MATERIALS, template, type App, type Core, type Design, type Topo } from "./templates";

export interface Project {
  topo: Topo;
  cores: { OPT: Core; PT: Core };
}

/** The six case keys: OPT-SE-EI … PT-TOR. */
export const keyOf = (app: App, topo: Topo, core: Core): string => (app === "PT" ? `PT-${core}` : `OPT-${topo}-${core}`);

// Fields that ensureEl / ensureTube migrate by their absence: healing must leave them missing.
const HEAL_SKIP: Record<string, string[]> = {
  el: ["nMode", "fLt", "J", "fill", "dTmax", "leakCorr", "leakK", "rating", "duty", "od", "BacPct", "BpkPct"],
  mat: ["Blim", "hyst", "jaK", "jaC", "jaBR"],
  ei: ["ratio"],
  tube: ["Vg2ref", "gstep", "curves"],
};
const isObj = (v: unknown): v is Record<string, any> => v !== null && typeof v === "object" && !Array.isArray(v);

function healFill(dst: Record<string, any>, src: Record<string, any>, path: string, healed: string[]) {
  for (const k in src) {
    const at = path ? path + "." + k : k;
    if (dst[k] === undefined) {
      if ((HEAL_SKIP[path] || []).includes(k)) continue;
      dst[k] = JSON.parse(JSON.stringify(src[k]));
      healed.push(at);
    } else if (isObj(dst[k]) && isObj(src[k])) healFill(dst[k], src[k], at, healed);
  }
}

/** Fill a saved case in place from its template. Returns the same object and the paths that were filled. */
export function healStore(s: any, k: string, healed: string[] = []): { store: any; healed: string[] } {
  if (!isObj(s)) return { store: s, healed };
  const p = String(k).split("-");
  const app: App = s.app === "OPT" || s.app === "PT" ? s.app : p[0] === "PT" ? "PT" : "OPT";
  const topo: Topo = app === "PT" ? "SE" : s.topo === "SE" || s.topo === "PP" ? s.topo : p[1] === "PP" ? "PP" : "SE";
  const core: Core = s.core === "EI" || s.core === "TOR" ? s.core : p[p.length - 1] === "TOR" ? "TOR" : "EI";
  const t: any = template(app, topo, core), hadW = Array.isArray(s.W);
  if (s.matKey && MATERIALS[s.matKey]) t.mat = { ...MATERIALS[s.matKey] };
  if (t.tube && isObj(s.tube)) {
    const P = TUBE.PRESETS[s.tube.key];
    if (P) t.tube.model = { ...P };
    else if (isObj(s.tube.model)) delete t.tube.model;
    else if (s.tube.key !== undefined) s.tube.key = t.tube.key;
  }
  if (hadW && s.build === undefined) {
    s.build = s.W.map((w: any) => w.id).join(", ");
    healed.push("build");
  }
  healFill(s, t, "", healed);
  return { store: s, healed };
}

/** Heal every case of a saved set; returns the filled paths across all of them. */
export function healAll(all: Record<string, any>): string[] {
  const healed: string[] = [];
  Object.keys(all).forEach((k) => healStore(all[k], k, healed));
  return healed;
}

export function healProj(p: any, s: Design): Project {
  const d: Project = { topo: s.app === "OPT" ? s.topo : "SE", cores: { OPT: s.app === "OPT" ? s.core : "EI", PT: s.app === "PT" ? s.core : "EI" } };
  return isObj(p) ? { ...d, ...p, cores: { ...d.cores, ...(p.cores || {}) } } : d;
}
