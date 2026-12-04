"use client";
// Cards in Analysis › Magnetics: B–H curve, permeability, inductance against gap, magnetic circuit.
import { useMemo } from "react";
import { getStore } from "@/lib/store/session";
import { bhAutoRange, bhChart, gapChart, permeabilityChart } from "@/lib/view/charts";
import { fx, SI } from "@/lib/view/format";
import { Chart, Legend } from "../primitives/chart";
import { Note, ResTable, ResultCard } from "../primitives/panels";
import { Seg } from "../primitives/seg";
import type { CardProps } from "./types";

export function BHCard({ S, out: { r } }: CardProps) {
  const mode = S.bh?.mode ?? "lin", Hset = S.bh?.H ?? 0;
  const opts = useMemo(() => bhChart(S, r, mode, Hset || bhAutoRange(S, r)), [S, r, mode, Hset]);
  const sp = r.split;
  return (
    <ResultCard title="B–H curve: vacuum and material parts">
      <div className="pb-2">
        <Seg label="H axis" value={mode} onChange={(v) => getStore().edit((s) => { s.bh = { mode: v, H: Hset }; }, true)} items={[["lin", "Linear ±H"], ["log", "Log H"]]} />
      </div>
      <Chart opts={opts} label="B, mu0 H and J versus H" />
      <Legend items={[["--acc", "B = μ₀H + J"], ["--c2", "J = μ₀M (material)"], ["--c6", "μ₀H (vacuum)"], ["--c5", "Swing at this signal"]]} />
      <ResTable rows={[
        ["Ampere-turns at peak if the core were vacuum", fx(sp.Fvac, 0) + " A·t"],
        ["Supplied by the material magnetization −M·l_c", fx(sp.Fmat, 0) + " A·t"],
        ["Net magnetizing MMF (core + gap)", fx(sp.Fnet, 1) + " A·t"],
        ["Material share of the flux at peak", fx((100 * sp.Jpk) / sp.Bpk, 3) + " %"],
      ]} />
    </ResultCard>
  );
}

export function PermeabilityCard({ S, out: { r } }: CardProps) {
  const opts = useMemo(() => permeabilityChart(S, r), [S, r]);
  return (
    <ResultCard title="Permeability">
      <Chart opts={opts} label="Relative permeability versus B" />
      <Legend items={[["--acc", "Amplitude μ = B/μ₀H"], ["--c2", "Differential μ = dB/μ₀dH"], ["--c4", "Incremental μ_Δ at operating point"]]} />
    </ResultCard>
  );
}

export function GapCard({ S, out: { r } }: CardProps) {
  const opts = useMemo(() => gapChart(S, r), [S, r]);
  return (
    <ResultCard title="Inductance and peak flux versus gap">
      <Chart opts={opts} label="Inductance and peak flux versus gap length" />
      <Legend items={[["--acc", "L_Δ (H)"], ["--c2", "B peak (T)"], ["--mute", "Limit and chosen gap", true]]} />
      <Note>{`DC MMF ${fx(r.Fdc, 1)} A·t. The automatic gap is the largest L whose B peak stays under the limit.`}</Note>
    </ResultCard>
  );
}

export function MagneticCircuitCard({ out: { r } }: CardProps) {
  return (
    <ResultCard title="Magnetic circuit">
      <ResTable rows={[
        ["Core area A_c / path l_c", `${fx(r.geo.Ac * 1e6, 0)} mm² / ${fx(r.geo.lc * 1e3, 1)} mm`],
        ["Primary turns / volts per turn", `${r.Np} / ${fx(r.Vp / r.Np, 3)} V`],
        ["B ac / B dc / B peak", `${fx(r.Bac, 3)} / ${fx(r.Bdc, 3)} / ${fx(r.Bpk, 3)} T`],
        ["Gap / fringing factor", `${fx(r.lg * 1e3, 3)} mm / ${fx(r.Ff, 3)}`],
        ["DC MMF", fx(r.Fdc, 1) + " A·t"],
        ["μ_Δ (incremental)", fx(r.mud, 0)],
        ["Reluctance core / gap", `${SI(r.Rcore, "A/Wb")} / ${SI(r.Rgap, "A/Wb")}`],
        ["Magnetizing inductance", SI(r.Lm, "H")],
      ]} />
    </ResultCard>
  );
}
