"use client";
// Cards in Analysis › Parasitics, losses and heat.
import { fx, pF, SI } from "@/lib/view/format";
import { Note, ResTable, ResultCard } from "../primitives/panels";
import { T } from "../text";
import type { CardProps } from "./types";

const H = (v: number) => SI(v, "H");
const Sub = ({ children }: { children: string }) => <h4 className="mt-3 mb-2 text-[15px] font-semibold"><T>{children}</T></h4>;

export function LeakageCard({ out: { r } }: CardProps) {
  const ids = r.W.map((w) => w.id), n = ids.length;
  const correction = r.kNote === "rogowski"
    ? `Winding-end correction (Rogowski) ×${fx(r.kLeak, 3)}: K = 1 − (1 − e^(−πh/d))·d/(πh), winding length h, build d.`
    : r.kNote === "fixed" ? `Fixed correction ×${fx(r.kLeak, 3)}.` : "No winding-end correction.";
  return (
    <ResultCard title="Leakage inductance">
      <Note className="mt-0">{correction}</Note>
      <ResTable rows={[
        ...(r.out1 >= 0 ? [[`All primaries → ${ids[r.out1]} (referred to full primary)`, H(r.Ll)]] : []),
        ...r.LlHalf.map((h) => [`${h.id} alone → load (referred to ${h.id})`, H(h.L)]),
        ...r.auxL.map((h) => [`Primaries → ${h.id} (referred to primary)`, H(h.L)]),
      ]} />
      <Sub>Short-circuit pairs (row driven, column shorted; referred to row)</Sub>
      <ResTable head={["", ...ids]} rows={ids.map((a, i) => [a, ...ids.map((_b, j) => (i === j ? "·" : H(r.pairs[i * n + j])))])} />
      <Sub>{`Leakage matrix L′ relative to ${r.Lref}`}</Sub>
      <ResTable head={["", ...r.Lothers]} rows={r.Lmat.map((row, i) => [r.Lothers[i], ...row.map(H)])} />
      <Note>{`From the field energy ½μ₀∫H²dV in the window with Σ N·i = 0, ${r.geo.type === "EI" ? "H = F(x)/window height" : "H = F/2πr around the toroid"}.`}</Note>
    </ResultCard>
  );
}

export function CapacitanceCard({ S, out: { r } }: CardProps) {
  const split = r.CA != null && r.CB != null && r.CAB != null
    ? [["· across the primary (C_A)", pF(r.CA), "charged by the windings at the core EMF"], ["· across the load (C_B)", pF(r.CB), "the response winding's own share"], ["· bridging the leakage (C_AB)", pF(r.CAB), "primary to response winding"]]
    : [];
  return (
    <ResultCard title="Capacitance">
      <ResTable head={["Element", "C", "Note"]} rows={[
        ...r.cap.secC.filter((c) => c.m > 1).map((c) => [`${c.w} section`, SI(c.C, "F"), `${c.m} layers`]),
        ...r.cap.intC.map((c) => [`${c.a} ↔ ${c.b}`, SI(c.C, "F"), `ΔV ${fx(c.dv, 0)} V`]),
        ["Shunt C referred to primary", SI(r.Csh, "F"), S.Csh !== "" ? "override" : "energy estimate"],
        ...split,
      ]} />
      <Note>{"Facing layers' potentials assume each winding starts at its innermost layer; push-pull primaries are centred on the CT. In the response, the magnetizing branch sits at the primary node and the leakage after it, so a layer's charge follows the primary node unless the layer belongs to the loaded response winding: C_sh splits into C_A, C_B and C_AB (C_A + C_B = C_sh)."}</Note>
    </ResultCard>
  );
}

export function LossesCard({ out: { r } }: CardProps) {
  const cl = r.cl, W = (v: number) => SI(v, "W");
  return (
    <ResultCard title="Losses, heat and weight">
      <ResTable rows={[
        ["Core loss density (hyst / eddy / excess)", `${fx(cl.ph, 3)} / ${fx(cl.pe, 3)} / ${fx(cl.px, 3)} W/kg`],
        ["Core loss" + (r.guitar ? " (clipped drive)" : ""), W(r.Pcore)],
        ...(r.PhystJA != null ? [["Hysteresis: loop area (Jiles–Atherton) / Steinmetz", `${W(r.PhystJA)} / ${W(cl.ph * r.massFe)}`]] : []),
        ["Copper loss " + (r.isOPT ? (r.guitar ? "(full overdrive)" : "(full power)") : "(full load)"), W(r.Pcu)],
        ...(r.guitar ? [[`Average heating at ${fx(100 * r.duty, 0)} % overdrive`, W(r.Pavg)]] : []),
        ["Efficiency" + (r.guitar ? " (square wave)" : ""), fx(r.eff, 1) + " %"],
        [`Temperature rise (surface ${fx(r.As * 1e4, 0)} cm²)`, fx(r.dT, 0) + " °C"],
        ["Iron / copper mass", `${fx(r.massFe, 2)} / ${fx(r.massCu, 3)} kg`],
      ]} />
    </ResultCard>
  );
}
