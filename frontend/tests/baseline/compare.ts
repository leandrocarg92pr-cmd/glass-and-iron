import type { Json } from "./normalize";

/**
 * Numbers match when |a − b| ≤ abs + rel · max(|a|, |b|) + scaleRel · scale,
 * where scale is the largest magnitude among the numbers of the array or object the value sits in
 * (so a value near zero is judged against its neighbours, not against itself).
 * The port should do the same maths, so the default is tight and scaleRel is off; loosen a case only with a
 * comment giving the measured maximum difference and the reason (see README.md).
 */
export interface Tolerance {
  rel: number;
  abs: number;
  scaleRel?: number;
  /** a rule that depends on the value: returns overrides for one number (by its path and expected value), or nothing */
  at?: (path: string, expected: number) => Partial<Pick<Tolerance, "rel" | "abs">> | undefined;
}
export const DEFAULT_TOLERANCE: Tolerance = { rel: 1e-9, abs: 1e-12 };

/** The default with a case's overrides applied. */
export const tolerance = (o?: Partial<Tolerance>): Tolerance => ({ ...DEFAULT_TOLERANCE, ...o });

export interface Mismatch {
  path: string;
  expected: Json | undefined;
  actual: Json | undefined;
}

const isObj = (v: Json | undefined): v is { [k: string]: Json } => v !== null && typeof v === "object" && !Array.isArray(v);

/** Every difference between actual and expected, up to `limit` of them. */
export function diff(actual: Json, expected: Json, tol: Tolerance = DEFAULT_TOLERANCE, limit = 25): Mismatch[] {
  const out: Mismatch[] = [];
  const sr = tol.scaleRel ?? 0;
  /** largest magnitude among the direct numeric members of both containers (only needed when scaleRel is on) */
  const scaleOf = (...cs: Json[][]) => {
    let m = 0;
    if (sr > 0) for (const c of cs) for (const v of c) if (typeof v === "number" && Number.isFinite(v)) m = Math.max(m, Math.abs(v));
    return m;
  };
  const walk = (a: Json | undefined, e: Json | undefined, path: string, scale: number) => {
    if (out.length >= limit) return;
    if (typeof a === "number" && typeof e === "number") {
      const t = { ...tol, ...tol.at?.(path, e) };
      if (Math.abs(a - e) > t.abs + t.rel * Math.max(Math.abs(a), Math.abs(e)) + sr * scale) out.push({ path, expected: e, actual: a });
      return;
    }
    if (Array.isArray(a) && Array.isArray(e)) {
      if (a.length !== e.length) out.push({ path: `${path}.length`, expected: e.length, actual: a.length });
      const sc = scaleOf(a, e);
      for (let i = 0; i < Math.min(a.length, e.length); i++) walk(a[i], e[i], `${path}[${i}]`, sc);
      return;
    }
    if (isObj(a) && isObj(e)) {
      const sc = scaleOf(Object.values(a), Object.values(e));
      for (const k of new Set([...Object.keys(e), ...Object.keys(a)])) walk(a[k], e[k], path ? `${path}.${k}` : k, sc);
      return;
    }
    if (a !== e && JSON.stringify(a) !== JSON.stringify(e)) out.push({ path: path || "(root)", expected: e, actual: a });
  };
  walk(actual, expected, "", 0);
  return out;
}

export function formatMismatches(ms: Mismatch[]): string {
  const short = (v: Json | undefined) => (v === undefined ? "(missing)" : JSON.stringify(v).slice(0, 120));
  return ms.map((m) => `  ${m.path}: expected ${short(m.expected)}, got ${short(m.actual)}`).join("\n");
}
