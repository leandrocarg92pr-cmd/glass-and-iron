// ===== Materials and starting designs =====
const MATERIALS = {
  'GO-T':  { name: 'Grain-oriented 0.35 mm (toroid / C-core)', Js: 1.95, mui: 2000, mum: 60000, Hr: 8,  p: 2,   rho: 48e-8, d: 0.35, dens: 7650, kh: 0.0051, beta: 1.9, kex: 2.3e-4, Blim: 1.7, hyst: true, jaK: 0, jaC: 0.2, jaBR: 0.1 },
  'GO-EI': { name: 'Grain-oriented 0.35 mm in EI stack',       Js: 1.95, mui: 1200, mum: 15000, Hr: 15, p: 2,   rho: 48e-8, d: 0.35, dens: 7650, kh: 0.008,  beta: 1.9, kex: 3e-4, Blim: 1.6, hyst: true, jaK: 0, jaC: 0.2, jaBR: 0.1 },
  'NO35':  { name: 'Non-oriented 0.35 mm (M330-35A / M19)',    Js: 1.6,  mui: 600,  mum: 11000, Hr: 25, p: 2,   rho: 52e-8, d: 0.35, dens: 7650, kh: 0.0178, beta: 2.0, kex: 6.2e-4, Blim: 1.45, hyst: true, jaK: 0, jaC: 0.2, jaBR: 0.1 },
  'NO50':  { name: 'Non-oriented 0.5 mm (M800-50A)',           Js: 1.6,  mui: 500,  mum: 7000,  Hr: 30, p: 2,   rho: 30e-8, d: 0.5,  dens: 7700, kh: 0.035,  beta: 2.0, kex: 1e-3, Blim: 1.45, hyst: true, jaK: 0, jaC: 0.2, jaBR: 0.1 },
  'NI50':  { name: '50 % nickel-iron 0.1 mm',                  Js: 1.55, mui: 6000, mum: 80000, Hr: 3,  p: 2.5, rho: 45e-8, d: 0.1,  dens: 8250, kh: 0.003,  beta: 2.0, kex: 1e-4, Blim: 1.2, hyst: true, jaK: 0, jaC: 0.3, jaBR: 0.05 },
  'NI80':  { name: '80 % nickel-iron (mu-metal) 0.1 mm',       Js: 0.78, mui: 40000, mum: 200000, Hr: 0.5, p: 2.5, rho: 55e-8, d: 0.1, dens: 8700, kh: 0.001, beta: 2.0, kex: 5e-5, Blim: 0.6, hyst: true, jaK: 0, jaC: 0.3, jaBR: 0.05 }
};
const INS = { tb: 1.0, marg: 2, tl: 0.05, ts: 0.15, to: 0.2, er: 3.0, grade: 2, pf: 1.03, T: 60 };
const _TP = typeof TUBE !== 'undefined' ? TUBE : require('./tube.js');
function tubeDefault(topo) {
  const pp = topo === 'PP';
  return { on: true, link: true, key: 'EL34', model: { ..._TP.PRESETS.EL34 }, Vb: pp ? 430 : 300, Vs: pp ? 430 : 300, sameVs: true,
    Iq: pp ? 0.05 : 0.075, Raa: pp ? 6600 : 3000, Vpmax: pp ? 595 : 525, loadMode: 'Raa', x: 0.43, c: 0, drive: 1, axV: 0, axI: 0, img: null, Vg2ref: 250, gstep: 0, curves: 'sheet' };
}
function template(app, topo, core) {
  const ei = { a: 32, S: 45, w: 16, h: 48, kst: 0.95, custom: false, ratio: 1.25 };
  const tor = { OD: 100, ID: 55, HT: 40, kst: 0.95 };
  const base = { app, topo, core, dc: true, gapMode: 'auto', ei, tor, gap: { lg: 0.3, resid: 0.02 }, ins: { ...INS }, Csh: '', tube: app === 'OPT' ? tubeDefault(topo) : null };
  if (app === 'PT') {
    return { ...base, topo: 'SE', dc: false, gapMode: 'none', matKey: core === 'EI' ? 'NO35' : 'GO-T', mat: { ...MATERIALS[core === 'EI' ? 'NO35' : 'GO-T'] },
      ei: { ...ei, a: 32, S: 45 }, tor: { ...tor, ID: 50 }, ins: { ...INS, ts: 0.3, to: 0.3 },
      el: { Vline: 220, f: 50, Bac: core === 'EI' ? 1.3 : 1.55, Bmax: core === 'EI' ? 1.45 : 1.7, BacPct: core === 'EI' ? 90 : 91, BpkPct: 100, Rline: 0, autoN: true, nMode: 'B', wireAuto: true, J: 2.5, fill: 85, dTmax: 40, Np: 600, P: 0, Raa: 1, Rsrc: 0, Idc: 0, imb: 0, ppClass: 'A', Presp: 1 },
      W: [
        { id: 'P', role: 'pri', spec: 'share', share: 1, val: '', d: 0.5, st: 1, par: false, pol: 1, I: '', Idc: '' },
        { id: 'HV', role: 'out', spec: 'V', val: 300, d: 0.35, st: 1, par: false, pol: -1, I: 0.2, Idc: '' },
        { id: 'H', role: 'out', spec: 'V', val: 6.3, d: 1.6, st: 1, par: false, pol: -1, I: 4, Idc: '' },
        { id: 'R', role: 'out', spec: 'V', val: 5, d: 1.12, st: 1, par: false, pol: -1, I: 2, Idc: '' }
      ], build: 'P, HV, H, R' };
  }
  if (topo === 'SE') {
    return { ...base, gapMode: 'auto', matKey: core === 'EI' ? 'GO-EI' : 'GO-T', mat: { ...MATERIALS[core === 'EI' ? 'GO-EI' : 'GO-T'] },
      ei: { ...ei, a: 32, S: 45 },
      el: { rating: 'guitar', duty: 100, leakCorr: 'rogowski', leakK: 0.87, P: 8, Raa: 3000, Rsrc: 1000, f: 65, Bac: 0.55, Bmax: 1.5, BacPct: 34, BpkPct: 94, Idc: 0.08, imb: 0, ppClass: 'A', Presp: 1, autoN: true, nMode: 'fL', fLt: 35, wireAuto: true, J: 2.5, fill: 85, dTmax: 40, Np: 1700, Vline: 0, Rline: 0 },
      W: [
        { id: 'P', role: 'pri', spec: 'share', share: 1, val: '', d: 0.3, st: 1, par: false, pol: 1, I: '', Idc: '' },
        { id: 'S', role: 'out', spec: 'Z', val: 8, d: 0.8, st: 1, par: true, pol: -1, I: '', Idc: '' }
      ], build: 'P, S, P, S, P' };
  }
  return { ...base, gapMode: 'none', matKey: core === 'EI' ? 'GO-EI' : 'GO-T', mat: { ...MATERIALS[core === 'EI' ? 'GO-EI' : 'GO-T'] },
    ei: { ...ei, a: 38, S: 50 },
    el: { rating: 'guitar', duty: 100, leakCorr: 'rogowski', leakK: 0.87, P: 30, Raa: 6600, Rsrc: 3000, f: 65, Bac: core === 'EI' ? 1.0 : 1.2, Bmax: 1.5, BacPct: core === 'EI' ? 62 : 71, BpkPct: core === 'EI' ? 94 : 88, Idc: 0.07, imb: core === 'EI' ? 5 : 0, ppClass: 'A', Presp: 1, autoN: true, nMode: 'fL', fLt: 35, wireAuto: true, J: 2.5, fill: 85, dTmax: 40, Np: 2800, Vline: 0, Rline: 0 },
    W: [
      { id: 'Pa', role: 'pri', spec: 'share', share: 1, val: '', d: 0.3, st: 1, par: false, pol: 1, I: '', Idc: '' },
      { id: 'Pb', role: 'pri', spec: 'share', share: 1, val: '', d: 0.3, st: 1, par: false, pol: 1, I: '', Idc: '' },
      { id: 'S', role: 'out', spec: 'Z', val: 8, d: 0.85, st: 1, par: true, pol: -1, I: '', Idc: '' }
    ], build: 'Pa, S, Pb, S, Pa, S, Pb' };
}
// classic complete designs: every check blue or green (the Diagnostics card), a starting point to vary
const CLASSICS = {
  '6v6pp': { label: '6V6GT push-pull, ≈ 15 W, clean', app: 'OPT', topo: 'PP', core: 'EI', make() {
    const d = template('OPT', 'PP', 'EI'), M = { ..._TP.PRESETS['6V6GT'] };
    d.tube = { ...tubeDefault('PP'), key: '6V6GT', model: M, Vb: 322, Vs: 262, sameVs: false, g2mode: 'pent', Iq: 0.03, Raa: 12000, Vpmax: 450, axV: 500, axI: 0.25, curves: 'vs', curvesV2: true,
      bmode: 'fixed', Rk: '', Ck: 100, kshare: 'shared', Vz: '', rz: 5, Cz: 0, Prate: 5, Rd: 10, Cc: 0.1, Rg: 82, Rgs: 1000, Cin: '', Cga: '', RgMax: '', tab: 'conn', atOnset: true, snap: true,
      drv: { on: true, coupling: 'cap', inMode: 'se', Rs: 1, sens: 1, Cgk: '', Cga: '', Vhk: '', topo: 'ltp', key: '12AT7', Vb: 320, Ra: 82, Ra2: 105, Rk: 1000, Rt: 10, Rl: 47, Rb: 1500, Ck: 22 },
      pre: { on: true, key: '12AT7', Vb: 300, Ra: 47, Rk: 1500, Ck: 0, Cc: 0.1, Rg: 1000, Rs: 10, Cgk: '', Cga: '', Vhk: '' } };
    d.el = { ...d.el, Raa: 12000, Idc: 0.03 };
    d.ei = { ...d.ei, S: 35 };   // a 50 mm stack runs the No-gap joint residual into the yellow band
    return d;
  } },
  // task 005: single-ended 300B, cathode drive from an EL34 triode (n_i 2), driver bias flattened with a zener plus resistor.
  // Task 006 layout: the cathode-driven topology (conn 'cd', the drive part in tube.cd), the voltage driver off; same numbers
  '300bkd': { label: '300B cathode drive, about 11 W', app: 'OPT', topo: 'SE', core: 'EI', make() {
    const d = template('OPT', 'SE', 'EI');
    d.tube = { ...tubeDefault('SE'), key: 'lib:classic-300B-ayumi', model: { ...AYUMI_300B }, Vb: 350, Vs: 350, Iq: 0.07, Raa: 3500, Vpmax: 450, axV: 600, axI: 0.2, tab: 'op', conn: 'cd',
      cd: { key: 'EL34T', Vb: 400, kmode: 'cc', Iqd: 35, ni: 2, Rip: 200, Ris: 40, kfb: 0, ks: -1, ka2: false, kvmax: '', kvpk: '', kal: 0.0879, kth: '',
        bal: { mode: 'flat', theta: '', alpha: 0.0879, Idq: 35, max: null, key: '' } },   // task 006b: flattened; key '' = take the current inputs
      drv: { on: false, coupling: 'cap', inMode: 'se', Rs: 1, sens: 1, Cgk: '', Cga: '', Vhk: '', topo: 'cc', key: '12AX7', Vb: 300, Ra: 100, Rk: 1500, Ck: 22 } };
    d.tube.Rg = 47;   // the 300B's grid-leak maximum is 50 kΩ (fixed bias)
    // a large core: 70 mA DC. Task 006: the source is the stage's Z_o (about 3 kΩ, not the 300B's r_p), so f_L 13 Hz gives about
    // the inductance the 5 Hz target gave against r_p
    d.el = { ...d.el, P: 11, Raa: 3500, Idc: 0.07, fLt: 13, J: 1.2 };
    d.ei = { ...d.ei, a: 50, S: 75 };
    return d;
  } }
};
// the library's Ayumi 300B (out/spice-tube-library.json), carried by the classic so it works without the library
const AYUMI_300B = { type: 'ayumi', tri: true, G0: 0.99996017, a1: 0.038949013, b1: -0.25159159, a2: 0.85636401, mu2: 3.6877954, e2: 1.7515916, C: 0.0011156138, mu: 4.3063409,
  K2: 0.00071191966, Kg: 0.00055780691, Kd: 0.00096815606, Pa: 40, Vh: 5, Ih: 1.2, ratingsFrom: 'built-in table', name: '300B (Ayumi)', notice: 'Copyright 2003--2008 by Ayumi Nakabayashi, All rights reserved.' };
if (typeof module !== 'undefined') module.exports = { MATERIALS, template, tubeDefault, CLASSICS };
