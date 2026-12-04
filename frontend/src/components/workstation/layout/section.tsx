"use client";
import type { ReactNode } from "react";
import { ToggleTitle, useClosed } from "../primitives/panels";
import { T } from "../text";

/** A top-level section (legacy .sec): a numbered, toggled heading and a lead line over its content. Sections
 *  alternate between the page background and a band, so each reads as its own stretch of the page. */
export function Section({ id, step, title, lead, children }: { id: string; step: number; title: string; lead: string; children: ReactNode }) {
  const [closed, toggle] = useClosed("sec-" + id);
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-14 border-rule not-first:border-t even:bg-band">
      <header className="px-page pt-[clamp(28px,4vw,52px)] pb-[clamp(16px,2vw,24px)]">
        <p aria-hidden className="num mb-1 text-xs font-semibold tracking-[.12em] text-acct">{String(step).padStart(2, "0")}</p>
        <h2 id={`${id}-h`} className="text-[clamp(24px,2.6vw,32px)] leading-[1.1] font-semibold tracking-[-.01em]">
          <ToggleTitle title={title} closed={closed} onToggle={toggle} className="gap-1.5" chevron="w-4 text-[.6em]" />
        </h2>
        {!closed && <p className="mt-2 max-w-[72ch] text-pretty text-mute"><T>{lead}</T></p>}
      </header>
      {!closed && <div className="px-page pb-[clamp(32px,4.5vw,60px)]">{children}</div>}
    </section>
  );
}

/** A group of result cards inside a section (legacy .subgrp): a heading with a rule running out to the edge, then
 *  the cards in an auto-fit grid. */
export function CardGroup({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const [closed, toggle] = useClosed(id);
  return (
    <div className="not-first:mt-10">
      <h3 className="mb-3 flex items-center gap-3 text-sm font-semibold tracking-[.06em] text-mute uppercase after:h-px after:flex-1 after:bg-rule">
        <ToggleTitle title={title} closed={closed} onToggle={toggle} />
      </h3>
      {!closed && <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,440px),1fr))] gap-3.5">{children}</div>}
    </div>
  );
}
