// Number formatting shared by the result views (legacy ui.js SI, fx, sci, pF).
import { fx } from "@/lib/domain/grade";
import { SI } from "@/lib/domain/pipeline";
export { fx, SI };

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** 2.7×10⁵ style, two significant digits; "—" when not positive. */
export function sci(v: number): string {
  if (!isFinite(v) || v <= 0) return "—";
  const e = Math.floor(Math.log10(v)), m = v / 10 ** e;
  return `${+m.toPrecision(2)}×10${String(e).replace(/./g, (c) => SUP["0123456789".indexOf(c)] || "⁻")}`;
}
export const pF = (v: number) => fx(v * 1e12, Math.abs(v) < 1e-11 ? 2 : 0) + " pF";
// Response corners, with the open-ended forms the engine uses outside its 1 Hz – 2 MHz grid.
type Hz = number | null | undefined;
export const fLow = (f: Hz) => (f ? SI(f, "Hz") : "< 1 Hz");
export const fHigh = (f: Hz) => (f ? SI(f, "Hz") : "> 2 MHz");
/** "f_L / f_H" pair. */
export const corners = (a: Hz, b: Hz) => `${fLow(a)} / ${fHigh(b)}`;
/** Stable id for a card title (legacy slug): keys the open/closed state. */
export const slug = (t: string) => t.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 40);
