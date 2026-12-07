/* eslint-disable @typescript-eslint/no-explicit-any, prefer-const */
// Ported from the legacy engine.js with types only; the maths is unchanged (tests/baseline checks it).
import { TUBE } from './tube';
// ===== Transformer design engine =====
// Units inside the engine: SI (m, A, V, T, H, Ohm). UI dimensions are mm and converted here.
const MU0 = 4e-7 * Math.PI, EPS0 = 8.8541878e-12, RHO_CU20 = 1.724e-8, ALPHA_CU = 0.00393, DENS_CU = 8960;
const SQ2 = Math.SQRT2, PI = Math.PI;

// ---------- complex helpers ----------
const cx = (r?: any, i: any = 0) => ({ r, i });
const cadd = (a?: any, b?: any) => cx(a.r + b.r, a.i + b.i);
const cmul = (a?: any, b?: any) => cx(a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r);
const cdiv = (a?: any, b?: any) => { const d = b.r * b.r + b.i * b.i; return cx((a.r * b.r + a.i * b.i) / d, (a.i * b.r - a.r * b.i) / d); };
const cabs = (a: any) => Math.hypot(a.r, a.i);
const cpar = (a?: any, b?: any) => cdiv(cmul(a, b), cadd(a, b));

// ---------- material: B = mu0*H + J(H), J = mu0*M ----------
// chi(H) blends initial (Rayleigh-region) susceptibility into maximum susceptibility;
// J saturates with a generalized knee u/(1+u^p)^(1/p).
function chi(a?: any, m?: any): any { return (m.mum - 1) - ((m.mum - 1) - (m.mui - 1)) * Math.exp(-a / m.Hr); }
function Jof(H?: any, m?: any): any {
  const a = Math.abs(H); if (a === 0) return 0;
  const u = chi(a, m) * MU0 * a / m.Js;
  return Math.sign(H) * m.Js * u / Math.pow(1 + Math.pow(u, m.p), 1 / m.p);
}
function BofH(H?: any, m?: any): any { return MU0 * H + Jof(H, m); }
function HofB(B?: any, m?: any): any {
  const b = Math.abs(B); if (b === 0) return 0;
  let lo = 0, hi = 1;
  while (BofH(hi, m) < b && hi < 1e12) { lo = hi; hi *= 2; }
  for (let i = 0; i < 60; i++) { const mid = 0.5 * (lo + hi); if (BofH(mid, m) < b) lo = mid; else hi = mid; }
  return Math.sign(B) * 0.5 * (lo + hi);
}
// amplitude permeability (secant on the normal curve)
function muAmp(Bp?: any, m?: any): any { return Bp < 1e-6 ? m.mui : Bp / (MU0 * HofB(Bp, m)); }
// incremental permeability under DC bias (empirical, see notes)
function muDelta(Bdc?: any, Bac?: any, m?: any): any { return muDeltaH(HofB(Bdc, m), muAmp(Bac, m), m); }
function muDeltaH(Hdc?: any, ma?: any, m?: any): any {
  const Jdc = Jof(Hdc, m), mrev = 1 + (m.mui - 1) * Math.max(0, 1 - (Jdc / m.Js) ** 2);
  return mrev + Math.max(0, ma - m.mui) * Math.exp(-Math.abs(Hdc) / m.Hr);
}
// lamination eddy currents: mu_eff/mu = tanh(k)/k, k=(1+j) d/(2 delta)
function lamFactor(f?: any, mur?: any, rho?: any, d?: any): any {
  if (f <= 0) return cx(1, 0);
  const delta = Math.sqrt(rho / (PI * f * MU0 * mur));
  const a = d / (2 * delta);
  if (a < 1e-4) return cx(1, 0);
  let tr: any, ti: any;
  if (a > 20) { tr = 1; ti = 0; } else { const den = Math.cosh(2 * a) + Math.cos(2 * a); tr = Math.sinh(2 * a) / den; ti = Math.sin(2 * a) / den; }
  return cx((tr + ti) / (2 * a), (ti - tr) / (2 * a));
}
function coreLossWkg(f?: any, Bp?: any, m?: any): any {
  const d = m.d * 1e-3;
  const ph = m.kh * f * Math.pow(Bp, m.beta) * (m.hyst ? rayleighF(Bp, m) : 1);
  const pe = PI * PI * d * d * f * f * Bp * Bp / (6 * m.rho * m.dens);
  const px = m.kex * Math.pow(f * Bp, 1.5);
  return { ph, pe, px, t: ph + pe + px };
}

// ---------- geometry ----------
function geometry(s?: any): any {
  const mm = 1e-3, ins = s.ins;
  if (s.core === 'EI') {
    const e = s.ei, a = e.a * mm, S = e.S * mm;
    const w = (e.custom ? e.w : e.a / 2) * mm, h = (e.custom ? e.h : 1.5 * e.a) * mm;
    const bw = h - 2 * ins.marg * mm;
    const MLT = (x: any) => 2 * (a + S) + 2 * PI * x;
    return {
      type: 'EI', a, S, w, h, bw, Ac: a * S * e.kst, lc: 2 * (w + h) + PI / 2 * a,
      vol: ((2 * a + 2 * w) * (h + a) - 2 * w * h) * S * e.kst, G: h,
      MLT, g: (x: any) => MLT(x) / bw, area: (x: any) => MLT(x) * bw, tpl: (x?: any, p?: any) => Math.floor(bw / p + 1e-9),
      maxBuild: w, surf: (b: any) => { const W = 2 * a + 2 * w, H = h + a, D = S + 2 * b; return 2 * (W * H + W * D + H * D); }
    };
  }
  const t = s.tor, OD = t.OD * mm, ID = t.ID * mm, HT = t.HT * mm, tr = (OD - ID) / 2, ri = ID / 2, ro = OD / 2;
  return {
    type: 'TOR', OD, ID, HT, Ac: tr * HT * t.kst, lc: PI * (OD - ID) / Math.log(OD / ID),
    vol: PI / 4 * (OD * OD - ID * ID) * HT * t.kst, G: HT, bw: PI * ID,
    MLT: (x: any) => 2 * (tr + HT) + 2 * PI * x,
    g: (x: any) => { const hh = HT + 2 * x, a = ri - x, b = ro + x; return a <= 1e-5 ? 1e3 : (hh / a + hh / b + 2 * Math.log(b / a)) / (2 * PI); },
    area: (x: any) => 2 * PI * ((HT + 2 * x) * (ri + ro) + ((ro + x) ** 2 - (ri - x) ** 2)),
    tpl: (x?: any, p?: any) => Math.floor(2 * PI * (ri - x - p / 2) / p + 1e-9),
    maxBuild: ri, surf: (b: any) => { const Do = OD + 2 * b, Di = Math.max(0, ID - 2 * b), Hh = HT + 2 * b; return PI * (Do + Di) * Hh + PI / 2 * (Do * Do - Di * Di); }
  };
}
const insDelta = (d?: any, grade?: any) => grade === 1 ? 0.015e-3 + 0.035 * d : 0.025e-3 + 0.06 * d;

