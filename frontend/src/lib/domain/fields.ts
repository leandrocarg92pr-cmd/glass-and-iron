// Input field lists (legacy ui.js: fElectrical, fSizing, fCore, fMat, fHyst, fIns) as data for the form components.
import type { Project } from "./heal";
import { RECT } from "./pipeline";
import { MATERIALS, type Design } from "./templates";

export type Field =
  | { kind: "group"; title: string }
  | { kind: "num"; path: string; label: string; ro?: boolean; sc?: number; blank?: boolean; unit?: { id: "Bac" | "Bpk" } }
  | { kind: "chk"; path: string; label: string }
  | { kind: "sel"; path: string; label: string; ro?: boolean; opts: [string | number, string][] }
  | { kind: "material"; label: string }
  | { kind: "outZ" };

const G = (title: string): Field => ({ kind: "group", title });
const N = (path: string, label: string, o: Partial<Extract<Field, { kind: "num" }>> = {}): Field => ({ kind: "num", path, label, ...o });
const C = (path: string, label: string): Field => ({ kind: "chk", path, label });
const SEL = (path: string, label: string, opts: [string | number, string][], ro?: boolean): Field => ({ kind: "sel", path, label, opts, ro });

type Bag = Record<string, unknown>;
/** Read a field by its path ("el.P", "mat.Js"). */
export const getP = (S: Design, p: string): unknown => p.split(".").reduce<unknown>((o, k) => (o == null ? o : (o as Bag)[k]), S);
/** Write a field by its path. */
export function setP(S: Design, p: string, v: unknown) {
  const ks = p.split("."), last = ks.pop()!;
  (ks.reduce<unknown>((o, k) => (o as Bag)[k], S) as Bag)[last] = v;
}

/** Switch the core material. Run it inside store.edit: the pipeline's ensureEl then moves the flux limits with B_lim. */
export function setMaterial(S: Design, key: string) {
  if (MATERIALS[key]) S.mat = { ...MATERIALS[key] };
  S.matKey = key;
}

const fSizing = (S: Design): Field[] => [
  G("Sizing limits"), C("el.wireAuto", "Wire size from current density"), ...(S.el.wireAuto ? [N("el.J", "Current density (A/mm²)")] : []),
  N("el.fill", "Window fill limit for sizing (%)"), N("el.dTmax", "Temperature-rise limit (°C)"),
  G("Models"), SEL("el.leakCorr", "Leakage model", [["rogowski", "Winding-end correction (Rogowski)"], ["fixed", "Fixed factor"], ["off", "No correction"]]),
  ...(S.el.leakCorr === "fixed" ? [N("el.leakK", "Leakage factor")] : []),
];

export function fElectrical(S: Design, proj: Project): Field[] {
  const pp = S.topo === "PP", L = !!(S.app === "OPT" && S.tube && S.tube.on && S.tube.link);
  const flux = (ac: string, pk: string): Field[] => [
    G("Core material and flux limits"), { kind: "material", label: "Core material" }, N("mat.Blim", "Material flux limit B_lim (T)"),
    N("el.BacPct", ac, { unit: { id: "Bac" } }), N("el.BpkPct", pk, { unit: { id: "Bpk" } }),
  ];
  if (S.app === "OPT")
    return [
      G("Load and source"), N("el.P", "Output power (W)", { ro: L }), N("el.Raa", pp ? "Plate-to-plate load (Ω)" : "Plate load (Ω)", { ro: L }),
      N("el.Rsrc", pp ? "Source resistance, plate to plate (Ω)" : "Source resistance r_p (Ω)", { ro: L }), { kind: "outZ" },
      ...(pp ? [SEL("el.ppClass", "Operation at full power", [["A", "Class A"], ["B", "Class B / AB"]], L)] : []),
      ...(S.dc ? [N("el.Idc", pp ? "DC per tube (A)" : "Primary DC (A)", { ro: L })] : []),
      ...(S.dc && pp ? [N("el.imb", "DC imbalance (%)")] : []),
      G("Rating"), SEL("el.rating", "Power rating", [["guitar", "Guitar: clipped square wave, continuous"], ["sine", "Sine wave, continuous"]]),
      ...(S.el.rating === "guitar"
        ? [SEL("el.od", "Overdrive depth at the output stage", [["6", "6 dB past clipping: edge of breakup"], ["12", "12 dB: crunch"], ["20", "20 dB: high gain"], ["inf", "Square wave (limit)"]]), N("el.duty", "Time at full overdrive (%)")]
        : []),
      N("el.Presp", "Response test level (W)"),
      G("Bass and primary turns"), N("el.f", "Lowest full-power frequency (Hz)"),
      SEL("el.nMode", "Primary turns from", [["fL", "f_L target and flux limit (larger wins)"], ["B", "Flux limit only"], ["manual", "Manual"]]),
      ...(S.el.nMode === "fL" ? [N("el.fLt", "Low −3 dB target f_L (Hz)")] : []), ...(S.el.nMode === "manual" ? [N("el.Np", "Primary turns, total")] : []),
      ...flux("B_ac at that frequency, % of B_lim", "Peak flux B_dc + B_ac, % of B_lim"),
      ...fSizing(S),
    ];
  return [
    G("Power stage"), C("el.stageLink", `Set the windings from the ${proj.topo === "PP" ? "push-pull" : "single-ended"} power stage (B+, current, heaters)`),
    ...(S.el.stageLink !== false
      ? [SEL("el.rect", "Rectifier", Object.entries(RECT).map(([k, r]) => [k, r.name] as [string, string])), N("el.IdcX", "Other B+ current: preamp, driver, bias (mA)"), N("el.IhX", "Other 6.3 V heaters: preamp tubes (A)")]
      : []),
    G("Mains"), N("el.Vline", "Line voltage (V rms)"), N("el.f", "Line frequency (Hz)"), N("el.Rline", "Line source resistance (Ω)"),
    G("Primary turns"), SEL("el.nMode", "Primary turns from", [["B", "Flux target B"], ["manual", "Manual"]]), ...(S.el.nMode === "manual" ? [N("el.Np", "Primary turns")] : []),
    ...flux("Working B peak, % of B_lim", "Peak flux limit, % of B_lim"),
    ...fSizing(S),
  ];
}

