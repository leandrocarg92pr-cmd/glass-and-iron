// Turns an engine result into stable JSON data:
// functions are dropped, numbers are rounded to 12 significant digits, -0 becomes 0,
// and non-finite numbers become tagged strings ({ "$num": "NaN" | "Infinity" | "-Infinity" }) so JSON keeps them.

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

export const SIG_DIGITS = 12;

export function normalize(v: unknown): Json {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") {
    if (Number.isNaN(v)) return { $num: "NaN" };
    if (!Number.isFinite(v)) return { $num: v > 0 ? "Infinity" : "-Infinity" };
    if (v === 0) return 0;
    return Number(v.toPrecision(SIG_DIGITS));
  }
  if (typeof v === "boolean" || typeof v === "string") return v;
  if (typeof v === "bigint") return v.toString();
  if (typeof v === "function" || typeof v === "symbol") return null;
  if (ArrayBuffer.isView(v)) return Array.from(v as unknown as ArrayLike<number>, normalize);
  if (Array.isArray(v)) return v.map(normalize);
  if (v instanceof Map) return { $map: [...v.entries()].map(([k, x]) => [normalize(k), normalize(x)]) };
  if (v instanceof Set) return { $set: [...v].map(normalize) };
  const out: { [k: string]: Json } = {};
  for (const k of Object.keys(v as object).sort()) {
    const x = (v as Record<string, unknown>)[k];
    if (x === undefined || typeof x === "function" || typeof x === "symbol") continue;
    out[k] = normalize(x);
  }
  return out;
}
