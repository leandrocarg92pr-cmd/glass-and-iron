// Diagnostic grading (legacy ui.js: grade, bandText). Colour and rule text come from the same bands,
// so they cannot disagree. Order of severity: rainbow > black > red > yellow > green > blue; info is not graded.

export const DIAG_CODES = ["rainbow", "black", "red", "yellow", "green", "blue"] as const;
export type DiagCode = (typeof DIAG_CODES)[number];
export type DiagLevel = DiagCode | "info";

/** Fixed-decimal display; "—" for missing or non-finite values (legacy fx). */
export const fx = (v: number | null | undefined, d = 2): string => (v == null || !isFinite(v) ? "—" : v.toFixed(d));

/**
 * Grade a value against [blue, green, yellow] limits.
 * @param hi true when lower is better (v ≤ limit passes); false when higher is better
 * @param black absolute maximum: beyond it the code is black
 */
export function grade(v: unknown, b: readonly number[], hi = true, black?: number | null): DiagCode {
  if (typeof v !== "number" || !isFinite(v)) return "rainbow";
  const le = (x: number, y: number) => (hi ? x <= y : x >= y);
  if (black != null && !le(v, black)) return "black";
  return le(v, b[0]) ? "blue" : le(v, b[1]) ? "green" : le(v, b[2]) ? "yellow" : "red";
}

/** The rule text shown beside a check, built from the same bands as grade(). */
export function bandText(b: readonly number[], u?: string, hi = true, black?: number | null, tr: (s: string) => string = (s) => s): string {
  const n = (v: number) => (Math.abs(v) >= 100 ? fx(v, 0) : +(+v).toPrecision(3)) + (u || "");
  const op = hi ? "≤" : "≥", past = hi ? ">" : "<";
  return [
    `${tr("Blue")} ${op} ${n(b[0])}`,
    `${tr("Green")} ${op} ${n(b[1])}`,
    `${tr("Yellow")} ${op} ${n(b[2])}`,
    black != null ? (black === b[2] ? null : `${tr("Red")} ${op} ${n(black)}`) : `${tr("Red")} ${past} ${n(b[2])}`,
    ...(black != null ? [`${tr("Black")} ${past} ${n(black)}`] : []),
  ]
    .filter(Boolean)
    .join(" · ");
}
