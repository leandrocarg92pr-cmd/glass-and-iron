"use client";
import { Button } from "@/components/ui/button";
import type { DiagLevel, Diagnostic } from "@/lib/domain";
import { useOutcome } from "@/lib/store/session";
import { cn } from "@/lib/utils";
import { diagCounts, PROBLEMS } from "@/lib/view/diag";
import { T, useT } from "../text";

const SECTIONS = [
  ["design", "Design criteria"],
  ["construction", "Core and windings"],
  ["analysis", "Analysis"],
] as const;

const TONE = {
  rainbow: "border-2 border-transparent [background:linear-gradient(var(--bg),var(--bg))_padding-box,conic-gradient(#e33,#f90,#fd0,#3c5,#29f,#83f,#e3c,#e33)_border-box]",
  black: "border-[#111] bg-[#111] text-[#ffd84d]",
  red: "border-[#d03b2f] text-rdt",
  yellow: "border-[#d98e04] text-yet",
  ok: "text-okt",
};

/** The Diagnostics button's summary: counts of each problem level, worst first, and the worst one's tone. */
const MARK = { rainbow: "🌈", black: "⚠", red: "✕", yellow: "!" } as Record<DiagLevel, string>;
function diagSummary(diag: readonly Diagnostic[]) {
  const n = diagCounts(diag), found = PROBLEMS.filter((l) => n[l]);
  return { parts: found.map((l) => `${n[l]} ${MARK[l]}`), tone: (found[0] ?? "ok") as keyof typeof TONE };
}

/** The sticky section bar: section links, the Diagnostics summary button and Settings. */
export function SectionNav({ onSettings }: { onSettings: () => void }) {
  const t = useT(), diag = useOutcome()?.diag ?? [];
  const { parts, tone } = diagSummary(diag);
  const pill = "h-10 flex-none rounded-full";
  return (
    <nav aria-label={t("Sections")} className="sticky top-0 z-20 flex gap-1.5 overflow-x-auto border-b border-rule bg-bg px-page py-2 shadow-[0_6px_12px_-10px_rgba(0,0,0,.25)]">
      {SECTIONS.map(([id, label]) => (
        <Button key={id} variant="outline" className={cn(pill, "bg-panel px-4")} render={<a href={`#${id}`} />} nativeButton={false}>
          <T>{label}</T>
        </Button>
      ))}
      <span className="flex-1" />
      <Button variant="outline" className={cn(pill, TONE[tone])} render={<a href="#diagnostics" />} nativeButton={false}>
        {parts.length ? `${t("Diagnostics")}: ${parts.join(" · ")}` : `${t("Diagnostics")} ✓`}
      </Button>
      <Button variant="outline" className={pill} aria-haspopup="dialog" onClick={onSettings}><T>Settings</T></Button>
    </nav>
  );
}
