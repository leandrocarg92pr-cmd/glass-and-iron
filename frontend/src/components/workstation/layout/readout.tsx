"use client";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { getStore, useComputed, useSession } from "@/lib/store/session";
import { cn } from "@/lib/utils";
import { readoutTiles } from "@/lib/view/summary";
import { T, useT } from "../text";

/** The headline figures under the header (8 / 4 / 2 columns by width), or a line to show them again. */
export function Readout() {
  const show = useSession((s) => s.settings.readout), { S, out } = useComputed();
  const r = out?.r ?? null, t = useT();
  const tiles = useMemo(() => (r ? readoutTiles(S, r) : null), [S, r]);
  if (!show)
    return (
      <p className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-b border-rule bg-panel px-page py-2 text-mute">
        <T>The readout strip is hidden.</T>
        <Button variant="outline" onClick={() => getStore().setSetting("readout", true)}><T>Show it</T></Button>
      </p>
    );
  return (
    <section aria-label={t("Headline figures")} aria-live="polite" className="grid grid-cols-2 border-b border-rule bg-panel min-[720px]:grid-cols-4 min-[1360px]:grid-cols-8">
      {tiles?.map(({ title, value, bad, rel }) => (
        <div key={title} className="-mb-px border-r border-b border-rule px-4 py-3">
          <b className={cn("num block truncate text-[clamp(20px,2.4vw,32px)] leading-[1.1] font-medium min-[1360px]:text-[clamp(20px,1.65vw,30px)]", bad && "text-acct")}>{value}</b>
          <span className="block text-[13px] text-mute"><T>{title}</T></span>
          {rel && <small className="mt-0.5 block text-[11.5px] leading-[1.3] text-mute"><T>{rel}</T></small>}
        </div>
      ))}
      {!tiles && <p className="col-span-full px-4 py-3 text-mute"><T>No figures: the design cannot be computed (see the message below the header)</T></p>}
    </section>
  );
}
