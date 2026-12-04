"use client";
// Cards in Core and windings: the winding window with its MMF profile, and the windings table.
import { useMemo } from "react";
import { windowChart, WCOL } from "@/lib/view/charts";
import { fx, SI } from "@/lib/view/format";
import { Chart, Legend } from "../primitives/chart";
import { Note, ResTable, ResultCard } from "../primitives/panels";
import type { CardProps } from "./types";

export function WindingWindowCard({ out: { r } }: CardProps) {
  const opts = useMemo(() => windowChart(r), [r]), g = r.geo, mm = (v: number, d: number) => fx(v * 1e3, d);
  const fill = g.type === "EI"
    ? `Build ${mm(r.b.build, 1)} mm of ${mm(g.w, 1)} mm window (${fx((100 * r.b.build) / g.w, 0)} %)`
    : `Build ${mm(r.b.build, 1)} mm; hole left ${mm(g.ID - 2 * r.b.build, 1)} mm of ${mm(g.ID, 0)} mm`;
  return (
    <ResultCard title="Winding window and MMF">
      <Chart tall opts={opts} label="Winding layers drawn to scale with the ampere-turn profile" />
      <Legend items={[...r.W.map((w, i) => [WCOL[i % 6], w.id] as const), ["--ink", "MMF at full load (A·t)"]]} />
      <Note>{`${fill}. Bar height = how full each layer is.`}</Note>
    </ResultCard>
  );
}

export function WindingsTableCard({ out: { r } }: CardProps) {
  const wire = (id: string) => r.W.find((w) => w.id === id)?.d;
  return (
    <ResultCard title="Windings">
      <ResTable
        head={["Id", "N", "V rms", "I ac", "I dc", "Sec / layers", "Wire", "R dc", r.isOPT ? "R ac/R dc 1 kHz" : "R ac/R dc", "J A/mm²", "Loss"]}
        rows={r.rows.map((x) => [x.id, x.N, fx(x.V, 1), SI(x.Iac, "A"), SI(x.Idc, "A"), `${x.sections} / ${x.layers}`, `${wire(x.id)} mm (${fx(x.awg, 0)} AWG)`, SI(x.Rdc, "Ω"), fx(x.Rac / x.Rdc, 3), fx(x.J, 2), SI(x.P, "W")])}
      />
    </ResultCard>
  );
}
