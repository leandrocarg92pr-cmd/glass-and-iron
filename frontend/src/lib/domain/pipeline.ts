/* eslint-disable @typescript-eslint/no-explicit-any, prefer-const */
// The compute chain around the engines (legacy ui.js, drvui.js, libui.js): migrate a case's electrical and tube fields,
// run the tube stage and link it to the transformer, link the power transformer to the output stage, the driver and
// preamp, the combined response and the diagnostics. Ported with types only; the DOM updates were dropped.
// A pipeline instance holds the legacy globals (S, tubeRes, stores, proj, key) and the memo caches.
import { TX } from "../engine/transformer";
import { TUBE } from "../engine/tube";
import { fx, grade, bandText, DIAG_CODES } from "./grade";
import { keyOf, type Project } from "./heal";
import { MATERIALS, template, tubeDefault, type Design } from "./templates";
import type { DesignResult, Diagnostic, Outcome } from "./model";

const fatalOutcome = (fatal: string): Outcome => ({ fatal, r: null, diag: null, resp: null, pt: null, hasPreamp: false, hasDriver: false });

export const SI = (v?: any, u: any = '', p: any = 3) => {
  if (v == null || !isFinite(v)) return '—';
  const a = Math.abs(v); if (a === 0) return '0 ' + u;
  for (const [m, s] of [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']] as [number, string][])
    if (a >= m * 0.9995) return +(v / m).toPrecision(p) + ' ' + s + u;
  return v.toExponential(2) + ' ' + u;
};

export const RECT: Record<string, any> = { 'ss-ct': { name: 'Solid state, centre-tapped full wave', drop: 1, kI: 1.2, ct: true }, 'ss-br': { name: 'Solid state bridge', drop: 2, kI: 1.8, ct: false },
  gz34: { name: 'GZ34 / 5AR4 tube, centre-tapped', drop: 17, kI: 1.2, ct: true, Vf: 5, If: 1.9 }, '5u4': { name: '5U4GB tube, centre-tapped', drop: 45, kI: 1.2, ct: true, Vf: 5, If: 3 } };

export type Tr = (s: string) => string;
export interface Session { stores: Record<string, Design>; key: string; proj: Project }

export function createPipeline(libAll: () => any[] = () => []) {
let S: any = null, tubeRes: any = null, stores: Record<string, Design> = {}, proj: any = null, key = "";
let TR: Tr = (s) => s;
const esc = (s: any) => String(s);
void DIAG_CODES;
const famOf = (M: any) => M.type === 'tri' || M.type === 'pent' ? 'koren' : M.type;
function ensureEl(): any {
  if (S.app === 'PT') linkPT();
  const el = S.el;
  if (!el.nMode) el.nMode = el.autoN === false ? 'manual' : (S.app === 'OPT' ? 'fL' : 'B');
  if (S.app !== 'OPT' && el.nMode === 'fL') el.nMode = 'B';
  if (!(el.fLt > 0)) el.fLt = S.topo === 'PP' ? 10 : 15; if (!(el.J > 0)) el.J = 2.5; if (!(el.fill > 0)) el.fill = 85; if (!(el.dTmax > 0)) el.dTmax = 40;
  if (!(S.ei.ratio > 0)) S.ei.ratio = 1.25;
  if (!el.leakCorr) el.leakCorr = 'rogowski'; if (!(el.leakK > 0)) el.leakK = 0.87;
  if (S.app === 'OPT' && !el.rating) { el.rating = 'guitar'; el.duty = 100; if (el.f < 50) el.f = 65; if (el.fLt < 20) el.fLt = 35; }
  if (!(+S.mat.Blim > 0)) S.mat.Blim = MATERIALS[S.matKey] ? MATERIALS[S.matKey].Blim : +(0.8 * S.mat.Js).toFixed(2);
  if (!isFinite(+el.BacPct) || !isFinite(+el.BpkPct)) { el.BacPct = Math.round(100 * el.Bac / S.mat.Blim); el.BpkPct = Math.round(100 * el.Bmax / S.mat.Blim); }
  syncLimits();
  if (!(el.duty >= 0)) el.duty = 100; if (el.od === undefined) el.od = 'inf';
  const mt = S.mat; if (mt.hyst === undefined) { mt.hyst = true; mt.jaK = 0; mt.jaC = mt.Js < 1.6 && mt.mum > 50000 ? 0.3 : 0.2; mt.jaBR = mt.jaC > 0.25 ? 0.05 : 0.1; }
}
function syncLimits(): any { const L = TX.fluxLimits(S); S.el.Bac = L.Bac; S.el.Bmax = L.Bmax; }
function tubeOn(): any { return S.app === 'OPT' && !!S.tube && S.tube.on; }
function ensureTube(): any {
  if (S.app !== 'OPT') return; if (!S.tube) S.tube = tubeDefault(S.topo);
  const t = S.tube; if (!(t.Vg2ref > 0)) t.Vg2ref = 250; if (!(t.gstep >= 0)) t.gstep = 0;
  if (!(t.vpk >= 0) && t.vpp >= 0) { t.vpk = +(t.vpp / 2).toFixed(2); delete t.vpp; }
  if (!t.lin) t.lin = { on: false, form: 'thev', method: 'secant', auto: true };
  // bias part and input network (values in the units the fields show: Ω, kΩ, µF, pF; '' = automatic)
  const d0: any = { bmode: 'fixed', Rk: '', Ck: 100, kshare: 'shared', Vz: '', rz: 5, Cz: 0, Prate: 5, Rd: 10, Cc: 0.1, Rg: 100, Rgs: 1000, Cin: '', Cga: '', RgMax: '' };
  Object.keys(d0).forEach((k: any) => { if (t[k] == null) t[k] = d0[k]; });
  if (!t.tab) t.tab = 'conn';
  ensureDrv(); ensurePre();
  if (!t.curvesV2) { t.curves = t.curves === 'conn' ? 'conn' : 'vs'; t.curvesV2 = true; }
  if (t.fit && +t.fit.vg2 > 0 && !t.vg2Linked) { t.Vg2ref = +t.fit.vg2; t.vg2Linked = true; }
}
const G2MODES = [['pent', 'Fixed screen supply (pentode / beam tetrode)'], ['ul', 'Ultralinear tap on the primary (screen DC from B+)'], ['wind', 'Separate screen winding with its own supply'], ['tri', 'Triode-connected (screen to plate)']];
function g2Mode(t?: any): any { if (!t.g2mode) { const x = +t.x || 0; t.g2mode = x >= 0.995 ? 'tri' : x > 0.005 ? (t.sameVs !== false ? 'ul' : 'wind') : 'pent'; } return t.g2mode; }
// the tube's own model, or that model refitted to another family (Koren, Ayumi, Child–Langmuir), kept with the design
const CONV_FAMS = [['koren', 'Koren'], ['ayumi', 'Ayumi'], ['cl', 'Child–Langmuir']];
function effModel(t?: any): any {
  const own = famOf(t.model), sel = t.famSel;
  if (!sel || sel === 'own' || sel === own) return t.model;
  const src = JSON.stringify(t.model);
  if (!t.conv || t.conv.fam !== sel || t.conv.src !== src) {
    const at = t.convAt || { Vmax: +t.axV || 600, Vs: TUBE.isTri(t.model) ? 0 : (t.sameVs ? t.Vb : t.Vs) || t.Vb, Imax: +t.axI || 0.3 };
    const c = TUBE.convertModel(t.model, sel, at); if (c.err) return t.model;
    t.conv = { fam: sel, src, M: c.M, rms: c.rms, max: c.max, at };
  }
  return { ...t.conv.M, Pa: t.model.Pa, Pg2: t.model.Pg2, Vh: t.model.Vh, Ih: t.model.Ih, name: (t.model.name || '') + ' (' + (CONV_FAMS.find((q: any) => q[0] === sel) || [0, sel])[1] + ' fit)' };
}
function tubeParamsFull(st: any = S): any {
  const S = st, t = S.tube, pp = S.topo === 'PP', tri = TUBE.isTri(t.model);
  const Raa = t.loadMode === 'Vpmax' ? Math.max(50, (pp ? 2 : 1) * (t.Vpmax - t.Vb) / Math.max(t.Iq, 1e-4)) : t.Raa;
  const md = g2Mode(t), Vs = tri ? 0 : md === 'ul' || md === 'tri' || t.sameVs ? t.Vb : t.Vs, x = tri || md === 'pent' ? 0 : md === 'tri' ? 1 : t.x;
  const bm = t.bmode || 'fixed';
  return { model: effModel(t), topo: S.topo, Vb: t.Vb, Vs, Iq: t.Iq, Raa, x, scrCu: !tri && (md === 'ul' || md === 'tri'), c: t.c, drive: t.drive ?? 1, vpk: t.vpk, vfull: t.vmax >= 0 ? t.vmax : null,
    bmode: bm, Rk: bm === 'cath' && +t.Rk > 0 ? +t.Rk : null, Vz: bm === 'zener' && +t.Vz > 0 ? +t.Vz : null, kshare: t.kshare };
}
// linearized tube: μ (or g_m) and r_p with an offset, an optional knee line through the origin; extracted from the full model at Q or typed
const LIN_KEYS = ['gm', 'rp', 'mus', 'Vco', 'Rk', 'k2', 'V2r'];
let linMemo = '';
function linModel(): any {
  const t = S.tube, L = t.lin, P = tubeParamsFull(), tri = TUBE.isTri(t.model);
  const need = !LIN_KEYS.every((k: any) => isFinite(+L[k])) || L.tri !== tri;
  if (L.auto || need) {
    const key = JSON.stringify([P.model, P.topo, P.Vb, P.Vs, P.Iq, P.Raa, P.x, P.c, L.method, P.bmode, P.Rk, P.Vz, P.kshare]);
    if (key !== linMemo || need) { try { const X = TUBE.extractLin(P, L.method || 'secant'); LIN_KEYS.forEach((k: any) => L[k] = X[k]); L.tri = tri; linMemo = key; } catch (e) { console.error(e); } }
  }
  return { type: 'lin', tri, gm: +L.gm, rp: +L.rp, mu: L.gm * L.rp, mus: +L.mus, Vco: +L.Vco, Rk: +L.Rk, k2: +L.k2, V2r: +L.V2r, Pa: t.model.Pa, Pg2: t.model.Pg2 };
}
function tubeParams(): any { const P = tubeParamsFull(), L = S.tube.lin; return L && L.on ? { ...P, model: linModel() } : P; }
const TUBE_DATA = [[/^(EL34|6CA7)/i, 15.2, 1.1, 500, 700, 800, 450], [/^6L6/i, 10, 0.6, 100, 500, 500, 450], [/^6V6/i, 9, 0.7, 100, 500, 350, 285], [/^KT88/i, 16, 1.2, 220, 470, 800, 600], [/^6550/i, 14, 0.85, 50, 250, 680, 440], [/^300B/i, 9, 15, 50, 250, 450, 0], [/^2A3/i, 7.5, 16.5, 50, 500, 300, 0]];
function tubeData(t?: any): any { const nm = (t.model && t.model.name) || ''; const r = TUBE_DATA.find(([re]: any) => re.test(nm)); return r ? { Cin: r[1], Cga: r[2], RgF: r[3], RgK: r[4], Va: r[5], Vg2: r[6] } : null; }
const numOr = (v?: any, d?: any) => v !== '' && v != null && isFinite(+v) && +v >= 0 ? +v : d;
function stageVals(t?: any): any {
  const d = tubeData(t), fixed = (t.bmode || 'fixed') === 'fixed';
  return { d, Cin: numOr(t.Cin, d ? d.Cin : null), Cga: numOr(t.Cga, d ? d.Cga : null), RgMax: numOr(t.RgMax, d ? (fixed ? d.RgF : d.RgK) : null) };
}
// the small-signal network around the stage: driver, coupling, grid leak, stopper, Miller input capacitance, cathode part
function stageNet(r?: any): any {
  const t = S.tube, P = r.P, v = stageVals(t), A = Math.abs(r.ss.gain), pp = P.topo === 'PP', bm = (r.bp && r.bp.bm) || 'fixed';
  const CinM = ((v.Cin || 0) + (v.Cga || 0) * (1 + A)) * 1e-12;
  const k = bm === 'fixed' ? { bm } : { bm, Rk: r.bp.Rk || 0, C: (bm === 'zener' ? +t.Cz : +t.Ck) * 1e-6, rz: +t.rz || 0, shared: pp && t.kshare !== 'each', np: pp ? 2 : 1, mu: r.ss.gf / Math.max(r.ss.G, 1e-12), kk: r.bp.kk || 1 };
  const zd = drvOn() ? drvZout() : null;
  return { ...k, Rd: zd != null ? zd : numOr(t.Rd, 0) * 1e3, RdFromDrv: zd != null, Cc: numOr(t.Cc, 0) * 1e-6, Rg: numOr(t.Rg, 0) * 1e3, Rgs: numOr(t.Rgs, 0), Cin: CinM, CinM, A, v, Rsrc: r.ss.Rsrc, RL: P.Raa };
}
const RESP_FR = Array.from({ length: 261 }, (_?: any, i?: any) => Math.pow(10, 6.3 * i / 260));
function cross3(fr?: any, mag?: any): any {
  const i1k = fr.findIndex((f: any) => f >= 1000), th = mag[i1k] - 3;
  const go = (dir: any) => { for (let i = i1k; i >= 0 && i < fr.length; i += dir) if (mag[i] < th) { const j = i - dir, u = (th - mag[j]) / (mag[i] - mag[j]); return Math.pow(10, Math.log10(fr[j]) + u * (Math.log10(fr[i]) - Math.log10(fr[j]))); } return null; };
  return { fL: go(-1), fH: go(1), peak: Math.max(...mag.slice(i1k)) - mag[i1k] };
}
function stageCurve(r?: any, fr: any = RESP_FR): any {
  const o = stageNet(r), dr = drvOn() ? drvRun() : null;
  // the stages ahead of the output stage: driver, and the preamp with its coupling into the driver
  const cm = (a?: any, b?: any) => ({ r: a.r * b.r - a.i * b.i, i: a.r * b.i + a.i * b.r });
  let Hd = dr ? TUBE.drvResp(dr.D, dr, fr) : null;
  if (dr && dr.pre) { const Hp = TUBE.preResp(dr.pre.D, dr.pre, fr); Hd = Hd.map((h?: any, i?: any) => cm(h, Hp[i])); }
  const H0 = TUBE.stageResp(o, fr), H = Hd ? H0.map((h?: any, i?: any) => ({ r: h.r * Hd[i].r - h.i * Hd[i].i, i: h.r * Hd[i].i + h.i * Hd[i].r })) : H0, i1k = fr.findIndex((f: any) => f >= 1000), m0 = 20 * Math.log10(Math.hypot(H[i1k].r, H[i1k].i));
  const mag = H.map((h: any) => 20 * Math.log10(Math.max(1e-30, Math.hypot(h.r, h.i))) - m0), ph = H.map((h: any) => Math.atan2(h.i, h.r) * 180 / Math.PI);
  const Hi = fr.map((f?: any, i?: any) => { const h = TUBE.inputNet(o, f); return Hd ? { r: h.r * Hd[i].r - h.i * Hd[i].i, i: h.r * Hd[i].i + h.i * Hd[i].r } : h; }), m1 = 20 * Math.log10(Math.hypot(Hi[i1k].r, Hi[i1k].i));
  return { fr, mag, ph, inMag: Hi.map((h: any) => 20 * Math.log10(Math.max(1e-30, Math.hypot(h.r, h.i))) - m1), inPh: Hi.map((h: any) => Math.atan2(h.i, h.r) * 180 / Math.PI), ...cross3(fr, mag), o };
}
// the three responses on the transformer's frequency grid, each relative to its 1 kHz level. Combined: the transformer driven
// through the cathode network's source impedance (coupled, when the stage feeds the transformer) times the input network.
function respParts(q?: any): any {
  if (!q) return null; const i1k = q.fr.findIndex((f: any) => f >= 1000), rel = (a: any) => a.map((v: any) => v - a[i1k]), wrap = (a: any) => a.map((v: any) => ((v + 540) % 360) - 180);
  const tx = { mag: rel(q.mag), ph: q.ph, fL: q.fL, fH: q.fH };
  if (!tubeOn() || !tubeRes) return { tx };
  const sc = stageCurve(tubeRes, q.fr), coupled = !!(q.magX && S.tube.link);
  const base = coupled ? rel(q.magX) : tx.mag, bph = coupled ? q.phX : q.ph, m = base.map((v?: any, i?: any) => v + (coupled ? sc.inMag[i] : sc.mag[i]));
  const all = { mag: rel(m), ph: wrap(bph.map((v?: any, i?: any) => v + (coupled ? sc.inPh[i] : sc.ph[i]))) };
  return { tx, st: { mag: sc.mag, ph: sc.ph, fL: sc.fL, fH: sc.fH }, all: { ...all, ...cross3(q.fr, all.mag) }, coupled };
}
function respView(): any { const v = S.respView; return ['tx', 'st', 'all'].includes(v) ? v : 'all'; }
function runTube(): any {
  if (!tubeOn()) { tubeRes = null; return null; }
  let P = tubeParams();
  try { tubeRes = { ...TUBE.run(P), P, key }; } catch (e) { console.error(e); tubeRes = null; }
  // the maximum drive: older designs used the grid-current onset as full drive; a maximum held at the onset follows it when B+, I_q, the load, V_s or the windings change
  const tt_ = S.tube;
  if (tubeRes && (!(tt_.vmax >= 0) || (tt_.snap && tt_.atOnset && Math.abs(tt_.vmax - tubeRes.Vmax) > 0.005))) {
    const first = !(tt_.vmax >= 0); tt_.vmax = +tubeRes.Vmax.toFixed(2); if (first) { tt_.vmax = Math.max(tt_.vmax, +(+tt_.vpk || 0).toFixed(2)); tt_.atOnset = tt_.vmax === +tubeRes.Vmax.toFixed(2); tt_.snap = tt_.atOnset; }
    if (tt_.vpk > tt_.vmax) tt_.vpk = tt_.vmax;
    P = { ...P, vfull: tt_.vmax, vpk: tt_.vpk };
    try { tubeRes = { ...TUBE.run(P), P, key }; } catch (e) { console.error(e); }
  }
  if (tubeRes && (!(S.tube.axV > 0) || !(S.tube.axI > 0))) { const a = autoAxes(); S.tube.axV = a.V; S.tube.axI = a.I; }
  if (tubeRes && !(S.tube.vpk >= 0)) S.tube.vpk = +tubeRes.Vd.toFixed(2);
  return tubeRes;
}
function linkTube(): any {
  if (!tubeRes || !S.tube.link) return;
  const r = tubeRes, el = S.el;
  el.Raa = Math.round(r.P.Raa); el.P = +r.P1max.toPrecision(4); el.Rsrc = Math.round(r.ss.Rsrc); el.cuK = r.ss.phi != null ? +r.ss.phi.toFixed(4) : 1; el.Idc = +(r.Iq ?? r.P.Iq).toFixed(4); el.ppClass = r.condMax < 300 ? 'B' : 'A';
  try { const o = stageNet(r); el.kSrc = o.bm !== 'fixed' && !o.shared ? { bm: o.bm, Rk: o.Rk, C: o.C, rz: o.rz, np: o.np, mu: o.mu, kk: o.kk } : null; } catch (e) { el.kSrc = null; }
}
function autoAxes(): any {
  const r = tubeRes; if (!r) return null; const pp = r.P.topo === 'PP', P = { ...r.P, Vb: r.P.Vb - (r.Vk || 0), Iq: r.Iq ?? r.P.Iq };
  const niceCeil = (v: any) => { const st = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((q: any) => v / q <= 8) || 1000; return Math.ceil(v / st) * st; };
  const VpA = pp ? P.Vb + P.Iq * P.Raa / 2 : P.Vb + P.Iq * P.Raa, top = pp ? 4 * P.Vb / P.Raa : P.Iq + P.Vb / P.Raa;
  return { V: Math.min(2000, niceCeil(Math.max(VpA, P.Vb * 1.25) * 1.03)), I: Math.min(1.5, niceCeil(Math.max(r.tA.ipk, (r.tF || r.tA).ipk, Math.min(top, r.tA.ipk * 1.5), P.Iq * 2) * 1.1e3) / 1e3) };
}
let stageMemo: any = { k: '', v: null };
function stageFromOPT(): any {
  const k = keyOf('OPT', proj.topo, proj.cores.OPT || 'EI'); if (!stores[k]) stores[k] = template('OPT', proj.topo, proj.cores.OPT || 'EI');
  const o = stores[k]; if (!o.tube || !o.tube.on) return { k, off: true };
  const P = tubeParamsFull(o), L = o.tube.lin; if (L && L.on && ['gm', 'rp', 'Vco'].every((q: any) => isFinite(+L[q]))) P.model = { type: 'lin', tri: TUBE.isTri(o.tube.model), gm: +L.gm, rp: +L.rp, mu: L.gm * L.rp, mus: +L.mus || 1e6, Vco: +L.Vco, Rk: +L.Rk || 0, k2: +L.k2 || 0, V2r: +L.V2r || P.Vs, Pa: o.tube.model.Pa, Pg2: o.tube.model.Pg2 };
  P.vpk = null; P.drive = 1;
  const mk = JSON.stringify(P); if (stageMemo.k === mk) return stageMemo.v;
  let r: any; try { r = TUBE.run(P); } catch (e) { return { k, off: true }; }
  const n = proj.topo === 'PP' ? 2 : 1, M = o.tube.model;
  const v = { k, n, Vb: P.Vb, Idc: n * r.wind.cath.dc, Iidle: n * (r.q.ip + r.q.ig2), Vh: M.Vh || 6.3, Ih: n * (M.Ih || 1.5), name: M.name || o.tube.key, P1: r.P1max };
  stageMemo = { k: mk, v }; return v;
}
function linkPT(): any {
  if (S.app !== 'PT') return; const el = S.el; if (el.stageLink === undefined) el.stageLink = true; if (!el.rect) el.rect = 'ss-ct'; if (!(el.IdcX >= 0)) el.IdcX = 10; if (!(el.IhX >= 0)) el.IhX = 0.9;
  if (!el.stageLink) return null;
  const st = stageFromOPT(); if (!st || st.off) return st;
  const R = RECT[el.rect] || RECT['ss-ct'], Idc = st.Idc + el.IdcX / 1000, Vac = (st.Vb + R.drop) / (Math.SQRT2 * 0.92);
  const ensure = (id?: any, mk?: any) => { let w = S.W.find((x: any) => x.id === id); if (!w) { w = mk(); S.W.push(w); S.build = S.build + ', ' + id; } return w; };
  const drop = (id: any) => { const i = S.W.findIndex((x: any) => x.id === id); if (i >= 0) { S.W.splice(i, 1); S.build = S.build.split(/[\s,;/]+/).filter((t: any) => t && t !== id).join(', '); } };
  const mkW = (id?: any, V?: any, I?: any, d?: any) => () => ({ id, role: 'out', spec: 'V', val: V, d, st: 1, par: false, pol: -1, I, Idc: '' });
  const hv = ensure('HV', mkW('HV', 300, 0.2, 0.35)); hv.role = 'out'; hv.spec = 'V'; hv.val = +((R.ct ? 2 : 1) * Vac).toFixed(1); hv.I = +(R.kI * Idc).toFixed(4);
  const six = st.Vh === 6.3 ? st.Ih + el.IhX : el.IhX, h = ensure('H', mkW('H', 6.3, 1, 1.0)); h.spec = 'V'; h.val = 6.3; h.I = +six.toFixed(3);
  if (st.Vh !== 6.3) { const f = ensure('F', mkW('F', st.Vh, st.Ih, 1.0)); f.spec = 'V'; f.val = st.Vh; f.I = +st.Ih.toFixed(3); } else drop('F');
  if (R.Vf) { const rr = ensure('R', mkW('R', 5, 2, 1.0)); rr.spec = 'V'; rr.val = R.Vf; rr.I = R.If; } else drop('R');
  st.R = R; st.IdcT = Idc; st.Vac = Vac; return st;
}
// ---------- efficiency of the transformer against signal level and frequency ----------
function diagnostics(r?: any): any {
  const el = S.el, opt = r.isOPT, q = r.resp, g = r.geo, mm = 1e3, D: any = [], m = S.mat;
  const add = (grp?: any, lvl?: any, name?: any, val?: any, rule?: any, fix?: any) => D.push({ grp, lvl, name, val, rule, fix: fix || '' });
  // a graded check: value, bands, unit, direction, black limit, and an optional note after the bands
  const chk = (grp?: any, name?: any, v?: any, val?: any, b?: any, u?: any, hi?: any, black?: any, fix?: any, note?: any) => add(grp, grade(v, b, hi, black), name, val, bandText(b, u, hi, black) + (note ? '; ' + TR(note) : ''), fix);
  // inputs that make no sense
  const bad = (cond?: any, name?: any, val?: any, fix?: any) => { if (cond) add('Inputs', 'rainbow', name, val, 'must hold for a physical design', fix); };
  bad(!(m.Js > 0) || !(m.mui > 1) || !(m.mum >= m.mui), 'Material curve', `J_s ${m.Js} T, μ_i ${m.mui}, μ_max ${m.mum}`, 'J_s > 0 and μ_max ≥ μ_i > 1.');
  bad(+m.Blim > +m.Js, 'Usable flux above saturation', `B_lim ${m.Blim} T > J_s ${m.Js} T`, 'Set B_lim below J_s (typically 0.75–0.85 J_s).');
  bad(+el.BacPct > +el.BpkPct, 'AC flux limit above the peak limit', `${el.BacPct} % > ${el.BpkPct} %`, 'B_ac % must not exceed the peak %.');
  if (+el.BpkPct > 100) add('Inputs', 'yellow', 'Peak flux above the material limit', `${el.BpkPct} % of B_lim`, '≤ 100 %', 'Only if you accept saturation on the lowest notes.');
  if (opt) {
    bad(!(el.P > 0) || !(el.Raa > 0), 'Power or load', `${el.P} W, ${el.Raa} Ω`, 'Both must be positive.');
    if (el.Raa > 0 && (el.Raa < 300 || el.Raa > 50000)) add('Inputs', 'yellow', 'Unusual plate load', SI(el.Raa, 'Ω'), '≈ 1–15 kΩ for power tubes', 'Check the units (Ω, not kΩ).');
    if (el.nMode === 'fL' && el.fLt >= el.f) add('Inputs', 'yellow', 'f_L target at or above the full-power frequency', `${el.fLt} Hz ≥ ${el.f} Hz`, 'f_L well below f_pw', 'Lower the f_L target or raise the full-power frequency.');
    if (S.dc && S.topo === 'SE' && S.gapMode === 'none') add('Inputs', 'red', 'Single-ended DC with no gap', 'gap: none', 'SE needs a gap', 'Set the gap to Auto.');
    if (el.rating === 'guitar' && !(el.duty >= 0 && el.duty <= 100)) add('Inputs', 'rainbow', 'Time at full overdrive', el.duty + ' %', '0–100 %');
  } else bad(!(el.Vline > 0), 'Line voltage', el.Vline + ' V', 'Must be positive.');
  bad(!(el.f > 0), 'Frequency', el.f + ' Hz', 'Must be positive.');
  if (S.core === 'EI') { bad(!(S.ei.kst > 0.5 && S.ei.kst <= 1), 'Stacking factor', S.ei.kst, '0.9–0.97 for EI laminations.'); if (S.ins.tb >= g.w * mm) add('Inputs', 'rainbow', 'Bobbin wall fills the window', `${S.ins.tb} mm ≥ w ${fx(g.w * mm, 1)} mm`, 'wall ≪ window', 'Thinner bobbin or larger lamination.'); }
  else { bad(!(S.tor.ID < S.tor.OD), 'Toroid ID not below OD', `${S.tor.ID} / ${S.tor.OD} mm`, 'ID must be smaller than OD.'); bad(!(S.tor.kst > 0.5 && S.tor.kst <= 1), 'Stacking factor', S.tor.kst, '0.9–0.95 for wound toroids.'); }
  ['tl', 'ts', 'to', 'tb'].forEach((k: any) => bad(S.ins[k] < 0, 'Negative insulation', `${k} ${S.ins[k]} mm`, 'Thicknesses must be ≥ 0.'));
  if (S.el.leakCorr === 'fixed' && !(el.leakK > 0.5 && el.leakK <= 1)) add('Inputs', 'yellow', 'Leakage factor', el.leakK, '0.8–0.95 measured', 'A fixed factor outside 0.5–1 is not physical.');
  if (opt && r.Np < 100) add('Inputs', 'yellow', 'Very few primary turns', r.Np, 'hundreds to a few thousand for an OPT', 'Check power, load and core size.');
  if (r.Np > 20000) add('Inputs', 'yellow', 'Very many primary turns', r.Np, '< ≈ 6000 is practical to wind', 'Larger core or higher flux.');
  r.warn.forEach((w: any) => add('Engine', /exceed.*rating/.test(w) ? 'black' : /exceed|saturation|too small|cannot|No gap/.test(w) ? 'red' : 'yellow', 'Calculation warning', '', '', w));
  // results that cannot be physical: a model pushed outside its range, or bad inputs that slipped through
  const insane = [['Efficiency', r.eff, (v: any) => v > 0 && v <= 100, '%'], ['Temperature rise', r.dT, (v: any) => v >= 0, '°C'], ['Peak flux', r.Bpk, (v: any) => v > 0, 'T'], ['Primary inductance', r.Lm, (v: any) => v > 0, 'H'], ['Primary turns', r.Np, (v: any) => v >= 1, ''],
    ['Copper loss', r.Pcu, (v: any) => v >= 0, 'W'], ['Core loss', r.Pcore, (v: any) => v >= 0, 'W'], ...(opt && q ? [['Leakage inductance', r.Ll, (v: any) => v >= 0, 'H'], ['Insertion loss', -q.ins, (v: any) => v >= 0, 'dB']] : []),
    ...(opt && tubeRes && S.tube && S.tube.on ? [['Output power', tubeRes.P1max, (v: any) => v >= 0, 'W'], ['Idle current', tubeRes.Iq ?? tubeRes.P.Iq, (v: any) => v > 0, 'A'], ['Plate efficiency', tubeRes.effF, (v: any) => !(v > 100), '%']] : [])];
  insane.forEach(([nm, v, ok, u]: any) => { if (typeof v !== 'number' || !isFinite(v) || !ok(v)) add('Inputs', 'rainbow', 'Result that cannot be physical', `${TR(nm)} = ${typeof v === 'number' && isFinite(v) ? fx(v, 3) : String(v)} ${u}`, 'must hold for a physical design', 'Check the inputs that feed it; a model pushed far outside its range can return nonsense.'); });
  // thermal and efficiency
  const Tg = Math.min(40, el.dTmax);
  chk('Heat and efficiency', 'Temperature rise', r.dT, fx(r.dT, 0) + ' °C' + (r.guitar ? ` (${fx(100 * r.duty, 0)} % overdrive)` : ''), [0.75 * Tg, Tg, 55], ' °C', true, 65, 'Lower J, a larger core, or less copper loss.', '65 °C is the class A (105 °C) insulation limit at 40 °C ambient');
  const Pr = opt ? el.P : r.VA, eLim = Pr >= 20 ? [90, 85] : Pr >= 5 ? [85, 80] : [80, 70];
  chk('Heat and efficiency', 'Efficiency at full power', r.eff, fx(r.eff, 1) + ' %', [eLim[0] + 3, eLim[0], eLim[1]], ' %', false, null, 'Thicker wire (lower J), lower flux, or a larger core.', 'at this power');
  if (opt && q) chk('Heat and efficiency', 'Insertion loss', -q.ins, fx(-q.ins, 2) + ' dB', [0.3, 0.5, 1], ' dB', true, null, 'Lower winding resistance.');
  const ratio = r.Pcu / Math.max(r.Pcore, 1e-9);
  if (ratio > 20 || ratio < 0.05) add('Heat and efficiency', 'yellow', 'Copper / core loss', `${SI(r.Pcu, 'W')} / ${SI(r.Pcore, 'W')} (${fx(ratio, 1)} ×)`, 'efficiency peaks near 1 : 1; OPTs usually run copper-heavy', ratio > 20 ? 'Copper dominates: thicker wire, fewer turns (higher B), or a larger window.' : 'Core loss dominates: lower B or thinner laminations.');
  // windings
  const Jmax = Math.max(...r.rows.map((w: any) => w.J)), Jw = r.rows.find((w: any) => w.J === Jmax);
  chk('Windings', 'Highest current density', Jmax, `${fx(Jmax, 2)} A/mm² (${esc(Jw.id)})`, [2.5, 3, 4.5], ' A/mm²', true, 8, 'Thicker wire or more strands.', 'natural cooling; short duty tolerates more');
  const fill = g.type === 'EI' ? 100 * r.b.build / g.w : 100 * 2 * r.b.build / g.ID;
  chk('Windings', g.type === 'EI' ? 'Window fill (build / width)' : 'Hole used (2 × build / ID)', fill, fx(fill, 0) + ' %', g.type === 'EI' ? [75, 85, 95] : [60, 70, 85], ' %', true, null, 'Larger core, thinner wire, or fewer turns.', g.type === 'EI' ? 'above 100 % it does not fit' : 'leave room for the shuttle');
  const Vt = r.Vp * Math.SQRT2 * (r.kf || 1) / r.Np;
  let worst: any = null; r.b.sections.forEach((s: any) => s.layers.forEach((L?: any, i?: any) => { if (!i) return; const V = 2 * L.n * Vt, t = S.ins.tl + 2 * (L.dins - L.d) * 1e3 / 2; const e = V / Math.max(t, 1e-3) / 1e3; if (!worst || e > worst.e) worst = { e, V, t, id: r.W[s.k].id }; }));
  if (worst) chk('Windings', 'Layer-to-layer stress', worst.e, `${fx(worst.V, 0)} V pk over ${fx(worst.t, 3)} mm = ${fx(worst.e, 1)} kV/mm (${esc(worst.id)})`, [3, 5, 8], ' kV/mm', true, 12, 'Thicker interlayer insulation or fewer turns per layer (more sections).', 'working stress for film insulation');
  if (opt && tubeRes && S.tube && S.tube.on) { const Vb = tubeRes.P.Vb, Vpk = Vb + (S.topo === 'PP' ? 2 : 1) * Vb, test = 2 * Vpk + 1000; add('Windings', 'info', 'Primary to secondary', `up to ≈ ${fx(Vpk, 0)} V pk (B+ ${fx(Vb, 0)} V plus the swing)`, `hi-pot test ≈ ${fx(test / 1000, 1)} kV (2V + 1 kV)`, `Section insulation ${S.ins.ts} mm.`); }
  // magnetics
  chk('Magnetics', 'Peak flux at the lowest full-power frequency', r.Bpk, `${fx(r.Bpk, 2)} T (B_dc ${fx(r.Bdc, 2)} + B_ac ${fx(r.Bac, 2)})`, [0.9 * el.Bmax, el.Bmax, Math.min(1.1 * el.Bmax, 0.9 * m.Js)], ' T', true, 0.97 * m.Js, 'More turns, larger core area, or a larger gap.', `your limit ${fx(el.Bmax, 2)} T; black is saturation (0.97 J_s): current spikes`);
  if (S.dc && Math.abs(r.Bdc) > 0.05) chk('Magnetics', 'DC flux', r.Bdc / m.Js, `${fx(r.Bdc, 2)} T (${fx(100 * r.Bdc / m.Js, 0)} % of J_s)`, [0.4, 0.6, 0.75], ' J_s', true, null, 'Larger gap or core area.');
  if (r.lg > 0) chk('Magnetics', 'Gap fringing', r.Ff, `gap ${fx(r.lg * mm, 2)} mm, F_f ${fx(r.Ff, 2)}`, [1.15, 1.3, 1.6], '', true, null, 'Larger core area or split the gap in both legs.', 'F_f (gap ≪ √A_c)');
  if (opt) {
    const iL = r.Vp / el.Raa, ratioI = 100 * r.wave.rms / Math.max(iL, 1e-12);
    chk('Magnetics', 'Magnetizing ÷ load current at f_pw', ratioI, fx(ratioI, 0) + ' %', [15, 30, 45], ' %', true, null, 'More inductance: more turns, more core area, or a smaller gap.', 'keeps the tube load line straight at the lowest note');
  } else {
    const Ifl = r.W.filter((w: any) => w.role === 'pri').reduce((a?: any, w?: any) => a + w.Iac, 0), I0 = Math.hypot(r.wave.rms, r.Pcore / r.Vp), pc = 100 * I0 / Math.max(Ifl, 1e-9);
    chk('Magnetics', 'No-load current', pc, `${SI(I0, 'A')} (${fx(pc, 0)} % of full load)`, [5, 10, 18], ' %', true, null, 'Lower B or a better core material.');
    chk('Magnetics', 'Peak flux at +10 % line', r.Bpk * 1.1 / m.Js, `${fx(r.Bpk * 1.1, 2)} T (${fx(110 * r.Bpk / m.Js, 0)} % of J_s)`, [0.85, 0.92, 0.95], ' J_s', true, 1, 'More primary turns.', 'black: saturates on high mains (inrush and overheating)');
    if (r.reg) { const wr = Math.max(...r.reg.filter(Boolean).map((x: any) => x.reg)); chk('Heat and efficiency', 'Worst regulation', wr, fx(wr, 1) + ' %', [6, 10, 15], ' %', true, null, 'Lower winding resistance.'); }
  }
  // response
  if (opt && q) {
    chk('Response', 'Low −3 dB', q.fL ? q.fL / el.f : 0, q.fL ? `${SI(q.fL, 'Hz')} (${fx(q.fL / el.f, 2)} × f_pw)` : '< 1 Hz', [0.35, 0.5, 1], ' × f_pw', true, null, 'More inductance or a lower source resistance.');
    chk('Response', 'High −3 dB', q.fH ? q.fH / 1e3 : 2000, q.fH ? SI(q.fH, 'Hz') : '> 2 MHz', [30, 20, 10], ' kHz', false, null, 'Interleave more, fewer turns, thinner insulation.', '10 kHz is enough for guitar');
    chk('Response', 'HF resonance peak', q.peak, fx(q.peak, 1) + ' dB', [0.5, 1, 3], ' dB', true, null, 'Lower source resistance, less capacitance, or a Zobel on the secondary.', 'above 3 dB it rings');
    const i20 = q.fr.findIndex((f: any) => f >= 2e4), rr = i20 > 0 ? Math.max(q.rp[i20], q.rs[i20]) : 1;
    chk('Response', 'R_ac / R_dc at 20 kHz', rr, fx(rr, 2) + ' ×', [1.2, 1.5, 3], ' ×', true, null, 'Thinner wire in more strands, fewer layers per section.');
  }
  // tube
  if (opt && tubeRes && S.tube && S.tube.on) { const t = tubeRes, Pa = t.P.model.Pa, tri = TUBE.isTri(t.P.model), PB = [60, 70, 85], dsv = tubeData(S.tube);
    chk('Tube stage', 'Plate dissipation at maximum drive', 100 * t.tF.Pa / Pa, `${fx(t.tF.Pa, 1)} W of ${Pa} W`, PB, ' %', true, 100, 'Lower idle current or B+.', '% of the rating');
    chk('Tube stage', 'Plate dissipation idle', 100 * t.q.ip * t.q.vpk / Pa, `${fx(t.q.ip * t.q.vpk, 1)} W of ${Pa} W`, PB, ' %', true, 100, 'Lower idle current.', '% of the rating');
    if (!tri && t.P.model.Pg2 > 0) { const Pg = Math.max(t.tA.Pg2, t.tF.Pg2); chk('Tube stage', 'Screen dissipation', 100 * Pg / t.P.model.Pg2, `${fx(Pg, 2)} W of ${t.P.model.Pg2} W`, PB, ' %', true, 100, 'A screen resistor, lower screen voltage, or less drive into the knee.', '% of the rating'); }
    if (dsv && dsv.Va > 0) { const Vpk0 = t.P.Vb - (t.Vk || 0); chk('Tube stage', 'Plate voltage against the rating', 100 * Vpk0 / dsv.Va, `${fx(Vpk0, 0)} V of ${dsv.Va} V`, [80, 92, 100], ' %', true, 100, 'Lower B+.', 'idle plate-to-cathode voltage against the datasheet maximum'); }
    if (dsv && dsv.Vg2 > 0 && !tri) { const md = g2Mode(S.tube), Vs = md === 'pent' || md === 'wind' ? (S.tube.sameVs ? t.P.Vb : t.P.Vs) : t.P.Vb, Vsk = Vs - (t.Vk || 0); if (md !== 'tri') chk('Tube stage', 'Screen voltage against the rating', 100 * Vsk / dsv.Vg2, `${fx(Vsk, 0)} V of ${dsv.Vg2} V`, [80, 92, 100], ' %', true, 100, 'A lower screen supply, or a separate screen winding with less voltage.', 'idle screen-to-cathode voltage against the datasheet maximum'); }
    // bias part and input network
    const b = t.bp || { bm: 'fixed' }, n = stageNet(t), v = n.v, sc = stageCurve(t);
    if (b.bm !== 'fixed') {
      const rate = +S.tube.Prate > 0 ? +S.tube.Prate : null, Pw = Math.max(b.P.A, b.P.F), nm = b.bm === 'cath' ? 'R_k dissipation' : 'Zener dissipation';
      if (rate) chk('Tube stage', nm, 100 * Pw / rate, `${fx(Pw, 2)} W of ${rate} W (idle ${fx(b.P.idle, 2)} W)`, [40, 50, 75], ' %', true, 100, b.bm === 'cath' ? 'A higher-rated resistor (or two in parallel).' : 'A higher-rated zener, or share the current with a resistor in parallel.', '% of the part’s rating');
      else add('Tube stage', 'info', nm, `${fx(Pw, 2)} W (idle ${fx(b.P.idle, 2)} W)`, 'enter the part’s rating');
      if (b.bm === 'cath') { const sh = 100 * (b.VkF - b.Vk) / Math.max(b.Vk, 1e-9); chk('Tube stage', 'Bias shift at maximum drive', sh, `V_k ${fx(b.Vk, 1)} → ${fx(b.VkF, 1)} V (+${fx(sh, 0)} %)`, [5, 10, 20], ' %', true, null, 'More idle current (more class A), separate R_k per tube does not help; fixed or zener bias holds the bias.', 'class AB with a bypassed R_k loses power as the bias shifts'); }
    }
    if (v.RgMax != null) chk('Tube stage', 'Grid leak against the datasheet maximum', n.Rg / (v.RgMax * 1e3), `${SI(n.Rg, 'Ω')} of ${SI(v.RgMax * 1e3, 'Ω')}`, [0.7, 1, 1.2], ' × max', true, null, 'A smaller R_g (and a larger C_c to keep the bass).', 'above the maximum, grid current can run the tube away');
    else add('Tube stage', 'info', 'Grid leak against the datasheet maximum', SI(n.Rg, 'Ω'), 'datasheet maximum not known', 'Enter R_g max from the datasheet in the Connection tab.');
    if (v.Cin == null) add('Tube stage', 'info', 'Input capacitance unknown', '?', 'needed for the grid-stopper roll-off', 'Enter C_in and C_ga from the datasheet in the Connection tab.');
    chk('Tube stage', 'Tube stage high −3 dB', sc.fH ? sc.fH / 1e3 : 2000, sc.fH ? SI(sc.fH, 'Hz') : '> 2 MHz', [60, 40, 15], ' kHz', false, null, 'A smaller grid stopper or a lower driver resistance.', 'keep the stopper and Miller C out of the audio band');
    chk('Tube stage', 'Tube stage low −3 dB', sc.fL ? sc.fL / el.f : 0, sc.fL ? `${SI(sc.fL, 'Hz')} (${fx(sc.fL / el.f, 2)} × f_pw)` : '< 1 Hz', [0.35, 0.5, 1], ' × f_pw', true, null, 'A larger coupling capacitor or grid leak, or a larger cathode bypass capacitor.');
    if (q) { const rp = respParts(q); if (rp && rp.all) {
      chk('Response', 'Combined low −3 dB', rp.all.fL ? rp.all.fL / el.f : 0, rp.all.fL ? `${SI(rp.all.fL, 'Hz')} (${fx(rp.all.fL / el.f, 2)} × f_pw)` : '< 1 Hz', [0.35, 0.5, 1], ' × f_pw', true, null, 'Whichever corner is highest: the transformer, the coupling capacitor or the cathode bypass.');
      chk('Response', 'Combined high −3 dB', rp.all.fH ? rp.all.fH / 1e3 : 2000, rp.all.fH ? SI(rp.all.fH, 'Hz') : '> 2 MHz', [30, 20, 10], ' kHz', false, null, 'Whichever corner is lowest: transformer leakage and capacitance, or the grid stopper with the Miller capacitance.', '10 kHz is enough for guitar'); } }
    if (drvOn()) { const dr = drvRun(); if (dr) {
      const pr = dr.pre; if (pr) {
        const ph = 20 * Math.log10(pr.outMax / Math.max(pr.need, 1e-9)), pm = 100 * pr.Pa[0] / pr.D.model.Pa, pt = pr.thd[0] || 0;
        chk('Preamp', 'Preamp headroom', ph, `${fx(pr.outMax, 1)} V pk for ${fx(pr.need, 2)} V pk (${fx(ph, 1)} dB)`, [6, 3, 0], ' dB', false, null, 'More preamp B+, a larger plate load, or a cathode resistor that centres the operating point.', 'above the input the driver needs');
        chk('Preamp', 'Preamp plate dissipation', pm, `${fx(pr.Pa[0], 2)} W of ${pr.D.model.Pa} W`, PB, ' %', true, 100, 'A larger plate load or cathode resistor (less current).', '% of the rating');
        chk('Preamp', 'Preamp distortion at full drive', pt, fx(pt, 3) + ' %', [0.5, 1, 3], ' %', true, null, 'Leave R_k unbypassed (local feedback), raise B+, or move the operating point away from grid current and cutoff.', 'guitar amps tolerate more');
        if (pr.Q.Vk > 25 && pr.D.model.Vhk > 0) chk('Preamp', 'Preamp heater–cathode voltage', 100 * pr.Q.Vk / pr.D.model.Vhk, `${fx(pr.Q.Vk, 0)} V of ${pr.D.model.Vhk} V`, [60, 80, 95], ' %', true, 100, 'Elevate the heater supply (a DC offset on the heater winding) or use a tube with a higher rating.', '% of the datasheet heater–cathode maximum');
      }
      const h = 20 * Math.log10(dr.outMax / Math.max(dr.need, 1e-9)), Pm = 100 * Math.max(...dr.Pa) / dr.D.model.Pa, th = Math.max(...dr.thd, 0);
      chk('Driver', 'Driver headroom', h, `${fx(dr.outMax, 1)} V pk for ${fx(dr.need, 1)} V pk (${fx(h, 1)} dB)`, [6, 3, 0], ' dB', false, null, 'More driver B+, a larger plate load, a higher-current operating point, or a topology with more swing (long-tailed pair rather than cathodyne).', 'above the drive the output stage needs');
      chk('Driver', 'Driver plate dissipation', Pm, `${dr.Pa.map((p: any) => fx(p, 2)).join(' / ')} W of ${dr.D.model.Pa} W`, PB, ' %', true, 100, 'A larger plate load or cathode resistor (less current).', '% of the rating');
      chk('Driver', 'Driver distortion at full drive', th, fx(th, 2) + ' %', [0.5, 1, 3], ' %', true, null, 'More headroom (higher B+), local feedback (unbypassed R_k), or a more linear tube.', 'guitar amps tolerate more');
      if (dr.nOut === 2) { const dv = 100 * Math.abs(1 - dr.balance); chk('Driver', 'Driver balance', dv, `${fx(dr.balance, 3)} (${fx(dv, 1)} %)`, [1, 2, 5], ' %', true, null, dr.D.topo === 'ltp' ? 'Raise R_a2 a little against R_a1, or a larger tail resistor (or a current-source tail).' : 'Equal plate and cathode loads; the cathodyne stays balanced only while both outputs see the same load.'); }
      if (dr.Q.Vk > 25 && dr.D.model.Vhk > 0) chk('Driver', 'Driver heater–cathode voltage', 100 * dr.Q.Vk / dr.D.model.Vhk, `${fx(dr.Q.Vk, 0)} V of ${dr.D.model.Vhk} V`, [60, 80, 95], ' %', true, 100, 'Elevate the heater supply (a DC offset on the heater winding) or use a tube with a higher rating.', '% of the datasheet heater–cathode maximum');
      const c = gainChain(); if (c) { const sens = c.vin / Math.SQRT2, tgt = +(S.tube.drv.sens) || 1, mg = 20 * Math.log10(tgt / sens);
        chk('Driver', 'Input sensitivity', mg, `${fx(sens, 3)} V rms for full power (target ${fx(tgt, 2)} V)`, [6, 0, -6], ' dB', false, null, mg >= 0 ? `${fx(mg, 1)} dB to spare for global feedback.` : `Add about ${fx(-mg, 1)} dB of gain: a preamp stage, more preamp gain, or a higher-μ driver.`, 'margin against the target'); }
    } }
    if (t.a2F) add('Tube stage', 'yellow', 'Maximum drive past grid-current onset', `${fx(t.Vf - t.Vmax, 1)} V (${fx(20 * Math.log10(t.Vf / t.Vmax), 1)} dB) past the onset`, 'class A1 unless the driver supplies grid current', 'Lower the maximum drive, or design the driver for grid current (cathode follower, low-impedance drive); the model ignores grid current.'); }
  return D;
}
const DRV_TOPOS = [
  { k: 'cc', out: 'se', name: 'Common cathode' },
  { k: 'ltp', out: 'diff', name: 'Long-tailed pair' },
  { k: 'cath', out: 'diff', name: 'Cathodyne (split load)' },
  { k: 'xfmr', out: 'diff', name: 'Common cathode into an interstage transformer, split secondary', later: true },
  { k: 'para', out: 'diff', name: 'Floating paraphase', later: true }
];
const DRV_DEF: Record<string, any> = {
  cc: { key: '12AX7', Vb: 300, Ra: 100, Rk: 1500, Ck: 22 },
  ltp: { key: '12AT7', Vb: 400, Ra: 82, Ra2: 100, Rk: 1000, Rt: 10 },
  cath: { key: '12AU7', Vb: 350, Rl: 47, Rb: 1500 }
};
const DRV_COUPLING = [['cap', 'Capacitive'], ['dc', 'DC (direct)'], ['xfmr', 'Interstage transformer']];
const opsIn = () => S.topo === 'PP' ? 'diff' : 'se';
function ensureDrv(): any {
  const t = S.tube; if (!t) return null;
  if (!t.drv) t.drv = { on: true, coupling: 'cap', inMode: 'se', Rs: 1, sens: 1, Cgk: '', Cga: '', Vhk: '' };
  const d = t.drv, ok = DRV_TOPOS.find((x: any) => x.k === d.topo && !x.later && x.out === opsIn());
  if (!ok) { d.topo = opsIn() === 'diff' ? 'ltp' : 'cc'; Object.assign(d, DRV_DEF[d.topo]); }
  ['Ra2', 'Rt', 'Rl', 'Rb', 'Ck'].forEach((k: any) => { if (d[k] == null) { const src = Object.values(DRV_DEF).find((o: any) => o[k] != null); d[k] = src[k]; } });
  return d;
}
function drvModel(d?: any): any {
  if (TUBE.DRV_PRESETS[d.key]) return TUBE.DRV_PRESETS[d.key];
  const e = d.key && d.key.startsWith('lib:') ? libAll().find((x: any) => 'lib:' + x.id === d.key) : null;
  return e && TUBE.isTri(e.model) ? { ...e.model, name: e.name, Cgk: 2, Cga: 2, Vhk: 200 } : TUBE.DRV_PRESETS['12AX7'];
}
function drvParams(): any {
  const d = ensureDrv(), M0 = drvModel(d), num = (v?: any, x?: any) => v !== '' && v != null && isFinite(+v) && +v >= 0 ? +v : x;
  const model = { ...M0, Cgk: num(d.Cgk, M0.Cgk), Cga: num(d.Cga, M0.Cga), Vhk: num(d.Vhk, M0.Vhk) };
  return { topo: d.topo, model, Vb: +d.Vb, Ra: d.Ra * 1e3, Ra2: d.Ra2 * 1e3, Rk: +d.Rk, Ck: d.Ck * 1e-6, Rt: d.Rt * 1e3, Rl: d.Rl * 1e3, Rb: +d.Rb,
    Rgn: Math.max(1e3, numOr(S.tube.Rg, 100) * 1e3), Rs: num(d.Rs, 0) * 1e3, inMode: d.topo === 'ltp' && !(S.tube.pre && S.tube.pre.on) ? d.inMode : 'se', coupling: d.coupling };
}
// ---------- preamp: a common-cathode triode ahead of the driver, capacitively coupled into its grid ----------
const PRE_TUBES = ['12AX7', '12AT7'];
const PRE_DEF: Record<string, any> = { '12AX7': { Ra: 100, Rk: 1500 }, '12AT7': { Ra: 47, Rk: 1000 } };
function ensurePre(): any {
  const t = S.tube; if (!t) return null;
  const d0: any = { on: false, key: '12AX7', Vb: 300, Ra: 100, Rk: 1500, Ck: 22, Cc: 0.047, Rg: 1000, Rs: 10, Cgk: '', Cga: '', Vhk: '' };
  if (!t.pre || typeof t.pre !== 'object') t.pre = {};
  Object.keys(d0).forEach((k: any) => { if (t.pre[k] == null) t.pre[k] = d0[k]; });
  return t.pre;
}
const preOn = () => drvOn() && !!(S.tube.pre && S.tube.pre.on);
function preParams(drvD?: any, drvB?: any): any {
  const p = ensurePre(), M0 = drvModel(p), num = (v?: any, x?: any) => v !== '' && v != null && isFinite(+v) && +v >= 0 ? +v : x;
  const model = { ...M0, Cgk: num(p.Cgk, M0.Cgk), Cga: num(p.Cga, M0.Cga), Vhk: num(p.Vhk, M0.Vhk) }, Rg = p.Rg * 1e3;
  return { topo: 'cc', model, Vb: +p.Vb, Ra: p.Ra * 1e3, Rk: +p.Rk, Ck: p.Ck * 1e-6, Cc: p.Cc * 1e-6, Rg, Rgn: TUBE.drvInputR(drvD, drvB.Q, Rg), Rs: num(p.Rs, 0) * 1e3 };
}
let preMemo: any = { k: '', r: null }, preBaseMemo: any = { k: '', b: null };
// the preamp has to deliver the driver's input signal; its output resistance, with the driver's input resistance, is what
// then drives the driver's input capacitance
function preSolve(drvD?: any, drvB?: any, drvNeed?: any): any {
  try {
    const D = preParams(drvD, drvB), kb = JSON.stringify(D);
    if (preBaseMemo.k !== kb) preBaseMemo = { k: kb, b: TUBE.driverBase(D) };
    const B = preBaseMemo.b, h = TUBE.coupH(D.Cc, B.ss.Zout[0], D.Rgn, 1000), need = drvNeed / Math.max(Math.hypot(h.r, h.i), 1e-6);
    const k = JSON.stringify([D, Math.round(need * 50) / 50]);
    if (preMemo.k !== k) preMemo = { k, at: TUBE.driverAt(D, B, need) };
    const Zo = B.ss.Zout[0];
    return { ...B, ...preMemo.at, D, need, Zsrc: Zo * D.Rgn / (Zo + D.Rgn), fc: 1 / (2 * Math.PI * D.Cc * (Zo + D.Rgn)) };
  } catch (e) { console.error(e); return null; }
}
let drvMemo: any = { k: '', r: null }, drvBaseMemo: any = { k: '', b: null };
function drvOn(): any { return tubeOn() && S.tube.drv && S.tube.drv.on; }
function drvRun(): any {
  if (!drvOn() || !tubeRes) return null;
  // the operating point and headroom are cached per driver; the distortion at the required level is refreshed when that level
  // moves by more than ½ V
  const D = drvParams(), need = tubeRes.Vf, kb = JSON.stringify(D), k = JSON.stringify([D, Math.round(need * 2) / 2]);
  try {
    if (drvBaseMemo.k !== kb) drvBaseMemo = { k: kb, b: TUBE.driverBase(D) };
    if (drvMemo.k !== k) drvMemo = { k, at: TUBE.driverAt(D, drvBaseMemo.b, need) };
    const r = { ...drvBaseMemo.b, ...drvMemo.at, D, need, pre: null };
    if (preOn()) { r.pre = preSolve(D, drvBaseMemo.b, r.vinNeed); if (r.pre) r.D = { ...D, Rs: r.pre.Zsrc }; }
    return r;
  } catch (e) { console.error(e); return null; }
}
// the driver feeds the output stage's input network: its output resistance replaces the typed driver resistance
function drvZout(): any { const r = drvRun(); return r ? Math.max(...r.ss.Zout) : null; }

// ---------- Driver tab ----------
function gainChain(): any {
  const r = tubeRes; if (!r) return null; const dr = drvOn() ? drvRun() : null;
  const out = S.W.find((w: any) => w.role === 'out'), Z = out && out.spec === 'Z' ? +out.val : 8, P = r.P1max, pp = r.P.topo === 'PP';
  const Vg = r.Vf, Vpri = Math.sqrt(2 * P * r.P.Raa), Vspk = Math.sqrt(2 * P * Z);
  const st: any = [];
  const pre = dr && dr.pre;
  if (pre) st.push({ name: TR('Preamp') + ' (' + esc(pre.D.model.name.split(' /')[0]) + ')', vin: pre.vinNeed, vout: dr.vinNeed });
  if (dr) st.push({ name: TR('Driver') + ' (' + TR(DRV_TOPOS.find((x: any) => x.k === dr.D.topo)!.name) + ')', vin: dr.vinNeed, vout: Vg });
  st.push({ name: TR('Output stage, grid to ' + (pp ? 'plate to plate' : 'plate')), vin: Vg, vout: Vpri });
  st.push({ name: TR('Output transformer'), vin: Vpri, vout: Vspk });
  const vin = pre ? pre.vinNeed : dr ? dr.vinNeed : Vg;
  return { st, vin, Vspk, P, Z, dr };
}

/** Bind the pipeline to a session (the current case is stores[key]). */
function bind(sess: Session, tr?: Tr) { stores = sess.stores; key = sess.key; proj = sess.proj; S = stores[key]; if (tr) TR = tr; }

/** The legacy compute(): migrate, run and link the tube stage, then design the transformer. Mutates the case like legacy. */
function compute(sess: Session, tr?: Tr): Outcome {
  bind(sess, tr);
  if (S.app === "OPT") ensureTube();
  ensureEl();
  if (tubeOn()) { runTube(); linkTube(); } else tubeRes = null;
  if (!(S.tube && S.tube.on && S.tube.link && tubeRes)) { S.el.cuK = 1; S.el.kSrc = null; }
  let r: any;
  try { r = TX.design(JSON.parse(JSON.stringify(S))); }
  catch (e: any) { return fatalOutcome(String(e && e.message || e)); }
  if (r.fatal) return fatalOutcome(r.fatal.join(" "));
  if (tubeRes && r.resp) {
    tubeRes.fL = r.resp.fL; tubeRes.fLP = null;
    if (S.tube.link) { try { const alt = JSON.parse(JSON.stringify(S)); alt.el.Rsrc = tubeRes.ssP.Rsrc; alt.el.cuK = tubeRes.ssP.phi != null ? tubeRes.ssP.phi : 1; const a = TX.design(alt); tubeRes.fLP = a.resp ? a.resp.fL : null; } catch {} }
  }
  const diag: Diagnostic[] = diagnostics(r);
  const resp = r.resp ? respParts(r.resp) : null;
  const pt = S.app === "PT" && S.el.stageLink !== false ? linkPT() : null;
  const drv = drvOn() ? drvRun() : null;
  return { fatal: null, r: r as DesignResult, diag, resp, pt, hasDriver: !!drv, hasPreamp: !!(drv && drv.pre) };
}

return { bind, compute, ensureEl, ensureTube, runTube, linkTube, linkPT, diagnostics, respParts, respView, stageCurve, drvRun, gainChain, tubeData, g2Mode,
  get tubeRes() { return tubeRes; }, get S() { return S; } };
}
export type Pipeline = ReturnType<typeof createPipeline>;
export type { Outcome };
