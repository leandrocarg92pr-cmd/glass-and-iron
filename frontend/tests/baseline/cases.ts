/* eslint-disable @typescript-eslint/no-explicit-any */
// Baseline cases: fixed inputs, run on any implementation of the Engines contract.
// Each case returns plain data; normalize() turns it into what the fixtures store.
// Cases cover what the old Node scripts printed (test.js, tests/extra/eng.js, regr.js, drv.js, pre.js) and more.
import { readFileSync, readdirSync } from "node:fs";
import type { Tolerance } from "./compare";
import type { Engines } from "./engines";
import { LEGACY_ROOT } from "./legacy";

export interface BaselineCase {
  /** fixture file the result is stored in: fixtures/<group>.json */
  group: string;
  id: string;
  run: (E: Engines) => unknown;
  /** overrides of DEFAULT_TOLERANCE; a loosened case says why and gives the measured maximum difference */
  tol?: Partial<Tolerance>;
}

const cases: BaselineCase[] = [];
/**
 * Tolerances that apply to a whole group.
 * tx-design: resp.tFull is the THD against frequency at full power. Its Jiles-Atherton integrator (jaRun) takes
 * ceil(|tot|/dBmax) sub-steps, a count that jumps with the input, so last-digit noise is amplified where the core
 * approaches saturation. Measured 2026-12-06 (Linux Node 22 against the Windows fixtures, task 008):
 *   expected THD above 100 % (saturated): a relative change of 1e-15 in the drive moved the points by up to 4e-2
 *     (OPT-SE-EI) and 3.7e-1 (OPT-PP-EI); a 16 times finer step moves them by 1e-3 to 7e-2. Only held within rel 0.5.
 *   1 % to 100 %: platform differences up to 3.6e-7 (OPT-PP-TOR point 7, 2.3 %), 8e-8 (rating-sine point 9, 22 %). rel 1e-5.
 *   below 1 %: default tolerance (stable to about 1e-12).
 */
const GROUP_TOL: Record<string, Partial<Tolerance>> = {
  "tx-design": {
    at: (path, e) => (/tFull\[\d+\]$/.test(path) ? (Math.abs(e) > 100 ? { rel: 0.5 } : Math.abs(e) > 1 ? { rel: 1e-5 } : undefined) : undefined),
  },
};
const add = (group: string, id: string, run: (E: Engines) => unknown, tol?: Partial<Tolerance>) =>
  cases.push({ group, id, run, tol: GROUP_TOL[group] || tol ? { ...GROUP_TOL[group], ...tol } : undefined });
const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o));
const logGrid = (lo: number, hi: number, n: number) => Array.from({ length: n }, (_, i) => lo * Math.pow(hi / lo, i / (n - 1)));
const linGrid = (lo: number, hi: number, n: number) => Array.from({ length: n }, (_, i) => lo + ((hi - lo) * i) / (n - 1));
const FR = logGrid(1, 2e6, 61);

const CASES_6: [string, string, string][] = [
  ["OPT", "SE", "EI"], ["OPT", "SE", "TOR"], ["OPT", "PP", "EI"], ["OPT", "PP", "TOR"], ["PT", "SE", "EI"], ["PT", "SE", "TOR"],
];
const caseKey = ([a, t, c]: [string, string, string]) => (a === "PT" ? `PT-${c}` : `OPT-${t}-${c}`);
const MAT_KEYS = ["GO-T", "GO-EI", "NO35", "NO50", "NI50", "NI80"];
const POWER = ["6550", "EL34", "6L6GC", "6V6GT", "KT88", "300B", "2A3"];

