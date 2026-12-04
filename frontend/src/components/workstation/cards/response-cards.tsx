"use client";
// Cards in Analysis › Frequency response (output transformer) or Regulation (power transformer).
import { useMemo } from "react";
import type { Response } from "@/lib/domain";
import { getStore } from "@/lib/store/session";
import { copperChart, responseChart, type RespView } from "@/lib/view/charts";
import { corners, fHigh, fx, SI } from "@/lib/view/format";
import { Chart, Legend } from "../primitives/chart";
import { Note, ResTable, ResultCard } from "../primitives/panels";
import { Seg } from "../primitives/seg";
import type { CardProps, Computed } from "./types";

type RespProps = CardProps & { q: Response };

function stageLabel(out: Computed) {
  if (out.hasPreamp) return "Tube stages (preamp, driver, input network, cathode part)";
  if (out.hasDriver) return "Tube stages (driver, input network, cathode part)";
  return "Tube stage (input network, cathode part)";
}

export function ResponseCard({ S, out, q }: RespProps) {
  const { r, resp: parts } = out;
  const withStage = !!parts?.st, view: RespView = withStage ? S.respView ?? "all" : "tx";
  const opts = useMemo(() => responseChart(q, parts, view), [q, parts, view]);
  const el = S.el, kcu = q.kcu;
  const source = kcu >= 0.999 ? " (R_src + R_p)"
    : kcu < 0.01 ? " (R_src alone: the screen or cathode windings feed back the core EMF, so the primary copper is inside the feedback)"
      : ` (R_src + ${fx(kcu * 100, 0)} % of R_p: the screen or cathode windings feed back the core EMF, so the rest of the primary copper is inside the feedback)`;
  return (
    <ResultCard title="Frequency response, small signal">
      {withStage && (
        <div className="pb-2">
          <Seg label="Response of" value={view} onChange={(v) => getStore().edit((s) => { s.respView = v; }, true)}
            items={[["tx", "Transformer"], ["st", "Tube stage"], ["all", "Combined"]]} />
        </div>
      )}
      <Chart opts={opts} label="Frequency response" />
      <Legend items={view === "all"
        ? [["--acc", "Combined (dB)"], ["--c3", "Transformer", true], ["--c6", "Tube stage", true], ["--c2", "Phase (°)", true]]
        : [["--acc", "Gain (dB)"], ["--c2", "Phase (°)", true]]} />
      {parts?.st && parts.all && (
        <>
          <ResTable head={["", "Low / high −3 dB"]} rows={[["Transformer", corners(parts.tx.fL, parts.tx.fH)], [stageLabel(out), corners(parts.st.fL, parts.st.fH)], ["Combined", corners(parts.all.fL, parts.all.fH)]]} />
          <Note>{parts.coupled
            ? "Combined is coupled: the transformer is driven through the source impedance the cathode network adds below its bypass corner, then the input network is applied."
            : "Combined multiplies the two responses; turn on “Feed the transformer” to couple the cathode network to the transformer."}</Note>
        </>
      )}
      <ResTable rows={[
        ["Low / high −3 dB", corners(q.fL, q.fH)],
        ["HF peaking above midband", fx(q.peak, 2) + " dB"],
        ["Output impedance at the speaker", `${SI(q.Zout, "Ω")}  (DF ${fx(q.DF, 1)})`],
        ["Load the tubes see", SI(q.Raa_seen, "Ω")],
        ["Copper insertion loss", fx(q.ins, 2) + " dB"],
        ["Leakage / shunt C used", `${SI(r.Ll, "H")} / ${SI(r.Csh, "F")}`],
        ["μ_Δ and L_p at test level", `${fx(q.mur, 0)} / ${SI(q.Lresp, "H")}`],
        ["Source the core sees", SI(el.Rsrc + kcu * q.Rp0, "Ω") + source],
        ["High −3 dB with copper at DC", fHigh(q.fHdc)],
      ]} />
      <Note>−3 dB is read from the 1 kHz level. Winding capacitance and copper are both spread through the layers; lumping C ahead of or behind the primary copper brackets f_H within a few % for a pentode source, less for lower source resistance.</Note>
    </ResultCard>
  );
}

export function CopperCard({ S, q }: { S: CardProps["S"]; q: Response }) {
  const view = S.racv ?? { xlog: true, ylog: false }, { xlog, ylog } = view;
  const opts = useMemo(() => copperChart(q, { xlog, ylog }), [q, xlog, ylog]);
  const set = (patch: Partial<typeof view>) => getStore().edit((s) => { s.racv = { ...view, ...patch }; }, true);
  return (
    <ResultCard title="Copper: skin and proximity">
      <div className="flex flex-wrap gap-2 pb-2">
        <Seg label="Frequency axis" value={view.xlog ? "xlog" : "xlin"} onChange={(v) => set({ xlog: v === "xlog" })} items={[["xlog", "Log f"], ["xlin", "Linear f"]]} />
        <Seg label="Resistance axis" value={view.ylog ? "ylog" : "ylin"} onChange={(v) => set({ ylog: v === "ylog" })} items={[["ylin", "Linear R"], ["ylog", "Log R"]]} />
      </div>
      <Chart opts={opts} label="AC to DC resistance ratio versus frequency" />
      <Legend items={[["--acc", "Primary side"], ["--c2", "Load winding"]]} />
      <Note>Generalized Dowell per layer, using the MMF on both faces of each layer.</Note>
    </ResultCard>
  );
}

export function RegulationCard({ out: { r } }: CardProps) {
  const pri = r.W.find((w) => w.role === "pri");
  return (
    <ResultCard title="Secondary voltages under load">
      <ResTable head={["Winding", "No load", "Loaded", "Regulation", "I", "X leak"]}
        rows={(r.reg || []).flatMap((g) => (g ? [[g.id, fx(g.V0, 2) + " V", fx(g.V, 2) + " V", fx(g.reg, 1) + " %", SI(g.I, "A"), SI(g.X, "Ω")]] : []))} />
      <Note>{`Turns of V-specified windings are corrected for the copper and leakage drop. Primary ${SI(pri?.Iac ?? NaN, "A")} at full load, ${fx(r.VA, 0)} VA in, ${fx(r.Pout, 0)} W out.`}</Note>
    </ResultCard>
  );
}