export function fCore(S: Design): Field[] {
  const man = S.gapMode === "manual";
  if (S.core === "EI")
    return [
      G("Lamination and stack"), N("ei.a", "Centre leg width a (mm)"), N("ei.S", "Stack height S (mm)"), N("ei.kst", "Stacking factor"),
      C("ei.custom", "Custom window (otherwise scrapless EI)"), ...(S.ei.custom ? [N("ei.w", "Window width (mm)"), N("ei.h", "Window height (mm)")] : []),
      G("Gap"), N("gap.resid", "Smallest gap Auto may use, joint residual (mm)"), ...(man ? [N("gap.lg", "Total gap in path (mm) = 2 × spacer")] : []),
      G("Size search"), N("ei.ratio", "Extra S / a to include when sizing"),
    ];
  return [
    G("Core"), N("tor.OD", "Outer diameter (mm)"), N("tor.ID", "Inner diameter (mm)"), N("tor.HT", "Height (mm)"), N("tor.kst", "Stacking factor"),
    ...(man ? [G("Gap"), N("gap.lg", "Total gap, cut core (mm)")] : []),
  ];
}

export const fMat = (): Field[] => [
  G("Magnetization curve"), N("mat.Js", "Saturation J_s (T)"), N("mat.mui", "Initial μ_r"), N("mat.mum", "Maximum μ_r"), N("mat.Hr", "Low-field transition H_r (A/m)"),
  N("mat.p", "Knee sharpness p"), G("Losses"), N("mat.kh", "Hysteresis k_h (W/kg at 1 T, 1 Hz)"), N("mat.beta", "Steinmetz β"), N("mat.kex", "Excess loss k_ex"),
  N("mat.rho", "Resistivity (µΩ·cm)", { sc: 1e-8 }), N("mat.d", "Lamination thickness (mm)"), G("Mass"), N("mat.dens", "Density (kg/m³)"),
];
export const fHyst = (S: Design): Field[] => [
  G("Hysteresis loop"), C("mat.hyst", "Hysteresis loop (Jiles–Atherton)"),
  ...(S.mat.hyst ? [N("mat.jaK", "Pinning k at B_ref (A/m, 0 = from k_h)"), N("mat.jaC", "Reversible fraction c"), N("mat.jaBR", "Rayleigh knee B_R (T)")] : []),
];
export const fIns = (S: Design): Field[] => [
  G("Insulation thickness"), N("ins.tb", S.core === "EI" ? "Bobbin wall (mm)" : "Core wrap (mm)"), ...(S.core === "EI" ? [N("ins.marg", "End margin each side (mm)")] : []),
  N("ins.tl", "Between layers (mm)"), N("ins.ts", "Between sections (mm)"), N("ins.to", "Outer wrap (mm)"),
  G("Wire and temperature"), SEL("ins.grade", "Wire enamel", [[1, "Grade 1"], [2, "Grade 2"]]), N("ins.pf", "Winding looseness factor"), N("ins.T", "Copper temperature (°C)"),
  G("Dielectric and capacitance"), N("ins.er", "Insulation ε_r"), N("Csh", "Shunt C override (pF, blank = estimate)", { blank: true }),
];