// ---------------------------------------------------------------- domain
add("domain", "materials", (E) => E.domain.MATERIALS);
for (const c of CASES_6) add("domain", `template/${caseKey(c)}`, (E) => E.domain.template(...c));
for (const t of ["SE", "PP"]) add("domain", `tubeDefault/${t}`, (E) => E.domain.tubeDefault(t));
add("domain", "classics", (E) =>
  Object.fromEntries(Object.entries(E.domain.CLASSICS).map(([k, c]) => [k, { label: c.label, app: c.app, topo: c.topo, core: c.core, design: c.make() }])),
);
add("domain", "keyOf", (E) => CASES_6.map((c) => E.domain.keyOf(...c)));

const GRADE_VALUES = [-1, 0, 0.5, 0.79, 0.8, 0.81, 0.92, 0.93, 1, 1.01, 1.2, 2, 1e9, NaN, Infinity, -Infinity, "0.5", null, undefined];
const BANDS: [number[], boolean, number | undefined][] = [
  [[0.8, 0.92, 1], true, undefined],
  [[0.8, 0.92, 1], true, 1],
  [[0.8, 0.92, 1], true, 1.1],
  [[3, 2, 1], false, undefined],
  [[3, 2, 1], false, 0.5],
];
add("domain", "grade", (E) =>
  BANDS.map(([b, hi, black]) => ({ b, hi, black: black ?? null, codes: GRADE_VALUES.map((v) => E.domain.grade(v, b, hi, black)) })),
);
add("domain", "bandText", (E) =>
  [...BANDS, [[40, 55, 65], true, 65], [[150, 300, 1000], true, undefined], [[0.05, 0.1, 0.2], false, undefined]].map(
    ([b, hi, black]: any, i) => E.domain.bandText(b, ["", " %", " °C", " V", " Hz", " W", " A"][i % 7], hi, black),
  ),
);

// saved data that is incomplete or damaged: what healing fills in
const DAMAGED: [string, string, (E: Engines) => any][] = [
  ["empty-object", "OPT-SE-EI", () => ({})],
  ["no-el", "OPT-PP-EI", (E) => { const s = E.domain.template("OPT", "PP", "EI"); delete s.el; return s; }],
  ["no-windings", "OPT-SE-TOR", (E) => { const s = E.domain.template("OPT", "SE", "TOR"); delete s.W; delete s.build; return s; }],
  ["windings-no-build", "PT-EI", (E) => { const s = E.domain.template("PT", "SE", "EI"); delete s.build; return s; }],
  ["unknown-tube-key", "OPT-SE-EI", (E) => { const s = E.domain.template("OPT", "SE", "EI"); s.tube.key = "XYZ"; delete s.tube.model; return s; }],
  ["custom-tube-model", "OPT-SE-EI", (E) => { const s = E.domain.template("OPT", "SE", "EI"); s.tube.key = "custom"; s.tube.model = { type: "pent", mu: 9, ex: 1.4, kg1: 1000, kg2: 4000, kp: 50, kvb: 20 }; return s; }],
  ["partial-el", "OPT-PP-TOR", (E) => { const s = E.domain.template("OPT", "PP", "TOR"); s.el = { P: 40 }; return s; }],
  ["skip-list-fields", "OPT-SE-EI", (E) => { const s = E.domain.template("OPT", "SE", "EI"); delete s.el.nMode; delete s.el.J; delete s.mat.Blim; delete s.tube.curves; return s; }],
  ["wrong-app-in-key", "PT-TOR", () => ({ app: "bogus", core: "TOR" })],
  ["material-key", "OPT-SE-EI", (E) => { const s = E.domain.template("OPT", "SE", "EI"); s.matKey = "NI80"; delete s.mat; return s; }],
];
for (const [name, key, mk] of DAMAGED) add("domain", `heal/${name}`, (E) => E.domain.heal(mk(E), key));
add("domain", "healProj", (E) => [
  E.domain.healProj(null, E.domain.template("OPT", "PP", "TOR")),
  E.domain.healProj({ topo: "PP" }, E.domain.template("PT", "SE", "EI")),
  E.domain.healProj({ topo: "SE", cores: { PT: "TOR" } }, E.domain.template("OPT", "SE", "EI")),
]);

