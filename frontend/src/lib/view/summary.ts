// Text views of a design (legacy render and hierHTML): the readout tiles and the design hierarchy.
// Strings are English; the components translate them. Pure functions, so they are tested without a DOM.
import { MATERIALS, type Design, type DesignResult, type PowerStage, type Project } from "@/lib/domain";
import { fHigh, fLow, fx, SI, sci } from "./format";

export interface Tile { title: string; value: string; bad: boolean; rel: string }
const tile = (title: string, value: string, bad: unknown, rel: string): Tile => ({ title, value, bad: !!bad, rel });

/** The eight headline figures, each with the relation that makes it meaningful. */
export function readoutTiles(S: Design, r: DesignResult): Tile[] {
  const el = S.el, q = r.resp, mTot = r.massFe + r.massCu, dTm = +el.dTmax || 40;
  const pBlim = `${fx((100 * r.Bpk) / S.mat.Blim, 0)} % of B_lim (${fx(S.mat.Blim, 2)} T)`;
  const loss = `P_Cu / P_Fe = ${fx(r.Pcu / Math.max(r.Pcore, 1e-9), 1)}`;
  const heat = tile("Temperature rise", fx(r.dT, 0) + " °C", r.dT > dTm, `${fx((100 * r.dT) / dTm, 0)} % of ΔT_max (${fx(dTm, 0)} °C)`);
  if (r.isOPT) {
    const spk = +(S.W.find((w) => w.role === "out")?.val ?? NaN);
    return [
      tile("Primary inductance", SI(r.Lm, "H"), false, `L_p / L_l = ${sci(r.Lm / Math.max(r.Ll, 1e-12))}`),
      tile("Low −3 dB", fLow(q?.fL), q?.fL && q.fL > el.f, q?.fL ? `${fx(q.fL / el.f, 2)} × f_pw (${fx(el.f, 0)} Hz)` : `f_pw ${fx(el.f, 0)} Hz`),
      tile("High −3 dB", fHigh(q?.fH), q?.fH && q.fH < 1e4, q ? `${fx(Math.log10((q.fH || 2e6) / (q.fL || 1)), 2)} decades from f_L` : ""),
      tile("Peak flux", fx(r.Bpk) + " T", r.Bpk > el.Bmax, pBlim),
      tile("Damping factor", q?.DF ? sci(q.DF) : "—", false, q ? `Z_out ${SI(q.Zout, "Ω")} at the ${SI(spk || q.Zout * q.DF, "Ω")} speaker` : ""),
      tile("Efficiency", fx(r.eff, 1) + " %", false, loss),
      heat,
      tile("Weight", fx(mTot, 2) + " kg", false, `${fx(r.Pout / mTot, 1)} W/kg, Cu ${fx((100 * r.massCu) / mTot, 0)} %`),
    ];
  }
  const Ifl = r.W.filter((w) => w.role === "pri").reduce((a, w) => a + w.Iac, 0), I0 = Math.hypot(r.wave.rms, r.Pcore / r.Vp);
  const regs = (r.reg || []).filter((x) => x != null), worst = regs.reduce((a, b) => (b.reg > a.reg ? b : a), regs[0]);
  return [
    tile("Primary turns", String(r.Np), false, `${fx(r.Vp / r.Np, 3)} V/turn`),
    tile("Peak flux", fx(r.Bpk) + " T", r.Bpk > el.Bmax, pBlim),
    tile("No-load current", SI(I0, "A"), false, `${fx((100 * I0) / Math.max(Ifl, 1e-9), 0)} % of full-load ${SI(Ifl, "A")}`),
    tile("Worst regulation", worst ? fx(worst.reg, 1) + " %" : "—", false, worst ? `${worst.id}: ${fx(worst.V0, 1)} → ${fx(worst.V, 1)} V` : ""),
    tile("Efficiency", fx(r.eff, 1) + " %", false, loss),
    heat,
    tile("Rating", fx(r.VA, 0) + " VA", false, `${fx(r.VA / mTot, 1)} VA/kg`),
    tile("Weight", fx(mTot, 2) + " kg", false, `Cu ${fx((100 * r.massCu) / mTot, 0)} %`),
  ];
}

/** A row whose text is translated piece by piece: legacy translated each sentence on its own. */
export type Text = string | string[];
const row = (k: string, v: Text): [string, Text] => [k, v];
export interface HierarchyView { rows: [string, Text][]; note: string }

function powerStageText(S: Design, st: PowerStage | null, proj: Project): Text {
  if (S.el.stageLink === false) return "not linked: windings as typed";
  if (!st || st.off) return "the output-transformer design has no tube stage: windings as typed";
  const R = st.R, ma = (a: number) => fx(a * 1e3, 0);
  const hv = R.ct ? `${fx(2 * st.Vac, 0)} V CT (${fx(st.Vac, 0)}-0-${fx(st.Vac, 0)})` : fx(st.Vac, 0) + " V";
  const heat = st.Vh === 6.3 ? `6.3 V ${fx(st.Ih + S.el.IhX, 2)} A` : `${st.Vh} V ${fx(st.Ih, 2)} A (one winding per tube is better for DHTs) + 6.3 V ${fx(S.el.IhX, 2)} A`;
  return [
    `${st.n} × ${st.name} (`, proj.topo === "PP" ? "push-pull" : "single-ended", "), ",
    `B+ ${fx(st.Vb, 0)} V, ${ma(st.Idc)} mA at full drive (${ma(st.Iidle)} mA idle) + ${S.el.IdcX} mA other = ${ma(st.IdcT)} mA DC.`, " ",
    R.name, ": ", `HV ${hv} at ${ma(R.kI * st.IdcT)} mA rms (capacitor input, ${R.kI} × I_dc).`, " ",
    `Heaters ${heat}${R.Vf ? `, rectifier ${R.Vf} V ${R.If} A` : ""}.`,
  ];
}

