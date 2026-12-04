"use client";
// Cards in Design criteria: the design hierarchy and the diagnostics.
import { useMemo, useState } from "react";
import { DIAG_CODES, type DiagLevel, type Diagnostic, type Project } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { diagCounts, isProblem, severity } from "@/lib/view/diag";
import { hierarchy } from "@/lib/view/summary";
import { DIAG_NAME, DiagIcon } from "../primitives/diag";
import { CheckField, Note, ResTable, ResultCard } from "../primitives/panels";
import { T, useT } from "../text";
import type { CardProps } from "./types";

export function HierarchyCard({ S, out, proj }: CardProps & { proj: Project }) {
  const { rows, note } = useMemo(() => hierarchy(S, out.r, out.pt, proj), [S, out, proj]);
  return (
    <ResultCard title="Design hierarchy">
      <ResTable rows={rows} wrap />
      {note && <Note>{note}</Note>}
    </ResultCard>
  );
}

function DiagRow({ d }: { d: Diagnostic }) {
  const cell = "border-b border-rule px-1.5 py-[5px] align-top";
  return (
    <tr className={`dg-${d.lvl}`}>
      <td className={cn(cell, "w-7")}><DiagIcon lvl={d.lvl} /></td>
      <th scope="row" className={cn(cell, "text-left font-normal")}>
        <T>{d.name}</T>
        {d.fix && isProblem(d.lvl) && <div className="text-[13px] text-mute"><T>{d.fix}</T></div>}
      </th>
      <td className={cn(cell, "num text-right")}><T>{d.val}</T></td>
      <td className={cn(cell, "text-right text-[13px] text-mute")}><T>{d.rule}</T></td>
    </tr>
  );
}

export function DiagnosticsCard({ diag }: { diag: readonly Diagnostic[] }) {
  const t = useT(), [onlyProblems, setOnlyProblems] = useState(false);
  const count = useMemo(() => diagCounts(diag), [diag]);
  const groups = useMemo(() => {
    const names = [...new Set(diag.map((d) => d.grp))];
    return names
      .map((grp) => ({ grp, rows: diag.filter((d) => d.grp === grp && (!onlyProblems || isProblem(d.lvl))).sort((a, b) => severity(a.lvl) - severity(b.lvl)) }))
      .filter((g) => g.rows.length);
  }, [diag, onlyProblems]);
  return (
    <ResultCard title="Diagnostics">
      <div id="diagnostics" className="scroll-mt-16">
        <div className="flex flex-wrap items-center gap-1.5 pb-2">
          {DIAG_CODES.map((c) => (
            <span key={c} className={cn(`dg-${c}`, "inline-flex items-center gap-1 rounded-full border border-rule py-[3px] pr-2.5 pl-1 text-[13px] font-semibold")}>
              <DiagIcon lvl={c} small /> {count[c]} {t(c[0].toUpperCase() + c.slice(1))}
            </span>
          ))}
          <CheckField className="ml-auto" label="Only show problems" checked={onlyProblems} onChange={setOnlyProblems} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            {groups.map(({ grp, rows }) => (
              <tbody key={grp}>
                <tr><th colSpan={4} scope="colgroup" className="border-b border-rule px-1.5 pt-3 pb-1 text-left font-semibold"><T>{grp}</T></th></tr>
                {rows.map((d, i) => <DiagRow key={i} d={d} />)}
              </tbody>
            ))}
            {!groups.length && <tbody><tr><td colSpan={4} className="px-1.5 py-[5px]"><T>No problems found.</T></td></tr></tbody>}
          </table>
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-[13px] text-mute">
          {([...DIAG_CODES].reverse() as DiagLevel[]).concat("info").map((c) => (
            <li key={c} className="inline-flex items-center gap-1"><DiagIcon lvl={c} small /> <T>{DIAG_NAME[c]}</T></li>
          ))}
        </ul>
        <Note>Rules of thumb from common practice (natural-convection transformers, class A insulation, audio and mains design guides). They flag where to look; a design can break a rule on purpose, such as a guitar transformer that saturates a little on the lowest notes.</Note>
      </div>
    </ResultCard>
  );
}
