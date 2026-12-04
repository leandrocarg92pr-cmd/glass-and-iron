"use client";
// Panels and tables shared by the inputs and the result cards.
import type { ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { slug } from "@/lib/view/format";
import type { Text } from "@/lib/view/summary";
import { getStore, useSession } from "@/lib/store/session";
import { cn } from "@/lib/utils";
import { subs, T, useSubs, useT } from "../text";

const panel = "gap-0 rounded-[10px] border border-rule bg-panel py-0 ring-0";

/** Open/closed state, remembered with the other card states. */
export function useClosed(id: string) {
  const closed = useSession((s) => !!s.closed[id]);
  return [closed, () => getStore().setClosed(id, !closed)] as const;
}

/** The button inside a toggled heading: chevron and translated title. */
export function ToggleTitle({ title, closed, onToggle, className, chevron }: { title: string; closed: boolean; onToggle: () => void; className?: string; chevron?: string }) {
  return (
    <button type="button" aria-expanded={!closed} onClick={onToggle} className={cn("flex items-center gap-1 text-left", className)}>
      <span aria-hidden className={cn("w-3 flex-none text-mute", chevron)}>{closed ? "▸" : "▾"}</span>
      <T>{title}</T>
    </button>
  );
}

/** A result card (legacy .card). Its title collapses it; the state is remembered per card. */
export function ResultCard({ title, children }: { title: string; children: ReactNode }) {
  const id = slug(title), [closed, toggle] = useClosed(id);
  return (
    <Card data-cid={id} className={cn(panel, "p-3.5")}>
      <CardHeader className="px-0">
        <CardTitle className="text-[17px] font-semibold">
          <h3><ToggleTitle title={title} closed={closed} onToggle={toggle} /></h3>
        </CardTitle>
      </CardHeader>
      {!closed && <CardContent className="mt-2 px-0">{children}</CardContent>}
    </Card>
  );
}

/** A checkbox with its visible, translated label. */
export function CheckField({ label, checked, onChange, className }: { label: string; checked: boolean; onChange: (v: boolean) => void; className?: string }) {
  const t = useT();
  return (
    <label className={cn("flex items-center gap-2 text-sm", className)}>
      <Checkbox aria-label={t(label)} checked={checked} onCheckedChange={(c) => onChange(!!c)} />
      <T>{label}</T>
    </label>
  );
}

/** An input group (legacy details.box), open or closed by default. */
export function InputPanel({ title, defaultOpen = true, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <Collapsible defaultOpen={defaultOpen} render={<Card className={cn(panel, "mb-3")} />}>
      <h3>
        <CollapsibleTrigger className="group flex min-h-11 w-full cursor-pointer items-center justify-between px-3.5 py-3 text-left font-semibold">
          <T>{title}</T>
          <span aria-hidden className="text-mute group-data-[panel-open]:hidden">+</span>
          <span aria-hidden className="hidden text-mute group-data-[panel-open]:inline">–</span>
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

/** An explanatory note under a card; hidden by the "notes" setting. */
export function Note({ children, className }: { children: string; className?: string }) {
  const show = useSession((s) => s.settings.notes);
  return show ? <p className={cn("my-2 text-[13px] text-mute", className)}><T>{children}</T></p> : null;
}

const cellBase = "border-b border-rule px-1.5 py-[5px] text-right first:text-left first:whitespace-normal";
/** A results table (legacy table.res): first column left, figures right-aligned in mono. */
export function ResTable({ head, rows, wrap }: { head?: readonly string[]; rows: readonly (readonly (Text | number)[])[]; wrap?: boolean }) {
  const t = useT(), on = useSubs();
  // a Text array is translated piece by piece (legacy translated each sentence on its own)
  const cell = (c: Text | number) => subs((typeof c === "object" ? c : [String(c)]).map(t).join(""), on);
  return (
    <Table className="text-sm">
      {head && (
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {head.map((h, i) => <TableHead key={i} className={cn(cellBase, "h-auto font-medium text-mute")}><T>{h}</T></TableHead>)}
          </TableRow>
        </TableHeader>
      )}
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i} className="border-0 hover:bg-transparent">
            {r.map((c, j) => (
              <TableCell key={j} className={cn(cellBase, wrap ? "whitespace-normal" : j > 0 && "num")}>
                {cell(c)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** A labelled control inside a field grid. */
export function FieldLabel({ label, extra, children, full }: { label: string; extra?: ReactNode; children: ReactNode; full?: boolean }) {
  return (
    <label className={cn("flex flex-col gap-[3px] text-[13px] text-mute", full && "col-span-full")}>
      <span><T>{label}</T>{extra}</span>
      {children}
    </label>
  );
}

/** A two-column (or auto-fill) grid of fields inside an input panel. */
export function FieldGrid({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("grid gap-x-3 gap-y-2 px-3.5 pb-3.5 max-sm:grid-cols-1", wide ? "grid-cols-[repeat(auto-fill,minmax(250px,1fr))]" : "grid-cols-2")}>
      {children}
    </div>
  );
}

/** A note under an input panel; always shown (the notes setting covers result cards only, as before). */
export const Hint = ({ children }: { children: string }) => <p className="m-0 px-3.5 pb-3 text-[13px] text-mute"><T>{children}</T></p>;