/** The design hierarchy: specification → material → turns → core → gap → wire → result. */
export function hierarchy(S: Design, r: DesignResult, pt: PowerStage | null, proj: Project): HierarchyView {
  const el = S.el, h = r.hier, opt = r.isOPT, q = r.resp, g = r.geo, mm = 1e3;
  const size = g.type === "EI" ? `${S.ei.custom ? "custom EI" : "EI-" + Math.round(3 * S.ei.a)}, a ${fx(g.a * mm, 1)} × S ${fx(g.S * mm, 1)} mm` : `toroid ${fx(g.OD * mm, 0)}/${fx(g.ID * mm, 0)} × ${fx(g.HT * mm, 0)} mm`;
  const fill = g.type === "EI" ? `${fx((100 * r.b.build) / g.w, 0)} % of the window width (limit ${el.fill} %)` : `hole left ${fx((g.ID - 2 * r.b.build) * mm, 1)} mm`;
  const matName = S.matKey === "custom" ? "custom material" : MATERIALS[S.matKey]?.name ?? S.matKey;
  const tail = `B_peak ${fx(r.Bpk, 2)} of ${el.Bmax} T, ΔT ${fx(r.dT, 0)} °C, ${fx(r.eff, 1)} %`;
  const rows: [string, Text][] = [
    ...(!opt ? [row("Power stage", powerStageText(S, pt, proj))] : []),
    ["1 · Specification", opt
      ? `${fx(el.P, 1)} W into ${SI(el.Raa, "Ω")}, source ${SI(el.Rsrc, "Ω")}${S.dc ? `, ${SI(el.Idc, "A")} DC per tube` : ""}; full power down to ${el.f} Hz at B_ac ≤ ${el.Bac} T${el.nMode === "fL" ? `; f_L target ${el.fLt} Hz` : ""}`
      : `${el.Vline} V, ${el.f} Hz, B ≤ ${el.Bac} T`],
    ...(opt ? [row("Rating", r.guitar
      ? `guitar: sine clipped ${r.od.a === Infinity ? "to a square wave" : fx(r.od.dB, 0) + " dB past its peak"}, ${fx(100 * r.duty, 0)} % of the time at full overdrive. Flux turns ×${fx(r.kf, 3)}, currents ×${fx(r.kI, 3)}, output ${fx(r.Pout, 1)} W`
      : "continuous sine")] : []),
    ["2 · Material", [matName, ": ", `J_s ${fx(S.mat.Js, 2)} T, μ_r ${fx(S.mat.mui, 0)} initial to ${fx(S.mat.mum, 0)} max. usable flux B_lim ${fx(S.mat.Blim, 2)} T (${fx((100 * S.mat.Blim) / S.mat.Js, 0)} % of J_s). B_ac ${el.BacPct} % = ${fx(el.Bac, 2)} T, peak ${el.BpkPct} % = ${fx(el.Bmax, 2)} T; core loss ${fx(r.cl.t, 2)} W/kg at the design point, density ${fx(S.mat.dens, 0)} kg/m³`]],
    ["3 · Turns: flux rule", `${h.NB} turns keep the peak flux swing at ${el.Bac} T at ${el.f} Hz${r.guitar ? " (clipped drive)" : ""}`],
    ...(h.NL ? [row("3 · Turns: f_L rule", `${h.NL} turns give L_p ${SI(h.Lreq!, "H")} for ${el.fLt} Hz into ${SI(h.Rpar!, "Ω")}`)] : []),
    ["Turns used", `${r.Np}${h.mode === "manual" ? " (manual)" : h.bind === "fL" ? " — set by the f_L target" : " — set by the flux limit"}`],
    ["4 · Core", `${size}; build ${fill}`],
    ["5 · Gap", S.gapMode === "none" ? "none" : `${fx(r.lg * mm, 3)} mm (${S.gapMode})`],
    ["6 · Wire", el.wireAuto ? `${el.J} A/mm²: ` + r.W.map((w) => `${w.id} ${w.d} mm`).join(", ") : "sizes typed in the windings table"],
    ["Result", opt && q ? `f_L ${fLow(q.fL)}, f_H ${fHigh(q.fH)}, L_p ${SI(r.Lm, "H")}, ${tail}` : tail],
  ];
  let note = "";
  if (opt && h.NL && h.bind === "flux") {
    const Bac = (el.Bac * h.NB) / h.NL;
    note = `The flux limit sets the turns, so L_p and f_L come out as a by-product. The f_L rule alone would need ${h.NL} turns. It takes over only if you raise the lowest full-power frequency from ${el.f} Hz to ${fx((el.f * h.NB) / h.NL, 0)} Hz, or allow B_ac of ${fx(Bac, 2)} T instead of ${el.Bac} T${Bac > 1.7 ? " (more than the steel can take)" : ""}. That is the real trade: fewer turns give less copper loss and leakage, at the cost of full power at the lowest frequencies.`;
  } else if (opt && h.bind === "fL") note = `The f_L target sets the turns; the flux limit alone would allow ${h.NB}.`;
  return { rows, note };
}