// ---------- winding build ----------
function buildWindings(s?: any, geo?: any, W?: any): any {
  const mm = 1e-3, ins = s.ins, tags = String(s.build).split(/[\s,;/]+/).filter(Boolean);
  const idx: any = {}; W.forEach((w?: any, k?: any) => idx[w.id] = k);
  const errs: any = [];
  tags.forEach((t: any) => { if (!(t in idx)) errs.push(`Build order uses "${t}", which is not a winding id.`); });
  if (errs.length) return { errs };
  const nsec = W.map(() => 0); tags.forEach((t: any) => nsec[idx[t]]++);
  W.forEach((w?: any, k?: any) => { if (!nsec[k]) errs.push(`Winding ${w.id} is not placed in the build order.`); });
  if (errs.length) return { errs };
  const used = W.map(() => 0), secCount = W.map(() => 0);
  const layers: any = [], sections: any = [];
  let x = ins.tb * mm;
  tags.forEach((t?: any, i?: any) => {
    const k = idx[t], w = W[k], j = secCount[k]++;
    let n: any;
    if (w.par) n = w.N; else { const base = Math.floor(w.N / nsec[k]), rem = w.N - base * nsec[k]; n = base + (j < rem ? 1 : 0); }
    used[k] += n;
    if (layers.length > 3000 || n > 1e6) { errs.push(`Winding ${w.id} needs too many turns or layers for this window.`); return; }
    if (i > 0) x += ins.ts * mm;
    const d = w.d * mm, dins = (d + insDelta(d, ins.grade)) * ins.pf, st = Math.max(1, Math.round(w.st || 1)), pitch = dins * st;
    const sec: any = { k, i, j, n, x0: x, layers: [] as any[] };
    let rem = n, first = true;
    if (geo.type === 'EI') {
      const cap = geo.tpl(x, pitch);
      if (cap < 1) { errs.push(`Winding ${w.id}: wire too thick for the window height.`); return; }
      const nL = Math.ceil(n / cap), per = n / nL;
      for (let q = 0; q < nL; q++) { if (q) x += ins.tl * mm; const L: any = { k, sec: i, n: per, x0: x, x1: x + dins, d, dins, st, cap }; layers.push(L); sec.layers.push(L); x += dins; }
    } else {
      let guard = 0;
      while (rem > 1e-9 && guard++ < 500) {
        if (!first) x += ins.tl * mm;
        const cap = geo.tpl(x, pitch);
        if (cap < 1) { errs.push(`Winding ${w.id}: no room left in the toroid hole.`); return; }
        const nn = Math.min(cap, rem);
        const L: any = { k, sec: i, n: nn, x0: x, x1: x + dins, d, dins, st, cap }; layers.push(L); sec.layers.push(L);
        x += dins; rem -= nn; first = false;
      }
    }
    sec.x1 = x; sections.push(sec);
  });
  const build = x + ins.to * mm;
  return { errs, layers, sections, build, nsec, tags };
}

// turn current factor (parallel sections share the winding current equally)
const turnFactor = (b?: any, L?: any, W?: any) => W[L.k].par ? 1 / b.nsec[L.k] : 1;

// integral of F1*F2*g over the build, F = enclosed ampere-turns (from core outward)
function mmfIntegral(b?: any, W?: any, geo?: any, c1?: any, c2?: any): any {
  let x = 0, F1 = 0, F2 = 0, sum = 0;
  const gInt = (a?: any, z?: any) => { if (z <= a) return 0; const m = 0.5 * (a + z); return (z - a) / 6 * (geo.g(a) + 4 * geo.g(m) + geo.g(z)); };
  for (const L of b.layers) {
    sum += F1 * F2 * gInt(x, L.x0);
    const tf = turnFactor(b, L, W), d1 = L.n * c1[L.k] * tf, d2 = L.n * c2[L.k] * tf, hL = L.x1 - L.x0, xm = 0.5 * (L.x0 + L.x1);
    const f = (t?: any, xx?: any) => (F1 + d1 * t) * (F2 + d2 * t) * geo.g(xx);
    sum += hL / 6 * (f(0, L.x0) + 4 * f(0.5, xm) + f(1, L.x1));
    F1 += d1; F2 += d2; x = L.x1;
  }
  sum += F1 * F2 * gInt(x, b.build);
  return sum;
}
function leakage(b?: any, W?: any, geo?: any, cur?: any): any { return MU0 * mmfIntegral(b, W, geo, cur, cur); }
function mmfProfile(b?: any, W?: any, cur?: any): any {
  const pts = [[0, 0]]; let F = 0;
  for (const L of b.layers) { pts.push([L.x0, F]); F += L.n * cur[L.k] * turnFactor(b, L, W); pts.push([L.x1, F]); }
  pts.push([b.build, F]); return pts;
}

// ---------- copper ----------
const rhoCu = (T: any) => RHO_CU20 * (1 + ALPHA_CU * (T - 20));
function layerRdc(L?: any, geo?: any, T?: any): any { return rhoCu(T) * L.n * geo.MLT(0.5 * (L.x0 + L.x1)) / (L.st * PI * L.d * L.d / 4); }
// generalized Dowell: per-layer loss with boundary MMFs Fa, Fb (in phase), returns watts
function dowellG(D?: any): any {
  if (D > 20) return [1, 0];
  const den = Math.cosh(2 * D) - Math.cos(2 * D);
  return [(Math.sinh(2 * D) + Math.sin(2 * D)) / den, (Math.sinh(D) * Math.cos(D) + Math.cosh(D) * Math.sin(D)) / den];
}
function copperLoss(b?: any, W?: any, geo?: any, cur?: any, f?: any, T?: any): any {
  // returns per-winding loss array (W) for AC rms winding currents cur[] at frequency f
  const P = W.map(() => 0), rho = rhoCu(T);
  const delta = f > 0 ? Math.sqrt(rho / (PI * f * MU0)) : Infinity;
  let F = 0;
  for (const L of b.layers) {
    const tf = turnFactor(b, L, W), NI = L.n * cur[L.k] * tf, Fa = F, Fb = F + NI; F = Fb;
    const R = layerRdc(L, geo, T);
    const h = Math.sqrt(PI) / 2 * L.d, eta = h / L.dins, D = h / delta * Math.sqrt(eta);
    let p: any;
    if (D < 1e-3) p = R * (cur[L.k] * tf) ** 2;
    else { const [G1, G2] = dowellG(D); p = R / (L.n * L.n) * D * ((Fa * Fa + Fb * Fb) * G1 - 4 * Fa * Fb * G2); }
    P[L.k] += p;
  }
  return P;
}
function windingRdc(b?: any, W?: any, geo?: any, T?: any): any {
  // effective DC resistance per winding (parallel sections equal-share)
  const R = W.map(() => 0);
  for (const L of b.layers) R[L.k] += layerRdc(L, geo, T) * turnFactor(b, L, W) ** 2;
  return R;
}

