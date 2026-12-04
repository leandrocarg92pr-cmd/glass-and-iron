// X_Y subscripts (legacy SUBRE): one rule for the DOM text and the canvas labels.
export const SUBRE = /(^|[^A-Za-z0-9])([A-Za-zΑ-Ωα-ωµ][′']?)_([A-Za-z0-9]+(?:,[A-Za-z0-9]+)*)/g;

/** Split text into [piece, isSubscript] runs; empty pieces dropped. */
export function segs(t: string): [string, boolean][] {
  const out: [string, boolean][] = [];
  let last = 0, m: RegExpExecArray | null;
  SUBRE.lastIndex = 0;
  while ((m = SUBRE.exec(t))) {
    const st = m.index + m[1].length + m[2].length;
    out.push([t.slice(last, st), false], [m[3], true]);
    last = st + 1 + m[3].length;
  }
  out.push([t.slice(last), false]);
  return out.filter((s) => s[0]);
}
