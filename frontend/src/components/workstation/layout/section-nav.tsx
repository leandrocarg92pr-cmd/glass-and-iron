"use client";
import { useEffect, useState } from "react";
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
const IDS = SECTIONS.map(([id]) => id);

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

/** The section being read: the last one whose top has passed a line just under the sticky bar (the last section
 *  once the page is scrolled to the end). Checked once per frame while scrolling. */
function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let cur: string | null = null;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && (end || el.getBoundingClientRect().top <= 120)) cur = id;
      }
      setActive(cur);
    };
    const onScroll = () => (frame ||= requestAnimationFrame(update));
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ids]);
  return active;
}

/** The sticky section bar: section links, the Diagnostics summary button and Settings. */
export function SectionNav({ onSettings }: { onSettings: () => void }) {
  const t = useT(), diag = useOutcome()?.diag ?? [];
  const { parts, tone } = diagSummary(diag);
  const pill = "h-10 flex-none rounded-full", active = useActiveSection(IDS);
  return (
    <nav aria-label={t("Sections")} className="sticky top-0 z-20 flex gap-1.5 overflow-x-auto border-b border-rule bg-bg/85 px-page py-2 backdrop-blur-md">
      {SECTIONS.map(([id, label]) => (
        <Button key={id} variant={active === id ? "default" : "outline"} render={<a href={`#${id}`} aria-current={active === id ? "location" : undefined} />}
          nativeButton={false} className={cn(pill, "px-4")}>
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
