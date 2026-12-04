"use client";
import type { DiagLevel } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { useT } from "../text";

export const DIAG_ICON: Record<DiagLevel, string> = { blue: "✓", green: "✓", yellow: "!", red: "✕", black: "⚠", rainbow: "?", info: "i" };
export const DIAG_NAME: Record<DiagLevel, string> = {
  rainbow: "Rainbow: nonsensical, an input or a result that cannot be physical",
  black: "Black: hazard, an absolute maximum broken",
  red: "Red: significantly under spec",
  yellow: "Yellow: acceptable, under spec",
  green: "Green: fine, near the limit",
  blue: "Blue: fine, room to spare",
  info: "Info: not graded, a value to know (such as the hi-pot test voltage)",
};

/** The coloured round mark of a diagnostic level, named for screen readers. */
export function DiagIcon({ lvl, small }: { lvl: DiagLevel; small?: boolean }) {
  const t = useT();
  return (
    <span className={`dg-${lvl}`}>
      <span role="img" aria-label={t(DIAG_NAME[lvl])} title={t(DIAG_NAME[lvl])} className={cn("dgi", small && "size-[18px]! text-[11px]!")}>
        {DIAG_ICON[lvl]}
      </span>
    </span>
  );
}
