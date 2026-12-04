// Diagnostic level summaries shared by the Diagnostics card and the section bar.
import { DIAG_CODES, type DiagLevel, type Diagnostic } from "@/lib/domain";

/** The graded levels, worst first, that count as a problem (yellow and worse). */
export const PROBLEMS = DIAG_CODES.slice(0, DIAG_CODES.indexOf("yellow") + 1) as DiagLevel[];
export const isProblem = (l: DiagLevel) => PROBLEMS.includes(l);
export const severity = (l: DiagLevel) => (DIAG_CODES as readonly string[]).indexOf(l);

export function diagCounts(diag: readonly Diagnostic[]): Record<DiagLevel, number> {
  const n = { rainbow: 0, black: 0, red: 0, yellow: 0, green: 0, blue: 0, info: 0 } as Record<DiagLevel, number>;
  diag.forEach((d) => n[d.lvl]++);
  return n;
}
