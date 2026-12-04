import type { Json } from "./normalize";

/**
 * Numbers match when |a − b| ≤ abs + rel · max(|a|, |b|).
 * The port should do the same maths, so the default is tight; loosen it per case only with a reason.
 */
export interface Tolerance {
  rel: number;
  abs: number;
}
export const DEFAULT_TOLERANCE: Tolerance = { rel: 1e-9, abs: 1e-12 };

export interface Mismatch {
  path: string;
  expected: Json | undefined;
  actual: Json | undefined;
}

const isObj = (v: Json | undefined): v is { [k: string]: Json } => v !== null && typeof v === "object" && !Array.isArray(v);

/** Every difference between actual and expected, up to `limit` of them. */
export function diff(actual: Json, expected: Json, tol: Tolerance = DEFAULT_TOLERANCE, limit = 25): Mismatch[] {
  const out: Mismatch[] = [];
  const walk = (a: Json | undefined, e: Json | undefined, path: string) => {
    if (out.length >= limit) return;
    if (typeof a === "number" && typeof e === "number") {
      if (Math.abs(a - e) > tol.abs + tol.rel * Math.max(Math.abs(a), Math.abs(e))) out.push({ path, expected: e, actual: a });
      return;
    }
    if (Array.isArray(a) && Array.isArray(e)) {
      if (a.length !== e.length) out.push({ path: `${path}.length`, expected: e.length, actual: a.length });
      for (let i = 0; i < Math.min(a.length, e.length); i++) walk(a[i], e[i], `${path}[${i}]`);
      return;
    }
    if (isObj(a) && isObj(e)) {
      for (const k of new Set([...Object.keys(e), ...Object.keys(a)])) walk(a[k], e[k], path ? `${path}.${k}` : k);
      return;
    }
    if (a !== e && JSON.stringify(a) !== JSON.stringify(e)) out.push({ path: path || "(root)", expected: e, actual: a });
  };
  walk(actual, expected, "");
  return out;
}

export function formatMismatches(ms: Mismatch[]): string {
  const short = (v: Json | undefined) => (v === undefined ? "(missing)" : JSON.stringify(v).slice(0, 120));
  return ms.map((m) => `  ${m.path}: expected ${short(m.expected)}, got ${short(m.actual)}`).join("\n");
}