// ---------------------------------------------------------------- transformer engine
for (const k of MAT_KEYS)
  add("tx-material", `curves/${k}`, (E) => {
    const m = E.domain.MATERIALS[k], X = E.TX;
    const H = logGrid(0.1, 1e5, 25), B = linGrid(0.01, 0.98 * m.Js, 20);
    return {
      BofH: H.map((h) => X.BofH(h, m)),
      Jof: H.map((h) => X.Jof(h, m)),
      HofB: B.map((b) => X.HofB(b, m)),
      muAmp: B.map((b) => X.muAmp(b, m)),
      muDelta: B.map((b) => X.muDelta(0.5 * b, 0.25 * b, m)),
      coreLoss: [50, 60, 400, 1000, 1e4].map((f) => B.map((b) => X.coreLossWkg(f, b, m))),
      lamFactor: [50, 1000, 2e4, 1e5].map((f) => [100, m.mui, m.mum].map((mur) => X.lamFactor(f, mur, m.rho, m.d * 1e-3))),
    };
  });
for (const k of ["GO-EI", "NO35", "NI80"])
  add("tx-material", `hysteresis/${k}`, (E) => {
    const m = E.domain.MATERIALS[k], X = E.TX, P = X.jaParams(m);
    const N = 64, ring = (Bp: number, Bdc = 0) => Array.from({ length: N + 1 }, (_, i) => Bdc + Bp * Math.sin((2 * Math.PI * i) / N));
    return {
      jaParams: P,
      loopEnergy: [0.1, 0.5, 1, 1.2].map((Bp) => (P ? X.loopEnergy(m, P, Bp * m.Blim) : null)),
      loopEnergyDc: P ? X.loopEnergy(m, P, 0.5 * m.Blim, 0.3 * m.Blim) : null,
      coreH: X.coreH(ring(0.8 * m.Blim), m),
      jaRun: P ? X.jaRun(ring(0.6 * m.Blim, 0.2 * m.Blim), m, P) : null,
    };
  });
add("tx-material", "overdrive", (E) => [0, 3, 6, 12, 20, 40, Infinity].map((dB) => E.TX.overdrive(dB)));
add("tx-material", "MU0", (E) => E.TX.MU0);

for (const c of CASES_6)
  add("tx-geometry", caseKey(c), (E) => {
    const s = E.domain.template(...c), g = E.TX.geometry(s);
    return { geo: g, fluxLimits: E.TX.fluxLimits(clone(s)), MLT: typeof g.MLT === "function" ? [0, 0.002, 0.01].map((x: number) => g.MLT(x)) : null, area: typeof g.area === "function" ? [0, 0.002, 0.01].map((x: number) => g.area(x)) : null };
  });

/** a design run: the result and the input as the engine left it (it writes Bac and Bmax back). */
const design = (E: Engines, s: any) => {
  const input = clone(s);
  const result = E.TX.design(input);
  return { result, inputAfter: input };
};
const tpl = (E: Engines, c: [string, string, string], patch: (s: any) => void = () => {}) => { const s = E.domain.template(...c); patch(s); return s; };

for (const c of CASES_6) add("tx-design", `template/${caseKey(c)}`, (E) => design(E, tpl(E, c)));
add("tx-design", "classic/6v6pp", (E) => design(E, E.domain.CLASSICS["6v6pp"].make()));
for (const k of MAT_KEYS)
  add("tx-design", `material/OPT-SE-EI/${k}`, (E) => design(E, tpl(E, ["OPT", "SE", "EI"], (s) => { s.matKey = k; s.mat = { ...E.domain.MATERIALS[k] }; })));