// ---------- capacitance ----------
function capacitance(b?: any, W?: any, geo?: any, s?: any, Vp?: any, Np?: any, out1: any = -1): any {
  const er = s.ins.er, mm = 1e-3, vpt = Vp / Np;
  // winding potentials: primaries in series (PP: centred), others from their own cold end
  const priIdx = W.map((w?: any, k?: any) => k).filter((k: any) => W[k].role === 'pri');
  const off = W.map(() => 0); let acc = (s.app === 'OPT' && s.topo === 'PP') ? -Np / 2 : 0;
  priIdx.forEach((k: any) => { off[k] = acc; acc += W[k].N; });
  const turnsDone = W.map(() => 0);
  const lpot = new Map();
  b.sections.forEach((sec: any) => {
    const w = W[sec.k]; let t0 = w.par ? 0 : turnsDone[sec.k];
    sec.layers.forEach((L: any) => { lpot.set(L, (off[sec.k] + t0 + L.n / 2) * vpt); t0 += L.n; });
    if (!w.par) turnsDone[sec.k] += sec.n;
  });
  let Csh = 0; const secC: any = [], intC: any = [];
  // two-node split: in the response circuit the magnetizing branch sits at the input node A, so every winding's layer
  // potentials scale with V_A except the loaded response winding's, which scale with V_B after the leakage.
  // Energy ½ΣC(aV_A − bV_B)² → C_A to ground at A, C_B at B and C_AB bridging the leakage.
  const nodeOf = (k: any) => k === out1 ? 1 : 0, q = [0, 0, 0];   // q_AA, q_BB, q_AB
  const addQ = (C?: any, a?: any, na?: any, b2?: any, nb?: any) => {
    if (na === nb) { q[na] += C * (a - b2) ** 2; return; }
    const [ca, cb] = na === 0 ? [a, b2] : [b2, a]; q[0] += C * ca * ca; q[1] += C * cb * cb; q[2] -= C * ca * cb;
  };
  b.sections.forEach((sec: any) => {
    const m = sec.layers.length; let Cl = 0;
    for (let q = 0; q + 1 < m; q++) {
      const A = sec.layers[q], B = sec.layers[q + 1];
      const t = s.ins.tl * mm + (A.dins - A.d) + 0.26 * A.d;
      Cl += EPS0 * er * geo.area(A.x1) / t;
    }
    const Csec = m > 1 ? 4 / 3 * (Cl / (m - 1)) * (m - 1) / (m * m) : 0;
    secC.push({ w: W[sec.k].id, C: Csec, m });
    Csh += Csec * (sec.n * vpt / Vp) ** 2; q[nodeOf(sec.k)] += Csec * (sec.n * vpt / Vp) ** 2;
  });
  for (let i = 0; i + 1 < b.sections.length; i++) {
    const A = b.sections[i].layers.at(-1), B = b.sections[i + 1].layers[0];
    if (!A || !B) continue;
    const t = s.ins.ts * mm + (A.dins - A.d) / 2 + (B.dins - B.d) / 2 + 0.13 * (A.d + B.d);
    const C = EPS0 * er * geo.area(A.x1) / t, du = lpot.get(A) - lpot.get(B);
    intC.push({ a: W[A.k].id, b: W[B.k].id, C, dv: du });
    Csh += C * (du / Vp) ** 2; addQ(C, lpot.get(A) / Vp, nodeOf(A.k), lpot.get(B) / Vp, nodeOf(B.k));
  }
  return { Csh, secC, intC, Ca: q[0] + q[2], Cb: q[1] + q[2], Cab: -q[2] };
}

