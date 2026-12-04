"use client";
import type { ReactNode } from "react";
import { ToggleTitle, useClosed } from "../primitives/panels";
import { T } from "../text";

/** A top-level section (legacy .sec): a large toggled heading, a lead line, then its content. */
export function Section({ id, title, lead, children }: { id: string; title: string; lead: string; children: ReactNode }) {
  const [closed, toggle] = useClosed("sec-" + id);
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-16 not-first:border-t not-first:border-rule">
      <header className="px-page pt-[clamp(26px,3.4vw,44px)]">
        <h2 id={`${id}-h`} className="text-[clamp(24px,2.6vw,32px)] leading-[1.1] font-semibold tracking-[-.01em]">
          <ToggleTitle title={title} closed={closed} onToggle={toggle} className="gap-1.5" chevron="w-4 text-[.6em]" />
        </h2>
        {!closed && <p className="mt-1.5 max-w-[72ch] text-mute"><T>{lead}</T></p>}
      </header>
      {!closed && <div className="px-page py-band">{children}</div>}
    </section>
  );
}

/** A group of result cards inside a section (legacy .subgrp), laid out in an auto-fit grid. */
export function CardGroup({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const [closed, toggle] = useClosed(id);
  return (
    <div className="not-first:mt-[26px]">
      <h3 className="mt-2 mb-2.5 text-[15px] font-semibold text-mute">
        <ToggleTitle title={title} closed={closed} onToggle={toggle} />
      </h3>
      {!closed && <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,440px),1fr))] gap-3.5">{children}</div>}
    </div>
  );
}