const VARIANTS: [string, [string, string, string], (s: any) => void][] = [
  ["nMode-B", ["OPT", "SE", "EI"], (s) => { s.el.nMode = "B"; }],
  ["nMode-manual", ["OPT", "PP", "EI"], (s) => { s.el.nMode = "manual"; s.el.Np = 2400; }],
  ["nMode-manual-PT", ["PT", "SE", "EI"], (s) => { s.el.nMode = "manual"; s.el.Np = 700; }],
  ["gap-manual", ["OPT", "SE", "EI"], (s) => { s.gapMode = "manual"; s.gap.lg = 0.2; }],
  ["gap-none-dc", ["OPT", "SE", "TOR"], (s) => { s.gapMode = "none"; }],
  ["rating-sine", ["OPT", "PP", "EI"], (s) => { s.el.rating = "sine"; }],
  ["rating-guitar-12dB-50pc", ["OPT", "PP", "EI"], (s) => { s.el.od = "12"; s.el.duty = 50; }],
  ["pp-class-B", ["OPT", "PP", "TOR"], (s) => { s.el.ppClass = "B"; }],
  ["pp-imbalance-10", ["OPT", "PP", "EI"], (s) => { s.el.imb = 10; }],
  ["wire-manual", ["OPT", "SE", "EI"], (s) => { s.el.wireAuto = false; }],
  ["hysteresis-off", ["OPT", "SE", "EI"], (s) => { s.mat.hyst = false; }],
  ["out-16-ohm", ["OPT", "PP", "EI"], (s) => { s.W.find((w: any) => w.role === "out").val = 16; }],
  ["aux-winding", ["OPT", "PP", "EI"], (s) => { s.W.push({ id: "A1", role: "aux", spec: "ratio", val: 0.1, d: 0.3, st: 1, par: false, pol: 1, I: "", Idc: "" }); s.build += ", A1"; }],
  ["no-interleave", ["OPT", "PP", "EI"], (s) => { s.build = "Pa, Pb, S"; }],
  ["big-core", ["OPT", "SE", "EI"], (s) => { s.ei.a = 38; s.ei.S = 60; }],
  ["PT-60Hz-120V", ["PT", "SE", "TOR"], (s) => { s.el.f = 60; s.el.Vline = 120; }],
  ["PT-line-R", ["PT", "SE", "EI"], (s) => { s.el.Rline = 1.5; }],
  ["leakage-uncorrected", ["OPT", "SE", "EI"], (s) => { s.el.leakCorr = "none"; }],
  // the tube stage's cathode network as the source the transformer sees (written by the UI's linkTube)
  ["cathode-source", ["OPT", "SE", "EI"], (s) => { s.el.kSrc = { bm: "cath", Rk: 250, C: 100e-6, rz: 0, np: 1, mu: 8, kk: 1 }; }],
  ["zener-source", ["OPT", "PP", "EI"], (s) => { s.el.kSrc = { bm: "zener", Rk: 0, C: 0, rz: 5, np: 2, mu: 8, kk: 1 }; }],
];
for (const [name, c, patch] of VARIANTS) add("tx-design", `variant/${name}`, (E) => design(E, tpl(E, c, patch)));
add("tx-design", "respond/OPT-PP-EI", (E) => {
  const s = clone(E.domain.template("OPT", "PP", "EI")), r = E.TX.design(s);
  return E.TX.respond(s, r);
});

// ---------------------------------------------------------------- tube engine
add("tube-model", "presets", (E) => ({ power: E.TUBE.PRESETS, driver: E.TUBE.DRV_PRESETS }));
for (const k of POWER)
  add("tube-model", `currents/${k}`, (E) => {
    const M = E.TUBE.PRESETS[k], tri = E.TUBE.isTri(M);
    return [0, -10, -25, -50].map((vg) => (tri ? [0] : [200, 300]).map((vg2) => [20, 50, 100, 200, 400, 600].map((vp) => E.TUBE.currents(M, vg, vg2, vp))));
  });