// ---------- magnetic operating point ----------
const fringe = (lg?: any, geo?: any) => { const t = lg / 2; if (t <= 0) return 1; return Math.max(1, 1 + t / Math.sqrt(geo.Ac) * Math.log(2 * geo.G / t)); };
function solveBdc(Fdc?: any, lg?: any, geo?: any, m?: any): any { const H = solveHdc(Fdc, lg, geo, m); return H ? BofH(H, m) : 0; }
function solveHdc(Fdc?: any, lg?: any, geo?: any, m?: any): any {
  // solve in H (H·l_c + B(H)·l_g/(μ0 F_f) = |F|), so each step is one direct B(H) and no inner inversion
  const F = Math.abs(Fdc); if (F < 1e-12) return 0;
  const Ff = fringe(lg, geo), k = lg / (MU0 * Ff), fn = (H: any) => H * geo.lc + BofH(H, m) * k - F;
  let lo = 0, hi = F / geo.lc;
  for (let i = 0; i < 60; i++) { const mid = 0.5 * (lo + hi); if (fn(mid) < 0) lo = mid; else hi = mid; }
  return 0.5 * (lo + hi);
}
function inductance(Np?: any, mu?: any, lg?: any, geo?: any): any { const Ff = fringe(lg, geo); return Np * Np / (geo.lc / (MU0 * mu * geo.Ac) + lg / (MU0 * Ff * geo.Ac)); }
function gapScan(Np?: any, Fdc?: any, Bac?: any, geo?: any, m?: any, lgMin?: any, n: any = 120): any {
  const out: any = [], a = Math.log(Math.max(lgMin, 5e-6)), z = Math.log(6e-3);
  const gl: any = []; if (lgMin < 5e-6) gl.push(lgMin); for (let i = 0; i <= n; i++) gl.push(Math.exp(a + (z - a) * i / n));
  const ma = muAmp(Bac, m);   // the same at every gap
  for (const lg of gl) {
    const H = solveHdc(Fdc, lg, geo, m), Bdc = H ? BofH(H, m) : 0, mu = muDeltaH(H, ma, m);
    out.push({ lg, Bdc, Bpk: Bdc + Bac, mu, L: inductance(Np, mu, lg, geo) });
  }
  return out;
}
// ---------- Jiles–Atherton hysteresis (α = 0), driven by B ----------
// M = (1−c)·M_irr + c·M_an(H);  dM_irr/dH = (M_an − M_irr)/(δ k) when δ(M_an − M_irr) > 0, else 0
// M_an is the material's own anhysteretic J(H)/μ0. k is calibrated so the loop area matches the Steinmetz hysteresis loss.
// tabulated M_an(H) and dM_an/dH on a log-H grid (per material), so the integrator does no pow/exp per step
const jTabs = new Map();
function jTab(m?: any): any {
  const key = [m.Js, m.mui, m.mum, m.Hr, m.p].join(','); if (jTabs.has(key)) return jTabs.get(key);
  const x0 = -2, x1 = 6.5, n = 3400, dx = (x1 - x0) / n, M = new Float64Array(n + 1), D = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) { const h = Math.pow(10, x0 + i * dx), d = h * 1e-4; M[i] = Jof(h, m) / MU0; D[i] = (Jof(h + d, m) - Jof(h - d, m)) / (2 * d * MU0); }
  const h0 = Math.pow(10, x0), slope0 = M[0] / h0;
  const at = (h?: any, arr?: any, odd?: any) => { const a = Math.abs(h); if (a <= h0) return odd ? slope0 * h : D[0];
    let t = (Math.log10(a) - x0) / dx; if (t >= n) t = n - 1e-9; const i = t | 0, f = t - i, v = arr[i] + f * (arr[i + 1] - arr[i]); return odd && h < 0 ? -v : v; };
  const T: any = { Man: (h: any) => at(h, M, true), dMan: (h: any) => at(h, D, false) }; jTabs.set(key, T); return T;
}
function jaRun(Bseq?: any, m?: any, P?: any, cycles: any = 3): any {
  const N = Bseq.length, out = new Array(N); let H = 0, Mirr = 0, M = 0;
  const { Man, dMan } = jTab(m);
  let lo = Infinity, hi = -Infinity; for (const b of Bseq) { if (b < lo) lo = b; if (b > hi) hi = b; }
  const dBmax = Math.max(2e-6, Math.min(0.006, (hi - lo) / 160));
  // Heun (RK2) integrator: the sub-step count ns depends on the data, so a first-order step let it amplify last-digit noise (task 009)
  const goTo = (Bt: any) => {
    const tot = Bt - MU0 * (H + M), ns = Math.min(20000, Math.max(1, Math.ceil(Math.abs(tot) / dBmax))), dB = tot / ns, dl = dB >= 0 ? 1 : -1;
    const f = (h: any, mi: any) => { const man = Man(h), d = man - mi, chi = dl * d > 0 ? d / (dl * P.k) : 0, dMdH = (1 - P.c) * chi + P.c * dMan(h), dH = dB / (MU0 * (1 + dMdH)); return [dH, chi * dH]; };
    for (let s = 0; s < ns; s++) {
      const [a1, b1] = f(H, Mirr), [a2, b2] = f(H + a1, Mirr + b1);   // Heun (RK2): mean of the slopes at both ends of the step
      H += 0.5 * (a1 + a2); Mirr += 0.5 * (b1 + b2);
    }
    M = (1 - P.c) * Mirr + P.c * Man(H);
  };
  for (let cy = 0; cy < cycles; cy++) for (let i = 0; i < N; i++) { goTo(Bseq[i]); if (cy === cycles - 1) out[i] = H; }
  return out;
}
const jaCache = new Map();
function loopEnergy(m?: any, P?: any, Bp?: any, Bdc: any = 0): any { const N = 160, B = Array.from({ length: N + 1 }, (_?: any, i?: any) => Bdc + Bp * Math.sin(2 * PI * i / N)), H = jaRun(B, m, P); let w = 0; for (let i = 0; i < N; i++) w += 0.5 * (H[i] + H[i + 1]) * (B[i + 1] - B[i]); return Math.abs(w); }
function jaParams(m?: any): any {
  if (!m.hyst) return null;
  const c = isFinite(+m.jaC) && +m.jaC >= 0 && +m.jaC < 1 ? +m.jaC : 0.2;
  if (+m.jaK > 0) return { k: +m.jaK, c, auto: false };
  const key = [m.Js, m.mui, m.mum, m.Hr, m.p, m.kh, m.beta, m.dens, c].join(',');
  if (jaCache.has(key)) return jaCache.get(key);
  const Bref = Math.min(1.0, 0.6 * m.Js), target = m.kh * Math.pow(Bref, m.beta) * m.dens;   // J/m³ per cycle
  let lo = Math.log(0.005), hi = Math.log(5000);
  for (let i = 0; i < 26; i++) { const mid = 0.5 * (lo + hi); if (loopEnergy(m, { k: Math.exp(mid), c }, Bref) < target) lo = mid; else hi = mid; }
  const P: any = { k: Math.exp(0.5 * (lo + hi)), c, auto: true, Bref };
  jaCache.set(key, P); return P;
}
// loop energy per cycle (J/m³) for a swing of half-amplitude Ba: Steinmetz k_h·B^β at medium flux,
// blending into the Rayleigh law ∝ B³ below the knee B_R; normalized to equal Steinmetz at B_ref
const rayleighF = (Ba?: any, m?: any) => { const BR = +m.jaBR > 0 ? +m.jaBR : 0.1, Bref = Math.min(1.0, 0.6 * m.Js); return (Ba / (Ba + BR)) * ((Bref + BR) / Bref); };
const loopLaw = (Ba?: any, m?: any) => m.kh * m.dens * Math.pow(Ba, m.beta) * rayleighF(Ba, m);
// core field H(t) for a periodic B(t): Jiles–Atherton with k tuned to the loop-energy law at this amplitude; else anhysteretic
function coreH(Bseq?: any, m?: any): any {
  const P = jaParams(m); if (!P) return Bseq.map((b: any) => HofB(b, m));
  let lo = Infinity, hi = -Infinity; for (const b of Bseq) { if (b < lo) lo = b; if (b > hi) hi = b; }
  const Ba = (hi - lo) / 2; if (Ba < 1e-6) return Bseq.map((b: any) => HofB(b, m));
  const N = Bseq.length, area = (Hs: any) => { let w = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N; w += 0.5 * (Hs[i] + Hs[j]) * (Bseq[j] - Bseq[i]); } return Math.abs(w); };
  if (!P.auto) return jaRun(Bseq, m, P, 2);
  let mid = 0; for (const b of Bseq) mid += b; mid /= N;
  const g = 16 * Math.log10(Ba), g0 = Math.floor(g), t = g - g0, dq = Math.round(mid / 0.02) * 0.02;
  const k = Math.exp((1 - t) * Math.log(kNode(m, P, g0, dq)) + t * Math.log(kNode(m, P, g0 + 1, dq)));
  return jaRun(Bseq, m, { k, c: P.c }, 2);
}
const kCache = new Map();
function kNode(m?: any, P?: any, g?: any, Bdc?: any): any {
  const key = P.k + '|' + P.c + '|' + m.kh + '|' + m.beta + '|' + m.jaBR + '|' + g + '|' + Bdc; if (kCache.has(key)) return kCache.get(key);
  if (kCache.size > 4000) kCache.clear();
  const Ba = Math.pow(10, g / 16), N = 96, Bs = Array.from({ length: N }, (_?: any, i?: any) => Bdc + Ba * Math.sin(2 * PI * i / N));
  const area = (Hs: any) => { let w = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N; w += 0.5 * (Hs[i] + Hs[j]) * (Bs[j] - Bs[i]); } return Math.abs(w); };
  const Wt = loopLaw(Ba, m); let k = P.k, H = jaRun(Bs, m, { k, c: P.c }, 2);
  for (let it = 0; it < 5; it++) { const W = area(H); if (!(W > 0)) break; const r = Wt / W; if (Math.abs(r - 1) < 0.02) break; k = Math.min(P.k * 50, Math.max(P.k / 500, k * Math.pow(r, 1.2))); H = jaRun(Bs, m, { k, c: P.c }, 2); }
  kCache.set(key, k); return k;
}
// overdriven output: v = clip(a·sin θ, ±1), a = 10^(dB/20) above clipping (a = 1: sine at clipping; a → ∞: square wave).
// Factors relative to a sine with the same peak: flux kf, rms current kI, and the iGSE eddy / excess factors at equal peak flux.
const odCache = new Map();
function overdrive(dB?: any): any {
  const a = !(dB > 0) ? 1 : dB >= 60 ? Infinity : Math.pow(10, dB / 20), key = String(a); if (odCache.has(key)) return odCache.get(key);
  const N = 2048, v: any = [], B: any = []; let s1 = 0, s2 = 0, s15 = 0, c = 0;
  for (let i = 0; i < N; i++) { const th = 2 * PI * (i + 0.5) / N, x = a === Infinity ? Math.sign(Math.sin(th)) : Math.max(-1, Math.min(1, a * Math.sin(th))); v.push(x); s1 += Math.abs(x); s2 += x * x; s15 += Math.pow(Math.abs(x), 1.5); }
  for (let i = 0; i < N; i++) { c += v[i]; B.push(c); }
  const bm = (Math.max(...B) + Math.min(...B)) / 2, bh = (Math.max(...B) - Math.min(...B)) / 2, shape = B.map((b: any) => (b - bm) / bh);
  let sin15 = 0; for (let i = 0; i < N; i++) sin15 += Math.pow(Math.abs(Math.sin(2 * PI * (i + 0.5) / N)), 1.5); sin15 /= N;   // mean |sin θ|^1.5 ≈ 0.5564
  const kf = (s1 / N) / (2 / PI), kI = Math.sqrt((s2 / N) / 0.5), fe = (s2 / N) / (0.5 * kf * kf), fx = (s15 / N) / (Math.pow(kf, 1.5) * sin15);
  const r: any = { a, dB: a === Infinity ? Infinity : dB, kf, kI, fe, fx, shape }; odCache.set(key, r); return r;
}
// magnetizing current waveform for B(t) = Bdc + Bac·shape(ωt); shape 'sin', 'tri' or an array (one period)
function imWave(Np?: any, Bdc?: any, Bac?: any, lg?: any, geo?: any, m?: any, Ns: any = 128, shape: any = 'sin'): any {
  const Ff = fringe(lg, geo), t: any = [], core: any = [], gap: any = [], tot: any = [];
  const sh = Array.isArray(shape) ? ((ph: any) => { const L = shape.length; return shape[Math.floor(ph / (2 * PI) * L) % L]; }) : ((ph: any) => shape === 'tri' ? (2 / PI) * Math.asin(Math.sin(ph)) : Math.sin(ph));
  const Bs = Array.from({ length: Ns }, (_?: any, i?: any) => Bdc + Bac * sh(2 * PI * i / Ns)), Hs = coreH(Bs, m);
  let wl = 0; for (let i = 0; i < Ns; i++) { const j = (i + 1) % Ns; wl += 0.5 * (Hs[i] + Hs[j]) * (Bs[j] - Bs[i]); }
  for (let i = 0; i < Ns; i++) {
    const B = Bs[i], Hc = Hs[i];
    const ic = Hc * geo.lc / Np, ig = B * lg / (MU0 * Ff) / Np;
    t.push(i / Ns); core.push(ic); gap.push(ig); tot.push(ic + ig);
  }
  const mean = (a: any) => a.reduce((p?: any, q?: any) => p + q, 0) / a.length;
  const mT = mean(tot), ac = tot.map((v: any) => v - mT);
  const harm: any = [];
  for (let h = 1; h <= 15; h++) {
    let re = 0, im = 0; for (let i = 0; i < Ns; i++) { re += ac[i] * Math.cos(2 * PI * h * i / Ns); im += ac[i] * Math.sin(2 * PI * h * i / Ns); }
    harm.push(2 * Math.hypot(re, im) / Ns);
  }
  const rms = Math.sqrt(mean(ac.map((v: any) => v * v)));
  return { t, core: core.map((v: any) => v - mean(core)), gap: gap.map((v: any) => v - mean(gap)), tot: ac, harm, rms, pk: Math.max(...ac.map(Math.abs)), dc: mT, loopJ: Math.abs(wl) };
}

