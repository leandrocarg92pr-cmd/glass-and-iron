"use client";
// Display text: translate (legacy TR / trNode) and draw X_Y as X with a subscript Y (legacy subNode).
import { Fragment, useCallback, type ReactNode } from "react";
import { translate } from "@/lib/i18n";
import { useSession } from "@/lib/store/session";
import { segs, SUBRE } from "@/lib/view/subs";

const USUB: Record<string, string> = { a: "ₐ", e: "ₑ", h: "ₕ", i: "ᵢ", j: "ⱼ", k: "ₖ", l: "ₗ", m: "ₘ", n: "ₙ", o: "ₒ", p: "ₚ", r: "ᵣ", s: "ₛ", t: "ₜ", u: "ᵤ", v: "ᵥ", x: "ₓ", "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉", ",": "," };

/** The translate function for the current language. */
export function useT() {
  const lang = useSession((s) => s.settings.lang);
  return useCallback((s: string) => translate(lang, s), [lang]);
}
export const useSubs = () => useSession((s) => s.settings.subs !== false);

/** Text with X_Y drawn as a subscript. */
export function subs(text: string, on = true): ReactNode {
  if (!on || !text.includes("_")) return text;
  return <span>{segs(text).map(([s, sub], i) => (sub ? <sub key={i} className="xs">{s}</sub> : <Fragment key={i}>{s}</Fragment>))}</span>;
}

/** Unicode subscripts, for <option> text where markup is not allowed. */
export const subsPlain = (t: string, on = true) =>
  !on ? t : t.replace(SUBRE, (a, pre, x, y: string) => ([...y].every((c) => USUB[c]) ? pre + x + [...y].map((c) => USUB[c]).join("") : a));

/** Translated text with subscripts. */
export function T({ children }: { children: string }) {
  const t = useT(), on = useSubs();
  return <>{subs(t(children), on)}</>;
}