for (const k of Object.keys({ "12AX7": 1, "12AT7": 1, "12AU7": 1, ECC99: 1 }))
  add("tube-model", `currents/${k}`, (E) => [0, -1, -2, -4].map((vg) => [50, 100, 200, 300].map((vp) => E.TUBE.currents(E.TUBE.DRV_PRESETS[k], vg, 0, vp))));
for (const k of POWER) add("tube-model", `spiceSubckt/${k}`, (E) => E.TUBE.spiceSubckt(E.TUBE.PRESETS[k], "T" + k));
for (const [k, fams] of [["EL34", ["koren", "ayumi", "cl", "pow", "poly3"]], ["300B", ["koren", "ayumi", "cl"]]] as const)
  for (const f of fams) add("tube-model", `convertModel/${k}/${f}`, (E) => E.TUBE.convertModel(E.TUBE.PRESETS[k], f, { Vmax: 600, Vs: 250 }));
add("tube-model", "sampleModel/KT88", (E) => E.TUBE.sampleModel(E.TUBE.PRESETS.KT88, { Vmax: 600, Vs: 300 }));
const SPICE_DIR = LEGACY_ROOT + "tests/fixtures/spice/";
for (const f of readdirSync(SPICE_DIR).sort())
  add("tube-model", `parseSpice/${f}`, (E) => E.TUBE.parseSpice(readFileSync(SPICE_DIR + f, "latin1"), f));