// ---------- main ----------
const num = (v: any) => v !== '' && v != null && isFinite(+v);
const W0check = (s: any) => s.W.some((x: any) => !(x.d > 0)) && !(s.el.wireAuto);
// flux limits as a percentage of the material's usable flux B_lim (user-set per material)
function fluxLimits(s?: any): any {
  const el = s.el, Bl = +s.mat.Blim;
  if (Bl > 0 && isFinite(+el.BacPct) && isFinite(+el.BpkPct)) return { Bac: +(Bl * el.BacPct / 100).toFixed(4), Bmax: +(Bl * el.BpkPct / 100).toFixed(4), Blim: Bl };
  return { Bac: +el.Bac, Bmax: +el.Bmax, Blim: Bl || null };
}
// THD from the magnetizing current at output power P and frequency f, into R_src ∥ Z_aa
function thdLevel(res?: any, s?: any, P?: any, f?: any): any {
  const el = s.el, V = Math.sqrt(P * el.Raa), Ba = V * SQ2 / (2 * PI * f * res.Np * res.geo.Ac), Req = el.Rsrc * el.Raa / (el.Rsrc + el.Raa);
  const wv = imWave(res.Np, res.Bdc, Ba, res.lg, res.geo, s.mat, 64), hs = wv.harm.slice(1);
  return 100 * Req * Math.sqrt(hs.reduce((a?: any, v?: any) => a + v * v, 0)) / (V * SQ2);
}
function evaluate(s?: any, corr?: any): any {
  { const L = fluxLimits(s); s.el.Bac = L.Bac; s.el.Bmax = L.Bmax; }
  const warn: any = [], m = s.mat, el = s.el, mm = 1e-3;
  const geo = geometry(s);
  if (!(geo.Ac > 0) || !(geo.lc > 0)) throw new Error('Core dimensions are invalid.');
  const isOPT = s.app === 'OPT', PP = isOPT && s.topo === 'PP';
  const f = el.f, w = 2 * PI * f;
  const Vp = isOPT ? Math.sqrt(el.P * el.Raa) : el.Vline;
  // ---- design hierarchy, level 1: primary turns ----
  // flux rule: B_ac at the lowest full-power frequency; f_L rule: L_p for the chosen low −3 dB corner; the larger wins
  const mode = el.nMode || (el.autoN === false ? 'manual' : 'B');
  // power rating: a clipped guitar amp drives a square wave of the same peak as the rated sine:
  // flux per half cycle ×π/2 (N = V̂/(4 f A B)), rms currents ×√2, heating weighted by the time at full overdrive
  const guitar = isOPT && el.rating === 'guitar', od = guitar ? overdrive(el.od === undefined || el.od === '' || el.od === 'inf' || !isFinite(+el.od) ? Infinity : +el.od) : overdrive(0), kf = od.kf, kI = od.kI;
  const duty = guitar ? Math.min(1, Math.max(0, (isFinite(+el.duty) ? +el.duty : 100) / 100)) : 1;
  if (W0check(s)) throw new Error('Every winding needs a wire diameter.');
  const setup = (Np: any) => {
    const W = s.W.map((x: any) => ({ ...x }));
    const pri = W.filter((x: any) => x.role === 'pri');
    if (!pri.length) throw new Error('Define at least one winding with role "pri".');
    const sh = pri.reduce((a?: any, x?: any) => a + (+x.share > 0 ? +x.share : 1), 0);
    let acc = 0; pri.forEach((x?: any, i?: any) => { x.N = i < pri.length - 1 ? Math.round(Np * (+x.share > 0 ? +x.share : 1) / sh) : Np - acc; acc += x.N; });
    W.forEach((x?: any, k?: any) => {
      if (x.role === 'pri') return; const v = +x.val;
      if (x.spec === 'Z') x.N = Math.round(Np * Math.sqrt(v / (isOPT ? el.Raa : 1)));
      else if (x.spec === 'V') x.N = Math.round(Np * v / Vp * (corr[k] || 1));
      else if (x.spec === 'ratio') x.N = Math.round(Np * v);
      else x.N = Math.round(v);
      x.N = Math.max(1, x.N || 1);
    });
    W.forEach((x: any) => { x.V = Vp * x.N / Np; x.pol = x.role === 'pri' ? 1 : (+x.pol === 1 ? 1 : -1); });
    W.forEach((x: any) => { if (x.role !== 'pri') x.Iac = num(x.I) ? +x.I : (x.spec === 'Z' ? kI * x.V / +x.val : 0); });
    const loadRef = Math.max(0, W.filter((x: any) => x.role !== 'pri').reduce((a?: any, x?: any) => a - x.pol * x.N * x.Iac, 0) / Np);
    W.forEach((x: any) => x.Idc_ = 0);
    if (s.dc) {
      pri.forEach((x?: any, i?: any) => {
        if (num(x.Idc)) x.Idc_ = +x.Idc;
        else if (isOPT) { if (PP) { const sg = i < pri.length / 2 ? 1 : -1; x.Idc_ = sg * el.Idc * (1 + sg * el.imb / 200); } else x.Idc_ = el.Idc; }
      });
      W.forEach((x: any) => { if (x.role !== 'pri' && num(x.Idc)) x.Idc_ = +x.Idc; });
    }
    return { W, pri, loadRef, Fdc: W.reduce((a?: any, x?: any) => a + x.N * x.Idc_, 0) };
  };
  const residG = s.core === 'EI' ? (+s.gap.resid || 0) * mm : 0;
  const pickGap = (N?: any, Fdc?: any, Bacf?: any, coarse?: any) => {
    if (s.gapMode === 'none') return 0;
    if (s.gapMode === 'manual') return Math.max(residG, (+s.gap.lg || 0) * mm);
    if (Math.abs(Fdc) < 1e-9) return residG;
    const sc = gapScan(N, Fdc, Bacf, geo, m, residG, coarse ? 28 : 120), ok = sc.filter((p: any) => p.Bpk <= el.Bmax);
    return ok.length ? ok.reduce((a?: any, p?: any) => p.L > a.L ? p : a).lg : sc.at(-1).lg;
  };
  const NB = Math.max(1, Math.round(kf * Vp * SQ2 / (w * geo.Ac * el.Bac)));
  let Np: any, hier: any = { mode, NB };
  if (mode === 'manual') Np = Math.max(1, Math.round(el.Np));
  else if (mode === 'fL' && isOPT && el.fLt > 0) {
    const Rpar = el.Rsrc * el.Raa / (el.Rsrc + el.Raa), Lreq = Rpar / (2 * PI * el.fLt);
    const Vr = Math.sqrt(Math.max(1e-6, el.Presp) * el.Raa);
    const Ltest = (N: any) => { const u = setup(N), Bacf = kf * Vp * SQ2 / (w * N * geo.Ac), lg = pickGap(N, u.Fdc, Bacf, true), Bdc = solveBdc(u.Fdc, lg, geo, m);
      return inductance(N, muDelta(Bdc, Vr * SQ2 / (w * N * geo.Ac), m), lg, geo); };
    let lo = Math.log(20), hi = Math.log(60000);
    if (Ltest(Math.exp(hi)) < Lreq) lo = hi;
    else for (let i = 0; i < 22; i++) { const mid = 0.5 * (lo + hi); if (Ltest(Math.round(Math.exp(mid))) < Lreq) lo = mid; else hi = mid; }
    const NL = Math.round(Math.exp(hi));
    Np = Math.max(NB, NL); hier = { mode, NB, NL, Lreq, Rpar, bind: NL >= NB ? 'fL' : 'flux' };
  } else Np = NB;
  if (!isFinite(Np) || Np > 100000) throw new Error(`Primary would need ${isFinite(Np) ? Np : '∞'} turns: power, load or core size is out of range.`);
  const { W, pri, loadRef, Fdc } = setup(Np);
  // gap
  const resid = residG;
  const Bac = kf * Vp * SQ2 / (w * Np * geo.Ac);
  let lg, scan: any = null;
  if (Math.abs(Fdc) > 1e-9 && s.gapMode !== 'none' && !s._quick) scan = gapScan(Np, Fdc, Bac, geo, m, resid);
  if (s.gapMode === 'none') lg = 0;   // no gap at all: the residual joint gap applies only to Auto
  else if (s.gapMode === 'manual') lg = Math.max(resid, (+s.gap.lg || 0) * mm);
  else {
    if (!scan) lg = resid;
    else {
      const ok = scan.filter((p: any) => p.Bpk <= el.Bmax);
      if (ok.length) lg = ok.reduce((a?: any, p?: any) => p.L > a.L ? p : a).lg;
      else { lg = scan.at(-1).lg; warn.push('No gap keeps B_peak under the limit: raise turns, the core area, or lower B_ac.'); }
    }
  }
  const Ff = fringe(lg, geo), Bdc = solveBdc(Fdc, lg, geo, m), Bpk = Bdc + Bac;
  const mud = muDelta(Bdc, Bac, m), Lm = inductance(Np, mud, lg, geo);
  const Rcore = geo.lc / (MU0 * mud * geo.Ac), Rgap = lg / (MU0 * Ff * geo.Ac);
  // vacuum / material split at peak
  const Hpk = HofB(Bpk, m), Jpk = Jof(Hpk, m);
  const split: any = { Fvac: Bpk / MU0 * (geo.lc + lg / Ff), Fmat: -Jpk / MU0 * geo.lc, Fnet: Hpk * geo.lc + Bpk * lg / (MU0 * Ff), Hpk, Jpk, Bpk };
  const wave = (s._quick || s._noWave) && isOPT ? { rms: 0, loopJ: 0, harm: [] as any[], t: [] as any[], core: [] as any[], gap: [] as any[], tot: [] as any[], pk: 0, dc: 0 } : imWave(Np, Bdc, Bac, lg, geo, m, 128, guitar ? (od.a === Infinity ? 'tri' : od.shape) : 'sin');
  const jaP = jaParams(m), PhystJA = jaP ? wave.loopJ * geo.vol * f : null;
  // core loss
  const massFe = geo.vol * m.dens, cl0 = coreLossWkg(f, Bac, m);
  // triangular flux (square-wave drive): eddy (dB/dt)² term ×0.81, excess (dB/dt)^1.5 term ×0.885 (iGSE); hysteresis per cycle unchanged
  const cl = guitar ? { ph: cl0.ph, pe: od.fe * cl0.pe, px: od.fx * cl0.px, t: cl0.ph + od.fe * cl0.pe + od.fx * cl0.px } : cl0, Pcore = cl.t * massFe;
  const Ic = Pcore / Vp;
  // primary current
  pri.forEach((x: any) => {
    if (num(x.I)) x.Iac = +x.I;
    else if (isOPT) x.Iac = loadRef * (PP && el.ppClass === 'B' ? SQ2 : 1);
    else x.Iac = Math.hypot(loadRef + Ic, wave.rms);
  });
  // build
  if (el.wireAuto && el.J > 0) {
    // design hierarchy, level 3: wire diameter from current density (rms of AC and DC per turn)
    const tags = String(s.build).split(/[\s,;/]+/).filter(Boolean);
    W.forEach((x: any) => {
      const ns = Math.max(1, tags.filter((t: any) => t === x.id).length), I = Math.hypot((x.Iac || 0) * Math.sqrt(duty), x.Idc_ || 0) / (x.par ? ns : 1), st = Math.max(1, Math.round(x.st || 1));
      x.d = Math.max(0.08, Math.ceil(Math.sqrt(4 * I / (PI * el.J * st)) * 100) / 100);
    });
  }
  const b = buildWindings(s, geo, W);
  if (b.errs.length) return { fatal: b.errs, W, geo, Np, Vp };
  if (s._quick) return { quick: true, b, geo, Np, Bac, Bdc, W };   // window check only (core-size comparison)
  if (b.build > geo.maxBuild * (geo.type === 'EI' ? 1 : 0.85)) warn.push(geo.type === 'EI' ? `Winding build ${(b.build * 1e3).toFixed(1)} mm exceeds the window width ${(geo.w * 1e3).toFixed(1)} mm.` : `Winding build leaves too small a hole (${((geo.ID - 2 * b.build) * 1e3).toFixed(1)} mm).`);
  const T = s.ins.T;
  const Rdc = windingRdc(b, W, geo, T);
  // operating AC pattern (signed, in phase)
  const curOp = W.map((x: any) => x.pol * x.Iac);
  const fOp = isOPT ? 1000 : f;
  const PcuAC = copperLoss(b, W, geo, curOp, fOp, T);
  const PcuDC = W.map((x?: any, k?: any) => Rdc[k] * x.Idc_ ** 2);
  const Pcu = PcuAC.reduce((a?: any, v?: any) => a + v, 0) + PcuDC.reduce((a?: any, v?: any) => a + v, 0);
  // leakage
  const out1 = W.findIndex((x: any) => x.role === 'out');
  const unit = (fn?: any) => W.map((x?: any, k?: any) => fn(x, k));
  let Ll = 0, LlHalf: any = [], pairs: any = [], auxL: any = [];
  if (out1 >= 0) {
    Ll = leakage(b, W, geo, unit((x?: any, k?: any) => x.role === 'pri' ? 1 : k === out1 ? -Np / W[out1].N : 0));
    pri.forEach((p: any) => { const kp = W.indexOf(p); LlHalf.push({ id: p.id, L: leakage(b, W, geo, unit((x?: any, k?: any) => k === kp ? 1 : k === out1 ? -p.N / W[out1].N : 0)) }); });
  }
  W.forEach((x?: any, k?: any) => { if (x.role === 'pri') return; auxL.push({ id: x.id, L: leakage(b, W, geo, unit((y?: any, j?: any) => y.role === 'pri' ? 1 : j === k ? -Np / x.N : 0)) }); });
  for (let a = 0; a < W.length; a++) for (let c = 0; c < W.length; c++) {
    if (a === c) { pairs.push(null); continue; }
    pairs.push(leakage(b, W, geo, unit((x?: any, k?: any) => k === a ? 1 : k === c ? -W[a].N / W[c].N : 0)));
  }
  // winding-end correction: the 1-D window field overstates leakage where the field fringes at the winding ends
  let kLeak = 1, kNote = 'off';
  if (el.leakCorr === 'fixed') { kLeak = +el.leakK > 0 ? +el.leakK : 0.87; kNote = 'fixed'; }
  else if (el.leakCorr !== 'off' && geo.type === 'EI') { const Hh = geo.bw, D = Math.max(1e-6, b.build - s.ins.tb * mm); kLeak = 1 - (1 - Math.exp(-PI * Hh / D)) * D / (PI * Hh); kNote = 'rogowski'; }
  Ll *= kLeak; LlHalf.forEach((h: any) => h.L *= kLeak); auxL.forEach((h: any) => h.L *= kLeak); for (let i = 0; i < pairs.length; i++) if (pairs[i] != null) pairs[i] *= kLeak;
  // extended leakage matrix relative to first primary
  const r = W.indexOf(pri[0]), others = W.map((x?: any, k?: any) => k).filter((k: any) => k !== r);
  const prof = others.map((k: any) => unit((x?: any, j?: any) => j === k ? 1 : j === r ? -W[k].N / W[r].N : 0));
  const Lmat = prof.map((p1: any) => prof.map((p2: any) => kLeak * MU0 * mmfIntegral(b, W, geo, p1, p2)));
  // capacitance
  const cap = capacitance(b, W, geo, s, Vp, Np, out1);
  const Csh = (s.Csh !== '' && s.Csh != null && isFinite(+s.Csh)) ? +s.Csh * 1e-12 : cap.Csh;
  const ck = cap.Csh > 0 ? Csh / cap.Csh : 0, CA = cap.Csh > 0 ? cap.Ca * ck : Csh, CB = cap.Cb * ck, CAB = cap.Cab * ck;   // an entered C_sh keeps the split
  // thermal / masses
  const massCu = b.layers.reduce((a?: any, L?: any) => a + L.n * L.st * PI * L.d * L.d / 4 * geo.MLT(0.5 * (L.x0 + L.x1)) * DENS_CU, 0);
  const Ptot = Pcu + Pcore, As = geo.surf(b.build);
  // heating: full-overdrive losses weighted by the time spent there; DC copper loss is always present
  const PcuDCt = PcuDC.reduce((a?: any, v?: any) => a + v, 0), Pavg = duty * (Ptot - PcuDCt) + PcuDCt;
  const dT = 450 * Math.pow(Pavg / (As * 1e4), 0.826);
  // per-winding table
  const rows = W.map((x?: any, k?: any) => {
    const A = x.st * PI * (x.d * mm) ** 2 / 4, ns = b.nsec[k], tf = x.par ? 1 / ns : 1;
    const Irms = Math.hypot(x.Iac, x.Idc_) * tf;
    const Rac1k = x.Iac > 0 ? PcuAC[k] / x.Iac ** 2 : NaN;
    return { id: x.id, role: x.role, N: x.N, V: x.V, Iac: x.Iac, Idc: x.Idc_, sections: ns, layers: b.layers.filter((L: any) => L.k === k).length, Rdc: Rdc[k], Rac: Rac1k, J: Irms / (A * 1e6), P: PcuAC[k] + PcuDC[k], awg: 36 - 39 * Math.log(x.d / 0.127) / Math.log(92) };
  });
  const res: any = { hier, guitar, od, kf, kI, duty, Pavg, kLeak, kNote, jaP, PhystJA, W, geo, b, Np, Vp, Bac, Bdc, Bpk, lg, Ff, Fdc, mud, Lm, Rcore, Rgap, split, wave, scan, massFe, massCu, cl, Pcore, Pcu, Ptot, As, dT, Ll, LlHalf, auxL, pairs, Lmat, Lref: W[r].id, Lothers: others.map((k: any) => W[k].id), cap, Csh, CA, CB, CAB, rows, Rdc, warn, curOp, out1, isOPT, PP };
  res.profile = mmfProfile(b, W, curOp);
  if (Bpk > el.Bmax) warn.push(`Peak flux ${Bpk.toFixed(2)} T exceeds the limit ${el.Bmax} T.`);
  if (Bpk > 0.97 * m.Js) warn.push('Core is driven into saturation at the operating peak.');
  rows.forEach((rw: any) => { if (rw.J > (isOPT ? 4 : 3.5)) warn.push(`Winding ${rw.id}: current density ${rw.J.toFixed(1)} A/mm² is high.`); });
  if (geo.type === 'TOR' && lg > 1e-6) warn.push('A gapped toroid needs a cut (C-type) core.');
  if (s.dc && Math.abs(Fdc) > 1e-9 && s.gapMode === 'none' && Bdc > 0.5 * m.Js) warn.push('DC bias with no gap: the core sits deep in its curve.');
  return res;
}

function respond(s?: any, res?: any): any {
  // small-signal frequency response referred to the primary (OPT)
  const { W, geo, b, Np, out1 } = res, el = s.el, m = s.mat, T = s.ins.T;
  if (out1 < 0) return null;
  // load on the response winding: its own Z if given, else the design load reflected through the actual ratio
  const wo = W[out1], Ns = wo.N, n2 = (Np / Ns) ** 2;
  const ZL = wo.spec === 'Z' && +wo.val > 0 ? +wo.val : wo.spec === 'V' && wo.Iac > 0 ? wo.V / wo.Iac : el.Raa / n2, RL = ZL * n2;
  const Vr = Math.sqrt(Math.max(1e-6, el.Presp) * el.Raa), wd = 2 * PI * el.f;
  const Bacr = Vr * SQ2 / (wd * Np * geo.Ac), mur = muDelta(res.Bdc, Bacr, m);
  const lossr = coreLossWkg(el.f, Bacr, m), Phx = (lossr.ph + lossr.px) * res.massFe;
  const Rhx = Phx > 0 ? Vr * Vr / Phx : Infinity;
  const pat = W.map((x?: any, k?: any) => x.role === 'pri' ? 1 : k === out1 ? -Np / Ns : 0);
  const Rdc0 = copperLoss(b, W, geo, pat, 0, T);
  const Rs0 = Rdc0[out1], Rp0 = Rdc0.reduce((a?: any, v?: any) => a + v, 0) - Rs0;
  // kcu: share of the primary copper outside the tube's feedback (1 = plain source; screen/cathode windings sense the core EMF behind the copper)
  const Rsrc = el.Rsrc, kcu = el.cuK != null && el.cuK !== '' && isFinite(+el.cuK) ? Math.min(1, Math.max(0, +el.cuK)) : 1, ref = RL / (Rsrc + kcu * Rp0 + Rs0 + RL);
  const fr: any = [], mag: any = [], ph: any = [], rp: any = [], rs: any = [], va: any = [], magDC: any = [], magX: any = [], phX: any = [];
  // two-node circuit: source → R_src + R_p → node A [Z_m ∥ R_hx, C_A] → L_l (bridged by C_AB) → node B [C_B] → R_s + R'_L
  const CA = res.CA != null ? res.CA : res.Csh, CB = res.CB || 0, CAB = res.CAB || 0;
  const csub = (a?: any, b?: any) => cx(a.r - b.r, a.i - b.i), cinv = (a: any) => cdiv(cx(1), a);
  // optional extra source impedance from the tube stage's cathode network (unbypassed below the C_k corner), for the combined response
  const kS = el.kSrc && typeof TUBE !== 'undefined' ? el.kSrc : null;
  const solve = (w?: any, Zm?: any, Rp?: any, Rs?: any, Zx?: any) => {
    const Ys = Zx ? cdiv(cx(1), cx(Rsrc + kcu * Rp + Zx.r, Zx.i)) : cx(1 / (Rsrc + kcu * Rp)), YA = cadd(cinv(Zm), cx(0, w * CA)), Yl = cadd(cinv(cx(0, w * res.Ll)), cx(0, w * CAB)), YB = cx(1 / (Rs + RL), w * CB);
    const YlB = cadd(Yl, YB), VA = cdiv(Ys, csub(cadd(cadd(Ys, YA), Yl), cdiv(cmul(Yl, Yl), YlB)));
    return { VA, Vo: cmul(cmul(VA, cdiv(Yl, YlB)), cx(RL / (Rs + RL))) };
  };
  for (let i = 0; i <= 260; i++) {
    const f = Math.pow(10, 0 + 6.3 * i / 260), w = 2 * PI * f;
    const P = copperLoss(b, W, geo, pat, f, T), Rs = P[out1], Rp = P.reduce((a?: any, v?: any) => a + v, 0) - Rs;
    const F = lamFactor(f, mur, m.rho, m.d * 1e-3), muc = cx(mur * F.r, mur * F.i);
    const Rc = cdiv(cx(geo.lc / (MU0 * geo.Ac)), muc), Rt = cadd(Rc, cx(res.Rgap));
    let Zm = cdiv(cx(0, w * Np * Np), Rt); if (isFinite(Rhx)) Zm = cpar(Zm, cx(Rhx));
    const { VA, Vo } = solve(w, Zm, Rp, Rs), H = cx(Vo.r / ref, Vo.i / ref);
    fr.push(f); mag.push(20 * Math.log10(cabs(H))); ph.push(Math.atan2(H.i, H.r) * 180 / PI); rp.push(Rp / Rp0); rs.push(Rs / Rs0); va.push(cabs(VA));
    magDC.push(20 * Math.log10(cabs(solve(w, Zm, Rp0, Rs0).Vo) / ref));   // DC copper, as a SPICE netlist with plain resistors sees it
    if (kS) { const z = TUBE.cathSrc(kS, f), Vx = solve(w, Zm, Rp, Rs, cx(z.r, z.i)).Vo; magX.push(20 * Math.log10(cabs(Vx) / ref)); phX.push(Math.atan2(Vx.i, Vx.r) * 180 / PI); }
  }
  const i1k = fr.findIndex((f: any) => f >= 1000);
  const magArr = mag;   // −3 dB from the 1 kHz level (the midband, core loss included), as a measurement or SPICE would read it
  const cross = (dir?: any, mag: any = magArr) => { const th = mag[i1k] - 3; for (let i = i1k; i >= 0 && i < fr.length; i += dir) { if (mag[i] < th) { const j = i - dir, t = (th - mag[j]) / (mag[i] - mag[j]); return Math.pow(10, Math.log10(fr[j]) + t * (Math.log10(fr[i]) - Math.log10(fr[j]))); } } return null; };
  const peak = Math.max(...mag.slice(i1k));
  const Zout = (Rsrc + kcu * Rp0) / n2 + Rs0 / n2;
  const Raa_seen = Rp0 + Rs0 + RL;
  const ins = 20 * Math.log10(RL / (Rp0 + Rs0 + RL));
  // THD from magnetizing current vs frequency (full power and response level)
  const Req = 1 / (1 / (Rsrc + kcu * Rp0) + 1 / (Rs0 + RL));
  const thd = (V?: any, f?: any) => { const Ba = V * SQ2 / (2 * PI * f * Np * geo.Ac); const wv = imWave(Np, res.Bdc, Ba, res.lg, geo, m, 64); const hs = wv.harm.slice(1); return 100 * Req * Math.sqrt(hs.reduce((a?: any, v?: any) => a + v * v, 0)) / (V * SQ2); };
  const tf: any = [], tFull: any = [], tLow: any = [];
  // (searches set _lite: they only need the figures, not the THD curve)
  for (let i = 0; i <= (s._lite ? -1 : 24); i++) { const f = Math.pow(10, 1 + 1.4 * i / 24); tf.push(f); tFull.push(thd(res.Vp, f)); tLow.push(thd(Vr, f)); }
  return { fr, mag, ph, magX: kS ? magX : null, phX: kS ? phX : null, rp, rs, va: va.map((v: any) => v / va[i1k]), fL: cross(-1), fH: cross(1), fHdc: cross(1, magDC), kcu, Lresp: Np * Np / (geo.lc / (MU0 * geo.Ac * mur) + res.Rgap), peak, Zout, DF: ZL / Zout, Raa_seen, ins, Rp0, Rs0, RL, mur, Rhx, tf, tFull, tLow, thdOp: thd(res.Vp, el.f), Req };
}