/** the parameters the UI passes to TUBE.run (tubeParamsFull in ui.js) */
const stage = (E: Engines, key: string, topo: "SE" | "PP", o: Record<string, any> = {}) => {
  const M = E.TUBE.PRESETS[key], pp = topo === "PP";
  return { model: M, topo, Vb: pp ? 430 : 300, Vs: pp ? 400 : 300, Iq: pp ? 0.05 : 0.07, Raa: pp ? 6600 : 3000, x: 0, c: 0, drive: 1, vpk: null, vfull: null, scrCu: false, bmode: "fixed", Rk: null, Vz: null, kshare: "shared", ...o };
};
const RUNS: [string, (E: Engines) => any][] = [];
for (const k of POWER) for (const topo of ["SE", "PP"] as const) {
  const tri = ["300B", "2A3"].includes(k);
  const o = tri ? { Vb: topo === "PP" ? 400 : 350, Iq: 0.06, Raa: topo === "PP" ? 5000 : 3000 } : {};
  RUNS.push([`fixed/${k}/${topo}`, (E) => stage(E, k, topo, o)]);
}
for (const k of ["EL34", "KT88", "6L6GC"]) RUNS.push([`ultralinear/${k}/PP`, (E) => stage(E, k, "PP", { x: 0.43, scrCu: true, Vs: 430 })]);
RUNS.push(["triode-strap/EL34/SE", (E) => stage(E, "EL34", "SE", { x: 1, scrCu: true, Vs: 300 })]);
RUNS.push(["cathode-winding/EL34/PP", (E) => stage(E, "EL34", "PP", { c: 0.1 })]);
RUNS.push(["cathode-winding-UL/KT88/PP", (E) => stage(E, "KT88", "PP", { x: 0.4, c: 0.1, scrCu: true, Vs: 430 })]);
RUNS.push(["cath-auto/EL34/SE", (E) => stage(E, "EL34", "SE", { bmode: "cath" })]);
RUNS.push(["cath-typed/EL34/SE", (E) => stage(E, "EL34", "SE", { bmode: "cath", Rk: 220 })]);
RUNS.push(["cath-auto-shared/EL34/PP", (E) => stage(E, "EL34", "PP", { bmode: "cath" })]);
RUNS.push(["cath-auto-each/EL34/PP", (E) => stage(E, "EL34", "PP", { bmode: "cath", kshare: "each" })]);
RUNS.push(["cath-typed-shared/6V6GT/PP", (E) => stage(E, "6V6GT", "PP", { bmode: "cath", Rk: 250, Vb: 330, Vs: 330, Iq: 0.03, Raa: 8000 })]);
RUNS.push(["zener-auto/KT88/PP", (E) => stage(E, "KT88", "PP", { bmode: "zener" })]);
RUNS.push(["zener-typed/KT88/SE", (E) => stage(E, "KT88", "SE", { bmode: "zener", Vz: 30 })]);
RUNS.push(["cath-auto/300B/SE", (E) => stage(E, "300B", "SE", { bmode: "cath", Vb: 400, Iq: 0.07, Raa: 3500 })]);
RUNS.push(["drive-set/EL34/PP", (E) => stage(E, "EL34", "PP", { vpk: 15, vfull: 30 })]);
RUNS.push(["drive-past-onset/EL34/SE", (E) => stage(E, "EL34", "SE", { vfull: 40, vpk: 40 })]);
RUNS.push(["cannot-reach-Iq/6V6GT/SE", (E) => stage(E, "6V6GT", "SE", { Iq: 0.5 })]);
RUNS.push(["classic-6v6pp", (E) => { const t = E.domain.CLASSICS["6v6pp"].make().tube; return stage(E, "6V6GT", "PP", { Vb: t.Vb, Vs: t.Vs, Iq: t.Iq, Raa: t.Raa }); }]);
for (const [name, mk] of RUNS) add("tube-run", name, (E) => E.TUBE.run(mk(E)));
for (const name of ["fixed/EL34/SE", "ultralinear/KT88/PP", "fixed/300B/SE", "cath-auto/EL34/SE"]) {
  const mk = RUNS.find((r) => r[0] === name)![1];
  add("tube-stage", `extractLin/${name}`, (E) => E.TUBE.extractLin(mk(E), "secant"));
  add("tube-stage", `prepBias/${name}`, (E) => E.TUBE.prepBias(mk(E)));
}
add("tube-stage", "ideal/EL34/SE", (E) => E.TUBE.ideal(stage(E, "EL34", "SE"), 20));
add("tube-stage", "ideal/EL34/PP", (E) => E.TUBE.ideal(stage(E, "EL34", "PP"), 30));
const NETS: [string, Record<string, any>][] = [
  ["fixed", { bm: "fixed", Rd: 10e3, Cc: 0.1e-6, Rg: 100e3, Rgs: 1000, Cin: 30e-12, Rsrc: 1500, RL: 3000, mu: 8, np: 1, kk: 1 }],
  ["cathode", { bm: "cath", Rk: 250, C: 100e-6, Rd: 10e3, Cc: 0.1e-6, Rg: 220e3, Rgs: 1000, Cin: 150e-12, Rsrc: 1500, RL: 3000, mu: 8, np: 1, kk: 1 }],
  ["cathode-unbypassed", { bm: "cath", Rk: 250, C: 0, Rd: 10e3, Cc: 0.022e-6, Rg: 470e3, Rgs: 5000, Cin: 150e-12, Rsrc: 1500, RL: 3000, mu: 8, np: 1, kk: 1 }],
  ["zener", { bm: "zener", rz: 5, C: 0, Rd: 47e3, Cc: 0.047e-6, Rg: 100e3, Rgs: 1000, Cin: 50e-12, Rsrc: 3000, RL: 6600, mu: 8, np: 2, kk: 1 }],
  ["shared", { bm: "cath", shared: true, Rk: 125, C: 100e-6, Rd: 10e3, Cc: 0.1e-6, Rg: 100e3, Rgs: 0, Cin: 0, Rsrc: 3000, RL: 6600, mu: 8, np: 2, kk: 1 }],
];
for (const [name, o] of NETS)
  add("tube-stage", `network/${name}`, (E) => ({
    inputNet: FR.map((f) => E.TUBE.inputNet(o, f)),
    cathSrc: FR.map((f) => E.TUBE.cathSrc(o, f)),
    stageResp: E.TUBE.stageResp(o, FR),
  }));