function regulation(s?: any, res?: any): any {
  // power transformer: loaded secondary voltages (resistive loads), cantilever leakage on each secondary
  const { W, Np, Vp } = res, el = s.el, w = 2 * PI * el.f;
  const priR = W.reduce((a?: any, x?: any, k?: any) => a + (x.role === 'pri' ? res.Rdc[k] : 0), 0);
  const Iload = W.filter((x: any) => x.role !== 'pri').reduce((a?: any, x?: any) => a - x.pol * x.N * x.Iac, 0) / Np;
  const VA_ = Vp - Math.max(0, Iload) * (priR + (+el.Rline || 0));
  return W.map((x?: any, k?: any) => {
    if (x.role === 'pri') return null;
    const aux = res.auxL.find((a: any) => a.id === x.id), X = w * (aux ? aux.L : 0) * (x.N / Np) ** 2;
    const E = VA_ * x.N / Np, I = x.Iac, R = res.Rdc[k];
    const V = Math.sqrt(Math.max(0, E * E - (I * X) ** 2)) - I * R;
    return { id: x.id, V0: Vp * x.N / Np, V, I, reg: 100 * (Vp * x.N / Np - V) / Math.max(V, 1e-9), X, VA: V * I };
  });
}

function design(s?: any): any {
  let corr: any = {}, res;
  for (let it = 0; it < 5; it++) {
    res = evaluate(s, corr);
    if (res.fatal || res.quick || s.app !== 'PT') break;   // a window-only check has no resistances for regulation
    const reg = regulation(s, res); let done = true;
    s.W.forEach((x?: any, k?: any) => { if (x.spec === 'V' && reg[k] && reg[k].V > 0) { const e = (+x.val) / reg[k].V; if (Math.abs(e - 1) > 0.002) done = false; corr[k] = (corr[k] || 1) * e; } });
    if (done) break;
  }
  if (res.fatal || res.quick) return res;
  if (s.app === 'PT') {
    res.reg = regulation(s, res);
    const Pout = res.reg.reduce((a?: any, r?: any) => a + (r ? r.VA : 0), 0);
    res.Pout = Pout; res.eff = 100 * Pout / (Pout + res.Ptot); res.VA = res.W.filter((x: any) => x.role === 'pri').reduce((a?: any, x?: any) => a + x.V * x.Iac, 0);
  } else {
    res.resp = s._noResp ? null : respond(s, res);
    res.Pout = res.kI * res.kI * s.el.P; res.eff = 100 * res.Pout / (res.Pout + res.Ptot);
  }
  return res;
}


export const TX: any = { design, respond, geometry, overdrive, fluxLimits, thdLevel, BofH, HofB, Jof, muAmp, muDelta, coreLossWkg, lamFactor, MU0, jaRun, jaParams, coreH, loopEnergy, loopLaw };
export default TX;