// drivers and preamp: tests/extra/drv.js and pre.js
const DRIVERS: [string, (E: Engines) => any, number][] = [
  ["cc-12AX7", (E) => ({ topo: "cc", model: E.TUBE.DRV_PRESETS["12AX7"], Vb: 300, Ra: 100e3, Rk: 1500, Ck: 22e-6, Rgn: 220e3, Rs: 1000 }), 20.5],
  ["cc-12AX7-unbypassed", (E) => ({ topo: "cc", model: E.TUBE.DRV_PRESETS["12AX7"], Vb: 300, Ra: 100e3, Rk: 1500, Ck: 0, Rgn: 220e3, Rs: 1000 }), 20.5],
  ["ltp-12AT7", (E) => ({ topo: "ltp", model: E.TUBE.DRV_PRESETS["12AT7"], Vb: 400, Ra: 82e3, Ra2: 100e3, Rk: 1000, Rt: 10e3, Rgn: 220e3, Rs: 1000, inMode: "se" }), 44],
  ["ltp-ECC99-diff", (E) => ({ topo: "ltp", model: E.TUBE.DRV_PRESETS.ECC99, Vb: 400, Ra: 47e3, Ra2: 47e3, Rk: 680, Rt: 15e3, Rgn: 220e3, Rs: 1000, inMode: "diff" }), 60],
  ["cath-12AU7", (E) => ({ topo: "cath", model: E.TUBE.DRV_PRESETS["12AU7"], Vb: 350, Rl: 47e3, Rb: 1500, Rgn: 220e3, Rs: 1000 }), 44],
];
for (const [name, mk, need] of DRIVERS)
  add("tube-driver", name, (E) => {
    const D = mk(E), r = E.TUBE.driver(D, need);
    return { driver: r, resp: E.TUBE.drvResp(D, r, FR), inputR: E.TUBE.drvInputR(D, r.Q, 1e6) };
  });
add("tube-driver", "preamp-into-ltp", (E) => {
  const M = E.TUBE.DRV_PRESETS["12AT7"];
  const drv = { topo: "ltp", model: M, Vb: 320, Ra: 82e3, Ra2: 105e3, Rk: 1000, Rt: 10e3, Rgn: 82e3, Rs: 0, inMode: "se" };
  const dB = E.TUBE.driverBase(drv), d = { ...dB, ...E.TUBE.driverAt(drv, dB, 17.67) };
  const pre: any = { topo: "cc", model: M, Vb: 300, Ra: 47e3, Rk: 1500, Ck: 0, Cc: 0.01e-6, Rg: 1e6, Rs: 10e3 };
  pre.Rgn = E.TUBE.drvInputR(drv, dB.Q, pre.Rg);
  const pB = E.TUBE.driverBase(pre), p = { ...pB, ...E.TUBE.driverAt(pre, pB, d.vinNeed) };
  return { driver: d, preamp: p, preResp: E.TUBE.preResp(pre, p, FR) };
});

/**
 * Per-case tolerances for platform noise in iterative solvers, about 10 times the largest difference measured between
 * Linux (Node 22) and the Windows fixtures on 2026-12-06 (task 008). Anything looser than 1e-4 needs the owner's approval.
 */
const CASE_TOL: Record<string, Partial<Tolerance>> = {
  "tube-model/convertModel/EL34/pow": { rel: 1e-6 }, // fit by iteration; measured max 8e-8 (M.K, M.V0, M.Vk, M.ex, M.lam, M.mu)
  "tx-material/hysteresis/NO35": { rel: 1e-8 }, // loopEnergy[3]; measured 2.7e-9
  "tube-model/convertModel/300B/cl": { rel: 1e-7 }, // fit by iteration; measured max 5e-9 (max)
};
for (const c of cases) { const t = CASE_TOL[`${c.group}/${c.id}`]; if (t) c.tol = { ...c.tol, ...t }; }

export { cases };
