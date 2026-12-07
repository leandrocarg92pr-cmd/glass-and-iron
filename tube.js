// ===== Tube stage: Koren models + winding feedback (ultralinear tap x, cathode winding c) =====
const TUBE = (() => {
const PRESETS = {
  EL34:   { name: 'EL34 (pentode)',   type: 'pent', mu: 11,   ex: 1.35, kg1: 650,  kg2: 4200, kp: 60, kvb: 24,  Pa: 25, Pg2: 8 , Vh: 6.3, Ih: 1.5 },
  '6L6GC':{ name: '6L6GC (beam)',     type: 'pent', mu: 8.7,  ex: 1.35, kg1: 1460, kg2: 4500, kp: 48, kvb: 12,  Pa: 30, Pg2: 5 , Vh: 6.3, Ih: 0.9 },
  '6V6GT':{ name: '6V6GT (beam)',     type: 'pent', mu: 9.75, ex: 1.41, kg1: 2612, kg2: 7990, kp: 48.7, kvb: 21.6, Pa: 14, Pg2: 2.2, Vh: 6.3, Ih: 0.45 },
  KT88:   { name: 'KT88 (beam)',      type: 'pent', mu: 8.8,  ex: 1.35, kg1: 730,  kg2: 4200, kp: 32, kvb: 16,  Pa: 42, Pg2: 8 , Vh: 6.3, Ih: 1.6 },
  '6550': { name: '6550 (beam)',      type: 'pent', mu: 7.9,  ex: 1.35, kg1: 890,  kg2: 4200, kp: 60, kvb: 24,  Pa: 42, Pg2: 6 , Vh: 6.3, Ih: 1.6 },
  '300B': { name: '300B (triode)',    type: 'tri',  mu: 3.95, ex: 1.4,  kg1: 1550, kg2: 0,    kp: 65, kvb: 300, Pa: 40, Pg2: 0 , Vh: 5, Ih: 1.2 },
  '2A3':  { name: '2A3 (triode)',     type: 'tri',  mu: 4.2,  ex: 1.4,  kg1: 1500, kg2: 0,    kp: 60, kvb: 300, Pa: 15, Pg2: 0 , Vh: 2.5, Ih: 2.5 }
};
const softplus = a => a > 30 ? a : Math.log1p(Math.exp(a));
const isTri = M => M.type === 'tri' || (['lin', 'pow', 'poly', 'table', 'ayumi', 'cl'].includes(M.type) && !!M.tri);
const R0 = x => x > 0 ? x : 0;
// ---- interpolated table: monotone cubic along each traced curve, then across the grid voltages ----
const tabCache = new WeakMap();
function tabFns(M) {
  let c = tabCache.get(M); if (c) return c;
  const tr = M.tr.slice().sort((a, b) => a.g - b.g).map(t => { let xs = t.xs.slice(), ys = t.ys.slice(); if (xs[0] > 0) { xs.unshift(0); ys.unshift(0); } return { g: t.g, f: mono(xs, ys) }; });
  c = { tr, g: tr.map(t => t.g), lo: tr[0].g, hi: tr[tr.length - 1].g }; tabCache.set(M, c); return c;
}
// electrode currents from electrode-to-cathode voltages
function currents(M, vg1, vg2, vp) {
  if (M.type === 'lin') {
    // linearized tube: i_p = g_m·(v_g1k − V_co + (v_g2k − V_g2,ref)/μ_s) + v_pk/r_p, cut off at 0 and limited by the knee line i_p ≤ v_pk/R_knee.
    // Screen row: 'own' i_s = g_ms·(v_g1k − V_cs) + g_ss·(v_g2k − V_g2,ref) + g_sp·v_pk, cut off at 0, zero when the plate row is cut off,
    // untouched by the knee; otherwise constant β: i_s = k2·i_p
    if (vp <= 0) return [0, 0];
    const eg = vg1 - M.Vco + (M.tri ? 0 : (vg2 - M.V2r) / M.mus);
    const il = M.gm * eg + vp / M.rp, ip = Math.max(0, M.Rk > 0 ? Math.min(il, vp / M.Rk) : il);
    if (M.tri) return [ip, 0];
    if (M.srow !== 'own') return [ip, M.k2 * ip];
    return [ip, il > 0 ? R0(M.gms * (vg1 - M.Vcs) + M.gss * (vg2 - M.V2r) + M.gsp * vp) : 0];
  }
  if (M.type === 'pow') {
    // power law (Child–Langmuir with a fitted exponent): I = K·(v_g1 + v_x/μ + V_0)^γ (γ = M.ex); pentodes add the knee (1 − e^(−v_p/V_sat), V_sat = M.Vk) and a plate slope (1 + λ v_p)
    if (vp <= 0) return [0, 0];
    const s = vg1 + (M.tri ? vp : vg2) / M.mu + (M.V0 || 0); if (s <= 0) return [0, 0];
    const base = M.K * Math.pow(s, M.ex);
    if (M.tri) return [base, 0];
    return [base * (1 - Math.exp(-vp / M.Vk)) * (1 + (M.lam || 0) * vp), M.kg2 > 0 ? Math.pow(s, M.ex) / M.kg2 : 0];
  }
  if (M.type === 'poly' || M.type === 'table') {
    if (vp <= 0) return [0, 0];
    const u = vg1 + (M.tri ? 0 : (vg2 - M.V2r) / M.mus);
    let ip = 0;
    if (M.type === 'poly') { const un = (u - M.u0) / M.us, wn = M.vx === 'sqrt' ? Math.sqrt(vp / M.ws) : vp / M.ws; let s = 0; for (const [i, j, c] of M.c) s += c * Math.pow(un, i) * Math.pow(wn, j); ip = u < M.ucut ? 0 : M.pw ? Math.pow(Math.max(0, s), M.pw) : s; }
    else { const T = tabFns(M), at = T.tr.map(x => Math.max(0, x.f(vp))), g = mono(T.g, at); ip = u < T.lo - (T.hi - T.lo) / Math.max(1, T.g.length - 1) ? 0 : g(u); }
    ip = Math.max(0, ip); return [ip, M.tri ? 0 : (M.k2 || 0) * ip];
  }
  if (M.type === 'ayumi') {
    // Ayumi Nakabayashi's model (v3.x): 3/2 law above the shifted grid v′_g = v_g1 + V_G0 ≥ 0 (GG, M.G0), a remote-cutoff power below it,
    // the cathode current limited by the diode line K_d·v_p^1.5; pentodes split it between plate and screen with a knee and plate slope
    const va = R0(vp), vs = M.tri ? va : R0(vg2), GG = vg1 + M.G0;
    const IK = GG >= 0 ? M.C * Math.pow(R0(GG + vs / M.mu), 1.5) : M.K2 * Math.pow(M.a1 * (vs + 1e-10), M.b1) * Math.pow(M.a2 * R0(GG + vs / M.mu2), M.e2);
    const g = R0(vg1), IG = g > 0 ? (M.Kg || 0) * Math.pow(g, 1.5) * (g / (va + g) * 1.2 + 0.4) : 0;
    // third element: the control-grid current I_g = K_g v_g^1.5 (1.2 v_g/(v_p+v_g) + 0.4), zero when the model file has no K_g
    if (M.tri) { const ik = IK - IG; return [R0(ik - R0(ik - M.Kd * Math.pow(va, 1.5))), 0, IG]; }
    if (vs <= 0) return [0, 0, IG];
    const IK2 = (IK - IG) * (1 - 0.4 * (Math.exp(-va / vs * 15) - Math.exp(-15)));
    const IG2T = IK2 * (M.Y2 * Math.pow(1 - va / (va + 10), 1.5) + M.Y3);
    const IK3 = IK2 * (va + M.EA) / (vs + M.EA);
    const IK4 = IK3 - R0(IK3 - M.Kd * Math.pow(va + R0(vs - va), 1.5));
    const x = IK4 - IG2T, IP = R0(x - R0(x - M.Kd * Math.pow(va, 1.5)));
    return [IP, R0(IK4 - IP), IG];
  }
  if (M.type === 'cl') {
    // Child–Langmuir: I_k = K·(v_g1 + v_x/μ (+ v_p/μ_p))^(3/2); pentodes (Leach/Rydel form): plate takes s_p (M.alpha) of it, limited below the knee by K·(v_g2/μ)^(3/2)·v_p/V_sat (M.Vk)
    if (vp <= 0) return [0, 0];
    if (M.tri) { const s0 = vg1 + vp / M.mu; return [s0 > 0 ? M.K * Math.pow(s0, 1.5) : 0, 0]; }
    const s0 = vg1 + vg2 / M.mu + (M.mup > 0 ? vp / M.mup : 0); if (s0 <= 0) return [0, 0];
    const ik = M.K * Math.pow(s0, 1.5), lin = M.K * Math.pow(R0(vg2 / M.mu), 1.5) * vp / M.Vk, ip = (M.alpha || 0.92) * Math.min(ik, lin);
    return [ip, R0(ik - ip)];
  }
  if (M.type === 'tri') {
    if (vp <= 0) return [0, 0];
    if (M.vo) vg1 += M.vo;
    const E1 = vp / M.kp * softplus(M.kp * (1 / M.mu + vg1 / Math.sqrt(M.kvb + vp * vp)));
    return [E1 > 0 ? 2 * Math.pow(E1, M.ex) / M.kg1 : 0, 0];
  }
  if (vg2 <= 0) return [0, 0];
  if (M.vo) vg1 += M.vo;
  const E1 = vg2 / M.kp * softplus(M.kp * (1 / M.mu + vg1 / vg2));
  const ip = E1 > 0 && vp > 0 ? 2 * Math.pow(E1, M.ex) / M.kg1 * Math.atan(vp / M.kvb) : 0;
  const s = vg1 + vg2 / M.mu, ig2 = s > 0 ? Math.pow(s, M.ex) / M.kg2 : 0;
  return [ip, ig2];
}
// one tube driven to half-primary voltage vt (plate swings down by vt) with grid-to-ground vg
function state(T, vt, vg) {
  const M = T.model, x = isTri(M) ? 0 : T.x, c = T.c;
  const vk = (T.Vk || 0) + c * vt, vp = T.Vb - vt, vs = T.Vs - x * vt;
  const [ip, ig2] = currents(M, vg - vk, vs - vk, vp - vk);
  return { ip, ig2, ieff: ip + x * ig2 + c * (ip + ig2), vp, vpk: vp - vk, vg2k: vs - vk, vg1k: vg - vk, vk };
}
function solveBias(T) {
  let lo = -400, hi = 5;
  const f = vg => state(T, 0, vg).ip - T.Iq;
  if (f(hi) < 0) return { vg: hi, ok: false };
  for (let i = 0; i < 70; i++) { const m = 0.5 * (lo + hi); if (f(m) < 0) lo = m; else hi = m; }
  return { vg: 0.5 * (lo + hi), ok: true };
}
const PP = T => T.topo === 'PP';
// MMF balance (currents referred to half primary N_h; PP: Ia-Ib = 4v/Raa, SE: I-I0 = v/Ra)
function solveV(T, vgA, vgB, I0) {
  const R = T.Raa, Vb = T.Vb;
  const f = v => PP(T) ? state(T, v, vgA).ieff - state(T, -v, vgB).ieff - 4 * v / R : state(T, v, vgA).ieff - I0 - v / R;
  let lo = -3 * Vb, hi = Vb;
  for (let i = 0; i < 48; i++) { const m = 0.5 * (lo + hi); if (f(m) > 0) lo = m; else hi = m; }
  return 0.5 * (lo + hi);
}
function simulate(T, bias, Vd, N = 64) {
  const I0 = state(T, 0, bias).ieff, out = { th: [], v: [], A: [], B: [] };
  for (let i = 0; i < N; i++) {
    const th = 2 * Math.PI * i / N, s = Math.sin(th), vgA = bias + Vd * s, vgB = bias - Vd * s;
    const v = solveV(T, vgA, vgB, I0);
    out.th.push(th); out.v.push(v); out.A.push(state(T, v, vgA)); if (PP(T)) out.B.push(state(T, -v, vgB));
  }
  return out;
}
function maxDrive(T, bias, guess) {
  // largest grid drive with grid-to-cathode never above 0 V (onset of grid current); a guess near the answer narrows the search
  const ok = Vd => { const s = simulate(T, bias, Vd, 32); return Math.max(...s.A.map(a => a.vg1k)) <= 0; };
  let lo = 0, hi = Math.max(5, 3 * Math.abs(bias - (T.Vk || 0)) + 20), it = 22;
  if (guess > 0 && ok(guess * 0.9) && !ok(guess * 1.15)) { lo = guess * 0.9; hi = guess * 1.15; it = 14; }
  else while (ok(hi) && hi < 5000) { lo = hi; hi *= 2; }
  for (let i = 0; i < it; i++) { const m = 0.5 * (lo + hi); if (ok(m)) lo = m; else hi = m; }
  return lo;
}
function harmonics(y, H = 9) {
  const N = y.length, out = [];
  for (let h = 1; h <= H; h++) { let re = 0, im = 0; for (let i = 0; i < N; i++) { re += y[i] * Math.cos(2 * Math.PI * h * i / N); im += y[i] * Math.sin(2 * Math.PI * h * i / N); } out.push(2 * Math.hypot(re, im) / N); }
  return out;
}
function smallSignal(T, bias) {
  // per tube: G = -dIeff/dv (fixed grid), gf = dIeff/dvg ; source R and gain at the half primary
  const d = 0.05, dv = 0.2;
  const G = -(state(T, dv, bias).ieff - state(T, -dv, bias).ieff) / (2 * dv);
  const gf = (state(T, 0, bias + d).ieff - state(T, 0, bias - d).ieff) / (2 * d);
  const M = T.model, s0 = state(T, 0, bias), x = isTri(M) ? 0 : T.x;
  const gm = (currents(M, s0.vg1k + d, s0.vg2k, s0.vpk)[0] - currents(M, s0.vg1k - d, s0.vg2k, s0.vpk)[0]) / (2 * d);
  const gp = (currents(M, s0.vg1k, s0.vg2k, s0.vpk + dv)[0] - currents(M, s0.vg1k, s0.vg2k, s0.vpk - dv)[0]) / (2 * dv);
  const Rsrc = PP(T) ? 2 / G : 1 / G;
  const gain = PP(T) ? gf / (G + 2 / T.Raa) : gf / (G + 1 / T.Raa);
  // primary copper inside the feedback: screen and cathode windings feed back the core EMF, not the plate terminal,
  // so only the plate's own conductance (and a UL or triode-strapped screen, which shares the plate copper) sees the
  // copper drop. Source behind the copper: R = 1/G + φ·R_cu, φ = (G_p + x·G_s)/G (1 for a plain pentode or triode)
  const ie = (dp, ds) => { const [ip, ig2] = currents(M, bias - s0.vk, s0.vg2k + ds, s0.vpk + dp); return ip + x * ig2 + T.c * (ip + ig2); };
  const Gp = (ie(dv, 0) - ie(-dv, 0)) / (2 * dv), Gs = x > 0 ? (ie(0, dv) - ie(0, -dv)) / (2 * dv) : 0;
  const phi = G > 0 ? Math.min(1, Math.max(0, (Gp + (T.scrCu ? x * Gs : 0)) / G)) : 1;
  return { G, gf, gm, rp: 1 / gp, mu: gm / gp, Rsrc, gain, phi };
}
// linearize the full model at the idle point Q (plain connection: no tap or cathode winding at idle).
// method 'tangent': slopes at Q (small signal); 'secant': g_m from Q to V_g1k = 0 at the same plate voltage (large signal)
// srow 'own': the screen row has its own three partials from the full model; 'beta': constant β = I_S/I_P, screen row = β × plate row
function extractLin(T, method = 'secant', srow = 'own') {
  if (T.bmode && T.bmode !== 'fixed') { const B = prepBias(T); T = { ...T, bmode: 'fixed', Vk: 0, Iq: B.T.Iq, Vb: T.Vb - B.Vk, Vs: T.Vs ? T.Vs - B.Vk : T.Vs }; }
  const M = T.model, tri = isTri(M), b = solveBias(T), vg = b.vg, Vs = tri ? 0 : T.Vs, Vb = T.Vb, own = !tri && srow !== 'beta';
  // difference steps; the constant-β row (and the triode) keep the steps older designs were extracted with
  const dg = own ? 0.01 : 0.05, dv = own ? 0.05 : 0.5;
  const I = (g, s, p, k = 0) => currents(M, g, s, p)[k];
  const [ip, ig2] = currents(M, vg, Vs, Vb);
  const gmT = (I(vg + dg, Vs, Vb) - I(vg - dg, Vs, Vb)) / (2 * dg), gp = Math.max(1e-9, (I(vg, Vs, Vb + dv) - I(vg, Vs, Vb - dv)) / (2 * dv));
  // secant: aim the V_g1k = 0 line at the full model's peak current at full drive (its lowest plate voltage), so peak current and power match
  let gm = gmT;
  if (method === 'secant' && vg < -0.5) { const f = run({ ...T, vpk: null, drive: 1 }), vlo = Math.max(1, f.tA.vmin), Ipk = I(0, Vs, vlo); gm = Math.max(gmT * 0.2, (Ipk - ip - (vlo - Vb) * gp) / (0 - vg)); }
  const g2 = tri ? 0 : (I(vg, Vs + dv, Vb) - I(vg, Vs - dv, Vb)) / (2 * dv);
  const rp = 1 / gp, Vco = vg - (ip - Vb * gp) / gm;
  // knee line through the origin (pentodes): to the point where the V_g1k = 0 curve reaches 90 % of its current at the idle plate voltage
  let Rk = 0;
  if (!tri) { const top = I(0, Vs, Vb); let Vk = Vb; for (let i = 1; i <= 800; i++) { const v = Vb * i / 800; if (I(0, Vs, v) >= 0.9 * top) { Vk = v; break; } } Rk = Vk / Math.max(1e-9, I(0, Vs, Vk)); }
  const k2 = tri ? 0 : ig2 / Math.max(ip, 1e-12);
  // secant in the own row: the g1 slope grows by the same factor on both rows (g_ms with g_mp); the other four partials stay tangent
  const mus = tri ? 0 : g2 > 1e-12 ? (own ? gm : gmT) / g2 : 1e6;
  const X = { type: 'lin', tri, gm, rp, mu: gm * rp, mus, Vco, Rk, k2, V2r: Vs, Pa: M.Pa, Pg2: M.Pg2, method };
  if (tri) return X;
  X.srow = own ? 'own' : 'beta';
  if (own) {
    const gmsT = (I(vg + dg, Vs, Vb, 1) - I(vg - dg, Vs, Vb, 1)) / (2 * dg);
    X.gms = Math.max(0, gmsT * (gmT > 0 ? gm / gmT : 1));
    X.gsp = (I(vg, Vs, Vb + dv, 1) - I(vg, Vs, Vb - dv, 1)) / (2 * dv);
    X.gss = Math.max(1e-9, (I(vg, Vs + dv, Vb, 1) - I(vg, Vs - dv, Vb, 1)) / (2 * dv));
    X.Vcs = X.gms > 0 ? vg - (ig2 - X.gsp * Vb) / X.gms : 0;
  }
  return X;
}
// the six conductances of a linear model (S): own g_mp, g_pp, g_ps (plate) and g_ms, g_sp, g_ss (screen)
function linPorts(M) {
  const gpp = 1 / M.rp, gps = M.tri ? 0 : M.gm / M.mus;
  if (M.tri) return { gmp: M.gm, gpp, gps, gms: 0, gsp: 0, gss: 0 };
  if (M.srow !== 'own') return { gmp: M.gm, gpp, gps, gms: M.k2 * M.gm, gsp: M.k2 * gpp, gss: M.k2 * gps };
  return { gmp: M.gm, gpp, gps, gms: M.gms, gsp: M.gsp, gss: M.gss };
}
function ideal(T, vpk) {
  // straight-line class A / class B model (the classic composite load line)
  const R = T.Raa, Vb = T.Vb, Iq = T.Iq, N = 720;
  let Pd = 0;
  for (let i = 0; i < N; i++) {
    const v = vpk * Math.sin(2 * Math.PI * i / N);
    const ia = PP(T) ? Math.max(0, Iq + 2 * v / R, 4 * v / R) : Math.max(0, Iq + v / R);
    Pd += ia * (Vb - v) / N;
  }
  const Pout = PP(T) ? 2 * vpk * vpk / R : vpk * vpk / (2 * R);
  return { Pout, Pd, classA: PP(T) ? Math.min(1, Iq * R / 2 / vpk) : 1, alpha: vpk / Vb, lambda: Iq * R / (2 * Vb) };
}
// ---------- bias: fixed (grid supply), cathode resistor bypassed by C_k, or a zener in the cathode ----------
// Cathode bias: the grid returns to ground and the cathode sits at V_k above it, so V_g1k = −V_k and the plate and screen
// see V_b − V_k. Shared R_k in push-pull carries both tubes' current. Either the idle current is the decision (R_k or V_z
// follows) or the part is (the idle current follows).
const kShare = T => PP(T) && T.kshare !== 'each' ? 2 : 1;
const ikOf = st => st.ip + st.ig2;   // cathode current per tube (plate + screen)
function prepBias(T) {
  const bm = T.bmode || 'fixed';
  if (bm === 'fixed') { const b = solveBias({ ...T, Vk: 0 }); return { T: { ...T, Vk: 0 }, bias: b.vg, ok: b.ok, bm, Vk: 0 }; }
  const n = kShare(T), at = V => state({ ...T, Vk: V }, 0, 0), top = Math.max(1, 0.95 * T.Vb);
  let Vk, ok = true, from;
  if (bm === 'zener' && +T.Vz > 0) { Vk = Math.min(+T.Vz, top); from = 'part'; }
  else if (bm === 'cath' && +T.Rk > 0) {
    let lo = 0, hi = top; for (let i = 0; i < 60; i++) { const m = 0.5 * (lo + hi); if (m - T.Rk * n * ikOf(at(m)) < 0) lo = m; else hi = m; }
    Vk = 0.5 * (lo + hi); from = 'part';
  } else {
    if (at(0).ip < T.Iq) { Vk = 0; ok = false; }
    else { let lo = 0, hi = top; for (let i = 0; i < 60; i++) { const m = 0.5 * (lo + hi); if (at(m).ip > T.Iq) lo = m; else hi = m; } Vk = 0.5 * (lo + hi); }
    from = 'Iq';
  }
  const q = at(Vk), Ik = ikOf(q);
  const Rk = bm === 'cath' ? (+T.Rk > 0 ? +T.Rk : Vk / Math.max(n * Ik, 1e-9)) : null;
  return { T: { ...T, Vk, Iq: q.ip }, bias: 0, ok, bm, Vk, Rk, n, Ik, from };
}
// bypassed cathode resistor under drive: the capacitor holds V_k at R_k × the average cathode current, which rises in class AB
// (the bias shifts more negative and power drops); a zener holds V_k fixed; fixed bias does not move
function driveSim(T, B, Vd, N = 96, V0) {
  if (B.bm !== 'cath' || !(Vd > 0)) return { sim: simulate(T, B.bias, Vd, N), Vk: T.Vk };
  const n = B.n, R = B.Rk, avg = sim => { const a = sim.A.map(ikOf), b = PP(T) ? sim.B.map(ikOf) : a; return (a.reduce((p, q) => p + q, 0) + b.reduce((p, q) => p + q, 0)) / (a.length + b.length); };
  const g0 = Math.max(1e-6, (ikOf(state({ ...T, Vk: T.Vk - 0.5 }, 0, 0)) - ikOf(state({ ...T, Vk: T.Vk + 0.5 }, 0, 0))));
  let V = V0 > 0 ? V0 : T.Vk;
  for (let i = 0; i < 8; i++) { const s = simulate({ ...T, Vk: V }, 0, Vd, 48), tgt = R * n * avg(s), dV = (tgt - V) / (1 + R * n * g0); V = Math.max(0, V + dV); if (Math.abs(dV) < 0.005) break; }
  return { sim: N > 0 ? simulate({ ...T, Vk: V }, 0, Vd, N) : null, Vk: V };
}
function run(T) {
  T = { ...T, Vb: Math.min(2000, Math.max(20, T.Vb)), Vs: Math.min(2000, Math.max(0, T.Vs)), Iq: Math.min(2, Math.max(1e-4, T.Iq)), Raa: Math.min(1e6, Math.max(20, T.Raa)) };
  const warn = [], M = T.model;
  const B = prepBias(T); if (!B.ok) warn.push(B.bm === 'fixed' ? 'This tube cannot reach the idle current at 0 V bias.' : 'This tube cannot reach the idle current even with 0 V across the cathode part.');
  T = B.T;
  const bias = B.bias;
  // maximum drive: grid-current onset; with a bypassed cathode resistor the bias shifts with drive, so iterate the onset with it
  let Vmax, VkMax = T.Vk;
  if (B.bm === 'cath' && !(T.c > 0.001)) {
    // no cathode winding: the grid's peak V_g1k is V_d − V_k, so the onset is where the drive equals the (shifted) cathode voltage
    // secant on h(V_d) = V_k(V_d) − V_d
    let x0 = T.Vk, h0 = driveSim(T, B, x0, 0).Vk - x0, x1 = x0 + h0, k1 = driveSim(T, B, x1, 0, x0 + h0).Vk, h1 = k1 - x1; VkMax = k1;
    for (let i = 0; i < 8 && Math.abs(h1) > 0.005; i++) { const x2 = Math.abs(h1 - h0) > 1e-9 ? x1 - h1 * (x1 - x0) / (h1 - h0) : x1 + h1; x0 = x1; h0 = h1; x1 = Math.max(0, x2); k1 = driveSim(T, B, x1, 0, VkMax).Vk; h1 = k1 - x1; VkMax = k1; }
    Vmax = x1 + h1;
  } else Vmax = maxDrive(T, bias);
  if (B.bm === 'cath' && T.c > 0.001) for (let i = 0; i < 3; i++) { VkMax = driveSim(T, B, Vmax, 0, VkMax).Vk; const v2 = maxDrive({ ...T, Vk: VkMax }, bias, Vmax + (VkMax - T.Vk)); if (Math.abs(v2 - Vmax) < 0.02) { Vmax = v2; break; } Vmax = v2; }
  const Vd = T.vpk != null && isFinite(T.vpk) ? Math.max(0, T.vpk) : Vmax * Math.max(0, Math.min(1, T.drive));
  // full drive: the user's maximum (T.vfull) or, if none, the grid-current onset; everything the transformer and the checks see is taken there
  const Vf = T.vfull != null && isFinite(T.vfull) && T.vfull >= 0 ? T.vfull : Vmax;
  const dF = driveSim(T, B, Vf, 96, Math.abs(Vf - Vmax) < 1e-6 ? VkMax : 0), dA = Math.abs(Vd - Vf) < 1e-9 ? dF : driveSim(T, B, Vd);
  const sim = dA.sim, simF = dF.sim;
  const vout = sim.v.map(v => PP(T) ? 2 * v : v);
  const hs = harmonics(vout), P1 = hs[0] * hs[0] / 2 / T.Raa;
  const thd = 100 * Math.sqrt(hs.slice(1).reduce((a, h) => a + h * h, 0)) / Math.max(hs[0], 1e-12);
  const mean = a => a.reduce((p, q) => p + q, 0) / a.length;
  const tube = arr => ({ Ip: mean(arr.map(a => a.ip)), Ig2: mean(arr.map(a => a.ig2)), Pa: mean(arr.map(a => a.ip * a.vpk)), Pg2: mean(arr.map(a => a.ig2 * a.vg2k)),
    ipk: Math.max(...arr.map(a => a.ip)), vmin: Math.min(...arr.map(a => a.vp)), cond: 360 * arr.filter(a => a.ip > 0.1 * T.Iq).length / arr.length });
  const tA = tube(sim.A), tF = tube(simF.A), q = state(T, 0, bias);
  const hF = harmonics(simF.v.map(v => PP(T) ? 2 * v : v)), P1max = hF[0] * hF[0] / 2 / T.Raa, thdF = 100 * Math.sqrt(hF.slice(1).reduce((a, h) => a + h * h, 0)) / Math.max(hF[0], 1e-12);
  const PinF = (PP(T) ? 2 : 1) * (T.Vb * tF.Ip + T.Vs * tF.Ig2);
  const Pin = (PP(T) ? 2 : 1) * (T.Vb * tA.Ip + T.Vs * tA.Ig2);
  const ss = smallSignal(T, bias);
  const pent = { ...T, x: 0, c: 0, Vs: T.Vs }, bP = solveBias(pent), ssP = smallSignal(pent, bP.vg);
  // bias part: cathode current, dissipation in R_k or the zener, the shift under drive
  const n = B.n || 1, IkQ = ikOf(q), IkA = mean([...sim.A, ...(PP(T) ? sim.B : [])].map(ikOf)), IkF = mean([...simF.A, ...(PP(T) ? simF.B : [])].map(ikOf));
  const bp = B.bm === 'fixed' ? { bm: 'fixed' } : { bm: B.bm, from: B.from, n, Vk: T.Vk, VkA: dA.Vk, VkF: dF.Vk, Rk: B.Rk, Ik: IkQ * n,
    P: B.bm === 'cath' ? { idle: T.Vk * T.Vk / B.Rk, A: dA.Vk * dA.Vk / B.Rk, F: dF.Vk * dF.Vk / B.Rk } : { idle: T.Vk * IkQ * n, A: T.Vk * IkA * n, F: T.Vk * IkF * n },
    kk: IkQ / Math.max(q.ip, 1e-12) };
  const vpk = Math.max(...sim.v.map(Math.abs));
  const id = ideal({ ...T, Vb: T.Vb - (T.Vk || 0) }, vpk);
  // winding currents (per tube, referred to each winding) for the transformer
  const x = isTri(M) ? 0 : T.x, rms = a => Math.sqrt(mean(a.map(v => v * v)));
  const acOf = f => { const a = simF.A.map(f), m = mean(a); return { dc: m, ac: rms(a.map(v => v - m)) }; };
  const wind = { plate: acOf(a => a.ip), screen: acOf(a => a.ig2), screenPart: acOf(a => a.ip + a.ig2), cath: acOf(a => a.ip + a.ig2) };
  if (Math.max(Vd, Vf) > Vmax * 1.001) warn.push(`At ${Vd > Vf ? 'this' : 'maximum'} drive the grid swings ${(Math.max(Vd, Vf) - Vmax).toFixed(1)} V past the grid-current onset (class A2). Grid current and the load it puts on the driver are not modelled.`);
  if (Math.max(tA.Pa, tF.Pa) > M.Pa) warn.push(`Plate dissipation ${Math.max(tA.Pa, tF.Pa).toFixed(1)} W exceeds the ${M.Pa} W rating${tF.Pa >= tA.Pa ? ' at maximum drive' : ' at this drive'}.`);
  if (q.ip * q.vpk > M.Pa) warn.push(`Idle dissipation ${(q.ip * q.vpk).toFixed(1)} W exceeds the ${M.Pa} W rating.`);
  if (!isTri(M) && Math.max(tA.Pg2, tF.Pg2) > M.Pg2) warn.push(`Screen dissipation ${Math.max(tA.Pg2, tF.Pg2).toFixed(1)} W exceeds the ${M.Pg2} W rating.`);
  if (B.bm === 'cath' && dF.Vk > T.Vk * 1.001) warn.push(`At maximum drive the cathode voltage rises from ${T.Vk.toFixed(1)} V to ${dF.Vk.toFixed(1)} V: the average current grows and the bias shifts more negative.`);
  return { Iq: T.Iq, Vk: T.Vk || 0, bp, bias, Vmax, Vd, Vf, sim, simF, P1, P1max, condMax: tF.cond, thd, thdF, hs, hsF: hF, tA, tF, q, Pin, PinF, eff: 100 * P1 / Pin, effF: 100 * P1max / PinF, ss, ssP, id, vpk, wind, warn, x, a2: Vd > Vmax * 1.001, a2F: Vf > Vmax * 1.001 };
}

// ---------- input network and stage response (small signal) ----------
// driver (Thevenin R_d) → coupling C_c → node with R_g to AC ground → grid stopper R_gs → grid, loaded by
// C_in = C_g1(all but plate) + C_ga(1 + |A|) (Miller). The cathode part adds Z_k = R_k ∥ 1/(jωC_k) (or r_z ∥ C) in series with the
// cathode: the source seen by the transformer becomes R_src + n_k (1 + μ_eff) k_k Z_k, μ_eff = g_f/G; a shared push-pull cathode
// carries no differential signal, so it drops out there.
const cplx = (r, i = 0) => ({ r, i }), cad = (a, b) => cplx(a.r + b.r, a.i + b.i), cmu = (a, b) => cplx(a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r);
const cdv = (a, b) => { const d = b.r * b.r + b.i * b.i; return cplx((a.r * b.r + a.i * b.i) / d, (a.i * b.r - a.r * b.i) / d); };
const cpr = (a, b) => cdv(cmu(a, b), cad(a, b)), cab = a => Math.hypot(a.r, a.i);
function inputNet(o, f) {
  const w = 2 * Math.PI * f, Zc = o.Cin > 0 ? cplx(0, -1 / (w * o.Cin)) : cplx(1e15), Zb = cad(cplx(o.Rgs || 0), Zc);
  const ZA = o.Rg > 0 ? cpr(cplx(o.Rg), Zb) : Zb, Zcc = o.Cc > 0 ? cplx(0, -1 / (w * o.Cc)) : cplx(0);
  const VA = cdv(ZA, cad(cad(cplx(o.Rd || 0), Zcc), ZA));
  return cmu(VA, cdv(Zc, Zb));
}
function cathZ(o, f) {
  // per-tube cathode impedance that degenerates the signal (0 when bypass is ideal or shared in push-pull)
  if (!o || o.bm === 'fixed' || o.shared) return cplx(0);
  const w = 2 * Math.PI * f, R = o.bm === 'zener' ? Math.max(o.rz || 0, 0.01) : o.Rk, C = o.C;
  return C > 0 ? cpr(cplx(R), cplx(0, -1 / (w * C))) : cplx(R);
}
// series source impedance the cathode adds, as seen at the plate (per side in push-pull)
function cathSrc(o, f) { const Z = cathZ(o, f); return cmu(Z, cplx((o.np || 1) * (1 + (o.mu || 0)) * (o.kk || 1))); }
function stageResp(o, fr) {
  // tube stage alone into its reflected load R_L, relative to an ideal bypass and no input network
  return fr.map(f => { const Zs = cad(cplx(o.Rsrc), cathSrc(o, f)), Hk = cdv(cplx(o.Rsrc + o.RL), cad(Zs, cplx(o.RL))); return cmu(inputNet(o, f), Hk); });
}
// ---------- driver stage (small-signal triodes) ----------
// Topologies: 'cc' common cathode (one output), 'ltp' long-tailed pair and 'cath' cathodyne (two antiphase outputs).
// Every output is capacitor-coupled to the next grid leak R_gn for now; the data carries 'coupling' so DC and
// interstage-transformer coupling (split secondary) can be added. Plate currents from the same model code as the output tubes.
const DRV_PRESETS = {
  '12AX7': { type: 'tri', name: '12AX7 / ECC83', mu: 100, ex: 1.4, kg1: 1060, kp: 600, kvb: 300, Pa: 1.0, Cgk: 1.6, Cga: 1.7, Vhk: 180 },
  '12AT7': { type: 'tri', name: '12AT7 / ECC81', mu: 60, ex: 1.35, kg1: 460, kp: 300, kvb: 300, Pa: 2.5, Cgk: 2.2, Cga: 1.5, Vhk: 90 },
  '12AU7': { type: 'tri', name: '12AU7 / ECC82', mu: 21.5, ex: 1.3, kg1: 1180, kp: 84, kvb: 300, Pa: 2.75, Cgk: 1.6, Cga: 1.5, Vhk: 200 },
  'ECC99': { type: 'tri', name: 'ECC99', mu: 23.33, ex: 1.48, kg1: 448.5, kp: 172.65, kvb: 79.57, Pa: 5, Cgk: 6, Cga: 5, Vhk: 200 }
};
// power-tube drivers for cathode drive (task 004): the default EL34 wired as a triode, Ayumi's model file EL34T.inc
const KD_POWER = {
  'EL34T': { type: 'ayumi', tri: true, name: 'EL34T (Ayumi)', G0: 0.29360503, a1: 0.040003405, b1: -0.73308055, a2: 0.67171782, mu2: 8.2063559, e2: 2.2330806, C: 0.0033402929, mu: 12.216969,
    K2: 0.0019762451, Kg: 0.0016701465, Kd: 0.0020885491, Pa: 25, Pg2: 8, Vh: 6.3, Ih: 1.5, Cgk: 9.1, Cga: 7.2, Vhk: 100, notice: 'Copyright 2003--2008 by Ayumi Nakabayashi, All rights reserved.' }
};
const ipT = (M, vgk, vpk) => currents(M, vgk, 0, vpk)[0];
// solve i = ip(vg − vk(i), vp(i) − vk(i)) for a monotone case by bisection on i
function solveI(f, hi) { let lo = 0; hi = hi || 0.2; for (let k = 0; k < 40 && f(hi) > 0; k++) hi *= 2; for (let k = 0; k < 32; k++) { const m = 0.5 * (lo + hi); if (f(m) > 0) lo = m; else hi = m; } return 0.5 * (lo + hi); }
function drvQ(D) {
  // DC operating point
  const M = D.model, B = D.Vb;
  if (D.topo === 'cc') { const I = solveI(i => ipT(M, -i * D.Rk, B - i * (D.Ra + D.Rk)) - i); return { I: [I], Vk: I * D.Rk, Vp: [B - I * D.Ra], Vg: 0 }; }
  if (D.topo === 'cath') { const I = solveI(i => ipT(M, -i * D.Rb, B - i * (2 * D.Rl + D.Rb)) - i); return { I: [I], Vk: I * (D.Rb + D.Rl), Vp: [B - I * D.Rl], Vg: I * D.Rl }; }
  // LTP: grids return to the junction of R_k (bias) and R_t (tail)
  const each = (Vk, Vg, Ra) => solveI(i => ipT(M, Vg - Vk, B - i * Ra - Vk) - i);
  let lo = 0, hi = B; const g = It => { const Vk = It * (D.Rk + D.Rt), Vg = It * D.Rt; return each(Vk, Vg, D.Ra) + each(Vk, Vg, D.Ra2) - It; };
  for (let k = 0; k < 50; k++) { const m = 0.5 * (lo + hi) / (D.Rk + D.Rt); if (g(m) > 0) lo = 0.5 * (lo + hi); else hi = 0.5 * (lo + hi); }
  const It = 0.5 * (lo + hi) / (D.Rk + D.Rt), Vk = It * (D.Rk + D.Rt), Vg = It * D.Rt, I1 = each(Vk, Vg, D.Ra), I2 = each(Vk, Vg, D.Ra2);
  return { I: [I1, I2], Vk, Vp: [B - I1 * D.Ra, B - I2 * D.Ra2], Vg };
}
function drvSlopes(M, vgk, vpk) { const d = 0.02, dv = 0.2, gm = (ipT(M, vgk + d, vpk) - ipT(M, vgk - d, vpk)) / (2 * d), gp = Math.max(1e-12, (ipT(M, vgk, vpk + dv) - ipT(M, vgk, vpk - dv)) / (2 * dv)); return { gm, rp: 1 / gp, mu: gm / gp }; }
// small-signal gains at frequency f (complex), outputs per side, output impedances
function drvSmall(D, Q, f) {
  const M = D.model, w = 2 * Math.PI * (f || 1000), par = (a, b) => a * b / (a + b);
  if (D.topo === 'cc') {
    const s = drvSlopes(M, -Q.Vk, Q.Vp[0] - Q.Vk), RL = par(D.Ra, D.Rgn), Zk = D.Ck > 0 ? cpr(cplx(D.Rk), cplx(0, -1 / (w * D.Ck))) : cplx(D.Rk);
    const den = cad(cplx(s.rp + RL), cmu(Zk, cplx(s.mu + 1))), A = cdv(cplx(-s.mu * RL), den);
    return { s: [s], A: [A], Zout: [par(D.Ra, s.rp + (s.mu + 1) * (D.Ck > 0 ? 0 : D.Rk))] };
  }
  if (D.topo === 'cath') {
    const s = drvSlopes(M, -Q.I[0] * D.Rb, Q.Vp[0] - Q.Vk), Zp = par(D.Rl, D.Rgn), Zk = par(D.Rl + D.Rb, D.Rgn), i = s.mu / (s.rp + Zp + (s.mu + 1) * Zk);
    return { s: [s], A: [cplx(-i * Zp), cplx(i * Zk)], Zout: [par(Zp, s.rp + (s.mu + 1) * Zk), par(Zk, (s.rp + Zp) / (s.mu + 1))] };
  }
  const s1 = drvSlopes(M, Q.Vg - Q.Vk, Q.Vp[0] - Q.Vk), s2 = drvSlopes(M, Q.Vg - Q.Vk, Q.Vp[1] - Q.Vk);
  const R1 = par(D.Ra, D.Rgn), R2 = par(D.Ra2, D.Rgn), RT = D.Rk + D.Rt, a1 = 1 / (s1.rp + R1), a2 = 1 / (s2.rp + R2), v2 = D.inMode === 'diff' ? -1 : 0;
  // v_k = R_T(i1 + i2); i_j = a_j(μ v_j − (μ+1) v_k)
  const vk = RT * (a1 * s1.mu + a2 * s2.mu * v2) / (1 + RT * ((s1.mu + 1) * a1 + (s2.mu + 1) * a2));
  const i1 = a1 * (s1.mu - (s1.mu + 1) * vk), i2 = a2 * (s2.mu * v2 - (s2.mu + 1) * vk);
  const Zkk1 = par(RT, (s2.rp + R2) / (s2.mu + 1)), Zkk2 = par(RT, (s1.rp + R1) / (s1.mu + 1));
  return { s: [s1, s2], A: [cplx(-i1 * R1), cplx(-i2 * R2)], vk, Zout: [par(D.Ra, s1.rp + (s1.mu + 1) * Zkk1), par(D.Ra2, s2.rp + (s2.mu + 1) * Zkk2)] };
}
// one instant of the large-signal circuit: coupling capacitors hold the DC, AC loads are R ∥ R_gn; returns grid-to-cathode
// voltages, currents and the output deviations
function drvAt(D, Q, v) {
  const M = D.model, par = (a, b) => a * b / (a + b);
  if (D.topo === 'cc') {
    const RL = par(D.Ra, D.Rgn), I0 = Q.I[0], byp = D.Ck > 0;
    const i = solveI(x => ipT(M, v - (byp ? Q.Vk : x * D.Rk), Q.Vp[0] - (x - I0) * RL - (byp ? Q.Vk : x * D.Rk)) - x);
    const vk = byp ? Q.Vk : i * D.Rk; return { vgk: [v - vk], i: [i], out: [-(i - I0) * RL], vk, vp: [Q.Vp[0] - (i - I0) * RL] };
  }
  if (D.topo === 'cath') {
    const Zp = par(D.Rl, D.Rgn), Zk = par(D.Rl + D.Rb, D.Rgn), I0 = Q.I[0];
    const i = solveI(x => { const vk = Q.Vk + (x - I0) * Zk; return ipT(M, Q.Vg + v - vk, Q.Vp[0] - (x - I0) * Zp - vk) - x; });
    const vk = Q.Vk + (i - I0) * Zk; return { vgk: [Q.Vg + v - vk], i: [i], out: [-(i - I0) * Zp, (i - I0) * Zk], vk, vp: [Q.Vp[0] - (i - I0) * Zp] };
  }
  const R1 = par(D.Ra, D.Rgn), R2 = par(D.Ra2, D.Rgn), RT = D.Rk + D.Rt, v2 = D.inMode === 'diff' ? -v : 0;
  const tube = (vk, vg, Vp0, I0, R) => solveI(x => ipT(M, Q.Vg + vg - vk, Vp0 - (x - I0) * R - vk) - x, 4 * I0 + 0.002);
  let lo = Math.max(0, Q.Vk - 3 * Math.abs(v) - 5), hi = Q.Vk + 3 * Math.abs(v) + 5;
  for (let k = 0; k < 26; k++) { const vk = 0.5 * (lo + hi); if (vk - RT * (tube(vk, v, Q.Vp[0], Q.I[0], R1) + tube(vk, v2, Q.Vp[1], Q.I[1], R2)) < 0) lo = vk; else hi = vk; }
  const vk = 0.5 * (lo + hi), i1 = tube(vk, v, Q.Vp[0], Q.I[0], R1), i2 = tube(vk, v2, Q.Vp[1], Q.I[1], R2);
  return { vgk: [Q.Vg + v - vk, Q.Vg + v2 - vk], i: [i1, i2], out: [-(i1 - Q.I[0]) * R1, -(i2 - Q.I[1]) * R2], vk, vp: [Q.Vp[0] - (i1 - Q.I[0]) * R1, Q.Vp[1] - (i2 - Q.I[1]) * R2] };
}
function drvLocus(D, Q, vin, N) { const v = [], i = []; for (let k = 0; k <= N; k++) { const st = drvAt(D, Q, vin * Math.sin(2 * Math.PI * k / N)); v.push(st.vp[0] - st.vk); i.push(st.i[0]); } return { v, i }; }
function driverBase(D) {
  // operating point, small signal and headroom: independent of the level the output stage asks for
  const Q = drvQ(D), ss = drvSmall(D, Q, 1000), n = Q.I.length, nOut = D.topo === 'cc' ? 1 : 2;
  const gains = ss.A.map(cab), Amin = Math.min(...gains);
  // headroom: the largest input before a triode's grid conducts (V_gk ≥ 0) or a triode cuts off (i < 2 % of idle); checked
  // at the two peaks of the input sine, where they happen
  const clip = vin => [vin, -vin].some(v => { const st = drvAt(D, Q, v); return st.vgk.some(x => x >= 0) || st.i.some((x, j) => x < 0.02 * Q.I[Math.min(j, n - 1)]); });
  let lo = 0, hi = Math.max(1, 3 * Q.Vk + 5); while (!clip(hi) && hi < 2000) { lo = hi; hi *= 2; }
  for (let k = 0; k < 18; k++) { const m = 0.5 * (lo + hi); if (clip(m)) hi = m; else lo = m; }
  const vinMax = lo, a = drvAt(D, Q, vinMax), b = drvAt(D, Q, -vinMax), outMax = Math.min(...a.out.map((x, j) => Math.abs(x - b.out[j]) / 2));
  const Pa = Q.I.map((I, j) => I * (Q.Vp[Math.min(j, Q.Vp.length - 1)] - Q.Vk));
  return { Q, ss, gains, Amin, vinMax, outMax, Pa, nOut, balance: nOut === 2 ? gains[1] / gains[0] : 1, Vhk: Q.Vk };
}
function driverAt(D, B, need) {
  // the input that gives the required drive on the weaker output, and the THD of each output there
  const N = 32, Q = B.Q, wave = vin => { const o = Array.from({ length: B.nOut }, () => []); for (let k = 0; k < N; k++) { const st = drvAt(D, Q, vin * Math.sin(2 * Math.PI * k / N)); st.out.forEach((x, j) => o[j].push(x)); } return o; };
  let vinNeed = need > 0 ? need / Math.max(B.Amin, 1e-9) : 0, thd = [];
  if (need > 0) {
    let o = wave(vinNeed);
    for (let k = 0; k < 2; k++) { const f1 = Math.min(...o.map(x => harmonics(x, 3)[0])); if (!(f1 > 0) || Math.abs(f1 / need - 1) < 0.003) break; vinNeed *= need / f1; o = wave(vinNeed); }
    thd = o.map(x => { const h = harmonics(x, 7); return 100 * Math.sqrt(h.slice(1).reduce((a, y) => a + y * y, 0)) / Math.max(h[0], 1e-12); });
  }
  return { vinNeed, thd };
}
// the plate-voltage and cathode-current stress on a driver or preamp triode over one cycle of the input vin (peak):
// idle and highest plate-to-cathode voltage, idle, average and peak current, the worst of its triodes
function drvStress(D, Q, vin, N = 48) {
  const n = Q.I.length, o = { Vq: 0, Vpk: 0, Iq: Math.max(...Q.I), Iavg: 0, Ipk: 0 }, sum = new Array(n).fill(0);
  Q.I.forEach((I, j) => o.Vq = Math.max(o.Vq, Q.Vp[Math.min(j, Q.Vp.length - 1)] - Q.Vk));
  for (let k = 0; k < N; k++) { const st = drvAt(D, Q, (vin || 0) * Math.sin(2 * Math.PI * k / N)); st.i.forEach((i, j) => { sum[j] += i; o.Ipk = Math.max(o.Ipk, i); o.Vpk = Math.max(o.Vpk, st.vp[Math.min(j, st.vp.length - 1)] - st.vk); }); }
  o.Iavg = Math.max(...sum) / N;
  return o;
}
function driver(D, need) { const B = driverBase(D); return { ...B, ...driverAt(D, B, need) }; }
// driver frequency response: its own cathode bypass (common cathode) and the input pole from the source resistance and the
// driver's Miller capacitance; normalised to 1 kHz
function drvResp(D, r, fr) {
  const g = f => drvSmall(D, r.Q, f).A[0], g0 = g(1000), A = r.gains[0], Cin = ((D.model.Cgk || 0) + (D.model.Cga || 0) * (1 + (D.topo === 'cc' || D.topo === 'ltp' ? A : 0))) * 1e-12;
  return fr.map(f => { const w = 2 * Math.PI * f, pole = cdv(cplx(1), cplx(1, w * (D.Rs || 0) * Cin)); return cmu(cdv(g(f), g0), pole); });
}
// the resistance a driver's grid leak R_g presents to the stage before it: in a long-tailed pair or a cathodyne the leak
// returns to a point that follows the input, which bootstraps it
function drvInputR(D, Q, Rg) {
  if (D.topo === 'cc') return Rg;
  const s = drvSmall(D, Q, 1000), k = D.topo === 'cath' ? s.A[1].r * D.Rl / (D.Rl + D.Rb) : s.vk * D.Rt / (D.Rk + D.Rt);
  return Rg / Math.max(0.05, 1 - k);
}
// ---------- single-ended cathode drive (task 003): the driver feeds an interstage transformer whose secondary (the drive
// winding) sits in the output tube's cathode. Ideal transformer: ratio n_i (primary : secondary) and copper R_ip, R_is only.
// Driver 'cc' (plate feeds the primary, R_k fully bypassed) or 'cf' (cathode follower: cathode feeds the primary, grid held at
// V_G). Output grid: fixed DC bias V_G,o plus an ideal AC feedback k_fb of the plate signal. Triode or triode-connected output.
// Small signal, R'_L = n_o² R_L:  CC v_th = μ_d v_i/n_i, R_th = (r_pd + R_ip)/n_i² + R_is;
//   CF v_th = μ_d/(μ_d+1) v_i/n_i, R_th = (r_pd/(μ_d+1) + R_ip)/n_i² + R_is;
//   A = (μ_o+1) R'_L (v_th/v_i) / (R'_L(1 + k_fb μ_o) + r_po + (μ_o+1) R_th), Z_o = (r_po + (μ_o+1) R_th)/(1 + k_fb μ_o),
//   Z_in,k = (r_po + R'_L(1 + k_fb μ_o))/(μ_o+1); load on the driver R_ip + n_i²(R_is + Z_in,k).
function kdrvSmall(p) {
  const cf = p.mode === 'cf', ni2 = p.ni * p.ni, fb = 1 + p.kfb * p.muo;
  const vth = (cf ? p.mud / (p.mud + 1) : p.mud) / p.ni, Rth = ((cf ? p.rpd / (p.mud + 1) : p.rpd) + p.Rip) / ni2 + p.Ris;
  const A = (p.muo + 1) * p.RL * vth / (p.RL * fb + p.rpo + (p.muo + 1) * Rth), Zo = (p.rpo + (p.muo + 1) * Rth) / fb, Zk = (p.rpo + p.RL * fb) / (p.muo + 1);
  return { vth, Rth, A, Zo, Zk, Ld: p.Rip + ni2 * (p.Ris + Zk), Rdrv: cf ? p.rpd / (p.mud + 1) : p.rpd };
}
// the output tube as a triode: a triode-connected pentode has its screen on the plate
const kdOutTri = M => isTri(M);
const ipO = (M, vgk, vpk) => { if (isTri(M)) return currents(M, vgk, 0, vpk)[0]; const c = currents(M, vgk, vpk, vpk); return c[0] + c[1]; };
// the grid-to-cathode voltage at which a tube passes I at plate-to-cathode V (current rises with v_gk)
function vgkFor(f, I, V) { let lo = -Math.max(50, V), hi = 0; if (f(hi, V) < I) return { v: 0, ok: false }; for (let k = 0; k < 70; k++) { const m = 0.5 * (lo + hi); if (f(m, V) < I) lo = m; else hi = m; } return { v: 0.5 * (lo + hi), ok: true }; }
function slopesO(f, vgk, vpk) { const d = 0.02, dv = 0.2, gm = (f(vgk + d, vpk) - f(vgk - d, vpk)) / (2 * d), gp = Math.max(1e-12, (f(vgk, vpk + dv) - f(vgk, vpk - dv)) / (2 * dv)); return { gm, rp: 1 / gp, mu: gm / gp }; }
// ---------- pentode or beam tetrode output (task 007) ----------
// D.out.g2feed 'pent' (fixed screen supply D.out.Vs) | 'ul' (tap at fraction x of the primary from B+) | 'wind' (separate winding of
// ratio x in series with the supply D.out.Vs); absent, 'tri' or a triode model: the triode path. D.out.g2ref 'gnd' | 'cath': where
// the screen supply is decoupled. A tap is a wire to the primary, so it has no choice: the screen is referred to ground.
function kdScreen(D) {
  const O = D.out; if (!O || isTri(O.model) || !O.g2feed || O.g2feed === 'tri') return null;
  const x = O.g2feed === 'pent' ? 0 : Math.min(1, Math.max(0, +O.x || 0));
  return { feed: O.g2feed, x, Vs: O.g2feed === 'ul' ? O.Vb : +O.Vs, cath: O.g2feed !== 'ul' && O.g2ref === 'cath' };
}
// the six slopes of a pentode at (v_g1k, v_g2k, v_pk): plate row g_mp, g_ps, g_pp; screen row g_ms, g_ss, g_sp (as linPorts)
function pentPorts(M, g1, g2, vp) {
  const d = 0.02, dv = 0.2, D = (a, b, c, k) => (currents(M, g1 + a, g2 + b, vp + c)[k] - currents(M, g1 - a, g2 - b, vp - c)[k]) / (2 * (a + b + c));
  return { gmp: D(d, 0, 0, 0), gps: D(0, dv, 0, 0), gpp: Math.max(1e-12, D(0, 0, dv, 0)), gms: D(d, 0, 0, 1), gss: D(0, dv, 0, 1), gsp: D(0, 0, dv, 1) };
}
// small signal with the linear pentode two-port: nodal solve for the plate v_p and the cathode v_k.
//   v_gk = k_fb v_p − v_k, v_pk = v_p − v_k, v_g2k = x v_p − v_k (decoupled to ground) or x v_p (to the cathode)
//   load: i_p + x i_g2 = −v_p/R'_L + i_inj;  drive winding: v_k = u + R_th i_w, i_w = i_p + i_g2 (ground) or i_p (cathode)
function kdrvSmallPent(p, P, sc) {
  const cf = p.mode === 'cf', ni2 = p.ni * p.ni, x = sc.x, kg = sc.cath ? 0 : 1;
  const vth = (cf ? p.mud / (p.mud + 1) : p.mud) / p.ni, Rth = ((cf ? p.rpd / (p.mud + 1) : p.rpd) + p.Rip) / ni2 + p.Ris;
  const ap = P.gmp * p.kfb + P.gps * x + P.gpp, bp = -(P.gmp + kg * P.gps + P.gpp), as = P.gms * p.kfb + P.gss * x + P.gsp, bs = -(P.gms + kg * P.gss + P.gsp);
  const ae = ap + x * as, be = bp + x * bs, aw = ap + kg * as, bw = bp + kg * bs;
  const solve = (G, inj, u) => { const m11 = ae + G, m12 = be, m21 = -Rth * aw, m22 = 1 - Rth * bw, det = m11 * m22 - m12 * m21; return { vp: (inj * m22 - m12 * u) / det, vk: (m11 * u - m21 * inj) / det }; };
  const A = Math.abs(solve(1 / p.RL, 0, vth).vp), Zo = solve(0, 1, 0).vp, vp1 = -be / (ae + 1 / p.RL), Zk = -1 / (aw * vp1 + bw);
  return { vth, Rth, A, Zo, Zk, Ld: p.Rip + ni2 * (p.Ris + Zk), Rdrv: cf ? p.rpd / (p.mud + 1) : p.rpd };
}
// D: { mode, model, Vb, Iq, ni, Rip, Ris, kfb, out: { model, Vb, Iq, RL } }; DC drops: R_ip carries the driver current, R_is the output
// cathode current (R.o.Ik: the plate current I_o of a triode, I_o plus the screen current R.o.I2 of a pentode)
function kdrvQ(D) {
  const Md = D.model, fd = (g, v) => ipO(Md, g, v), O = D.out, fo = (g, v) => ipO(O.model, g, v), I = D.Iq, Io = O.Iq;
  let d;
  if (D.mode === 'cf') {
    // cathode follower: plate on B+, cathode at I R_ip above ground through the primary; the grid returns to V_G = V_k + V_gk
    const Vk = I * D.Rip, b = vgkFor(fd, I, D.Vb - Vk);
    d = { I, Vp: D.Vb, Vk, Vgk: b.v, VG: Vk + b.v, Rk: 0, ok: b.ok };
  } else {
    // common cathode: plate at B+ − I R_ip; R_k = V_k / I, fully bypassed; the grid returns to ground
    let lo = 0, hi = D.Vb; const g = Vk => fd(-Vk, D.Vb - I * D.Rip - Vk) - I;
    if (g(0) < 0) d = { I, Vp: D.Vb - I * D.Rip, Vk: 0, Vgk: 0, VG: 0, Rk: 0, ok: false };
    else { for (let k = 0; k < 70; k++) { const m = 0.5 * (lo + hi); if (g(m) > 0) lo = m; else hi = m; } const Vk = 0.5 * (lo + hi); d = { I, Vp: D.Vb - I * D.Rip, Vk, Vgk: -Vk, VG: 0, Rk: Vk / I, ok: true }; }
  }
  // output: plate on its supply (the output transformer's copper as in the tube stage), cathode at I_o R_is through the drive winding
  const sc = kdScreen(D), sd = slopesO(fd, d.Vgk, d.Vp - d.Vk), par = { mode: D.mode, mud: sd.mu, rpd: sd.rp, RL: O.RL, ni: D.ni, Rip: D.Rip, Ris: D.Ris, kfb: D.kfb };
  let o, so, ss;
  if (!sc) {
    const Vko = Io * D.Ris, bo = vgkFor(fo, Io, O.Vb - Vko);
    o = { I: Io, Ik: Io, I2: 0, Vp: O.Vb, Vk: Vko, Vgk: bo.v, VG: Vko + bo.v, ok: bo.ok };
    so = slopesO(fo, o.Vgk, o.Vp - o.Vk);
    ss = kdrvSmall({ ...par, muo: so.mu, rpo: so.rp });
  } else {
    // the screen current flows through R_is too, so the cathode voltage and the screen current are found together
    let Vko = Io * D.Ris, bo, I2 = 0;
    for (let k = 0; k < 40; k++) {
      bo = vgkFor(g => currents(O.model, g, sc.Vs - Vko, O.Vb - Vko)[0], Io, O.Vb - Vko);
      I2 = currents(O.model, bo.v, sc.Vs - Vko, O.Vb - Vko)[1];
      const Vn = D.Ris * (Io + I2); if (Math.abs(Vn - Vko) < 1e-10) { Vko = Vn; break; } Vko = Vn;
    }
    o = { I: Io, Ik: Io + I2, I2, Vp: O.Vb, Vk: Vko, Vgk: bo.v, VG: Vko + bo.v, Vg2: sc.Vs, Vg2k: sc.Vs - Vko, ok: bo.ok && sc.Vs > Vko };
    const P = pentPorts(O.model, o.Vgk, o.Vg2k, o.Vp - o.Vk);
    so = { gm: P.gmp, rp: 1 / P.gpp, mu: P.gmp / P.gpp, ports: P };
    ss = kdrvSmallPent(par, P, sc);
  }
  return { d, o, sd, so, ss, Pd: I * (d.Vp - d.Vk), Po: Io * (o.Vp - o.Vk), ...(sc ? { Pg2: o.I2 * o.Vg2k } : {}), ok: d.ok && o.ok };
}
// ngspice netlist of the same circuit with the same tube laws: operating points, gain (driver grid to output plate) and the
// output impedance at the plate (a second copy without the load, driven by 1 A). Large inductances make the interstage and the
// output feed ideal at 1 kHz; inductors are shorts at DC, so the DC drops are R_ip and R_is alone.
// D.s: drive-winding sense, +1 when both DC currents enter the dots (they add), −1 when they cancel. A pentode driver is
// triode-connected (screen on the plate); an Ayumi output without K_g gets the assumed K_g = C/2 (no effect at idle)
function kdrvNetlist(D, R) {
  const g = v => (+v).toPrecision(9), sd = spiceSubckt(D.model, 'KD_DRV'), so = spiceSubckt(kdGridModel(D.out.model), 'KD_OUT'), L = 1e4, cf = D.mode === 'cf', triO = isTri(D.out.model), triD = isTri(D.model), al = kdAlpha(D);
  if (!sd || !so) return null;
  const sc = kdScreen(D);
  // output side. Triode or strapped: one primary inductor. Pentode: 0 V probes in the plate (VIA) and screen (VIS) leads; a UL tap
  // splits the primary into two fully coupled parts; a screen winding is a third coupled inductor; decoupling to the cathode is a
  // choke from the screen supply and a large capacitor to the cathode, so the screen's signal current stays out of the drive winding
  const os = [];
  if (!sc) os.push(`LO bop op ${g(L)}`, 'CO op pa 10', `BG og 0 V=${g(R.o.VG)}+${g(D.kfb)}*V(pa)`, triO ? 'XO op og kk KD_OUT' : 'XO op op og kk KD_OUT');
  else {
    const x = sc.x, tap = sc.feed === 'ul' && x > 0.005 && x < 0.995;
    if (tap) os.push(`LO bop tp ${g(L * x * x)}`, `LO2 tp op ${g(L * (1 - x) * (1 - x))}`, 'KO LO LO2 1');
    else os.push(`LO bop op ${g(L)}`);
    os.push('CO op pa 10', `BG og 0 V=${g(R.o.VG)}+${g(D.kfb)}*V(pa)`);
    if (sc.feed === 'ul') os.push(`VIS ${tap ? 'tp' : x >= 0.995 ? 'op' : 'bop'} g2 0`);
    else {
      const wound = sc.feed === 'wind' && x > 0.0005, vs0 = sc.cath ? 'vs0' : 'ss';
      os.push(`VSS ss 0 ${g(sc.Vs)}`, ...(sc.cath ? [`LCH ss vs0 ${g(L)}`, 'CSK vs0 kk 10'] : []),
        ...(wound ? [`LW ${vs0} w1 ${g(L * x * x)}`, 'KW LO LW 1', 'VIS w1 g2 0'] : [`VIS ${vs0} g2 0`]));
    }
    os.push('VIA op oa 0', 'XO oa g2 og kk KD_OUT');
  }
  const st = ['.SUBCKT KD_STAGE in pa',
    `VBD bd 0 ${g(D.Vb)}`, `VPD bd bdp 0`, `VGD g in ${g(R.d.VG)}`,
    `XD ${cf ? 'bdp' : 'dp'}${triD ? '' : cf ? ' bdp' : ' dp'} g dk KD_DRV`,
    ...(cf ? [`RIP dk ip1 ${g(Math.max(D.Rip, 1e-6))}`, `LP ip1 0 ${g(L)}`] : [`RIP bdp ip1 ${g(Math.max(D.Rip, 1e-6))}`, `LP ip1 dp ${g(L)}`,
      ...(al < 1 ? [`VZ dk nz ${g((1 - al) * R.d.Vk)}`, `RK nz 0 ${g(Math.max(al * R.d.Rk, 1e-6))}`] : [`RK dk 0 ${g(R.d.Rk)}`]), `CK dk 0 10`]),
    `${D.s === -1 ? 'LS is1 kk' : 'LS kk is1'} ${g(L / (D.ni * D.ni))}`, `RIS is1 0 ${g(Math.max(D.Ris, 1e-6))}`, 'KI LP LS 1',
    `VBO bo 0 ${g(D.out.Vb)}`, `VPO bo bop 0`, ...os, '.ENDS'];
  return ['* Glass & Iron: single-ended cathode drive, ' + (cf ? 'cathode-follower' : 'common-cathode') + ' driver (ngspice)',
    `* n_i ${g(D.ni)}, R_ip ${g(D.Rip)} ohm, R_is ${g(D.Ris)} ohm, k_fb ${g(D.kfb)}, R'_L ${g(D.out.RL)} ohm, drive winding ${D.s === -1 ? 'cancels' : 'adds'} DC`,
    ...(sc ? [`* screen: ${sc.feed === 'ul' ? 'ultralinear tap x = ' + g(sc.x) : (sc.feed === 'wind' ? 'separate winding x = ' + g(sc.x) + ', supply ' : 'fixed supply ') + g(sc.Vs) + ' V, decoupled to ' + (sc.cath ? 'the cathode' : 'ground')}`] : []),
    sd, so, ...st,
    'X1 in1 pa1 KD_STAGE', `RL1 pa1 0 ${g(D.out.RL)}`, 'VS1 in1 0 DC 0 AC 1',
    'X2 in2 pa2 KD_STAGE', 'RL2 pa2 0 1e12', 'VS2 in2 0 DC 0 AC 0', 'IZ 0 pa2 DC 0 AC 1',
    '.options gmin=1e-15', '.control', 'set numdgt=10', 'op',
    'print i(v.x1.vpd) v(x1.dk) i(v.x1.vpo) v(x1.kk) v(x1.op)', cf ? 'print v(x1.bdp)' : 'print v(x1.dp)', ...(sc ? ['print i(v.x1.via) i(v.x1.vis) v(x1.g2)'] : []),
    'ac lin 1 1000 1000', 'print vm(pa1) vm(pa2)', '.endc', '.end', ''].join('\n');
}
// ---------- cathode drive, large signal (task 004): quasi-static, resistive load, no inductances or capacitances ----------
// The output grid current is modelled for Ayumi models only (their own K_g, or K_g = C/2 assumed); other models stop at its onset.
const kdGridModel = M => M && M.type === 'ayumi' && !(M.Kg > 0) ? { ...M, Kg: M.C / 2 } : M;
const kdA2able = M => !!M && M.type === 'ayumi';
// root of a decreasing f, starting at x0 with step h, inside [lo, hi]: bracket, then Illinois false position
function rootDec(f, x0, h, lo, hi, tol) {
  x0 = Math.min(hi, Math.max(lo, x0)); let f0 = f(x0); if (f0 === 0) return x0;
  let a, fa, b, fb;
  if (f0 > 0) { a = x0; fa = f0; for (;;) { b = Math.min(hi, a + h); fb = f(b); if (fb <= 0) break; if (b >= hi) return hi; a = b; fa = fb; h *= 3; } }
  else { b = x0; fb = f0; for (;;) { a = Math.max(lo, b - h); fa = f(a); if (fa >= 0) break; if (a <= lo) return lo; b = a; fb = fa; h *= 3; } }
  if (fa === 0) return a; if (fb === 0) return b;
  let side = 0, c = a;
  for (let k = 0; k < 100; k++) {
    c = (fa * b - fb * a) / (fa - fb); if (!(c > a && c < b)) c = 0.5 * (a + b);
    const fc = f(c);
    if (fc === 0 || b - a < tol) return c;
    if (fc > 0) { a = c; fa = fc; if (side === 1) fb /= 2; side = 1; } else { b = c; fb = fc; if (side === -1) fa /= 2; side = -1; }
    if (b - a < tol) break;
  }
  return 0.5 * (a + b);
}
// driver bias split α (common cathode only): 1 = bypassed R_k, 0 = fixed cathode voltage, between = a zener of (1 − α) V_k0
// in series with α R_k, both bypassed
const kdAlpha = D => D.mode === 'cf' || D.alpha == null || !isFinite(+D.alpha) ? 1 : Math.min(1, Math.max(0, +D.alpha));
// D as for kdrvQ plus s (−1 cancels, +1 adds), R = kdrvQ(D), vi = peak drive at the driver grid.
// Constants: ampere-turns C (i_k + s n_i i_d = C), mean output plate current, and the bypassed driver cathode voltage (CC).
// Pentode (task 007): the load sees i_e = i_p + x i_g2 (its mean takes the place of the mean plate current), the screen follows the
// plate by x, and i_k, the drive winding's current, is i_p + i_g2 (+ grid) or, with the screen decoupled to the cathode,
// i_p + the mean screen current; then two more constants: that mean and the mean cathode voltage that the capacitor holds
function kdrvLarge(D, R, vi, o = {}) {
  const N = o.N || 128, s = D.s === -1 ? -1 : 1, ni = D.ni, cf = D.mode === 'cf', Md = D.model, O = D.out, Mo = kdGridModel(O.model), triO = isTri(Mo);
  const Ebd = D.Vb, Ebo = O.Vb, RL = O.RL, Rip = D.Rip, Ris = D.Ris, kfb = D.kfb || 0, VGo = R.o.VG, VGd = R.d.VG, Rk = R.d.Rk;
  const al = kdAlpha(D);   // bias split (task 005): V_dk = V_k0 + α R_k (mean i_d − I_dq); 1 = the bypassed R_k
  const sc = kdScreen(D), cath = !!sc && sc.cath, Ie0 = sc ? R.o.I + sc.x * R.o.I2 : R.o.I;
  // pentode electrode voltages at load current i_e: [v_g1k, v_g2k, v_pk]
  const pt = (i, Iem, vk, Vkm) => { const dv = RL * (i - Iem); return [VGo - kfb * dv - vk, sc.Vs - sc.x * dv - (cath ? Vkm : vk), Ebo - dv - vk]; };
  const fd = (g, v) => ipO(Md, g, v);
  const fo = (g, v) => { const c = triO ? currents(Mo, g, 0, v) : currents(Mo, g, v, v); return triO ? [c[0], c[2] || 0] : [c[0] + c[1], c[2] || 0]; };
  const Emax = 4 * (Ebd + ni * Ebo + 100), th = Array.from({ length: N }, (_, k) => 2 * Math.PI * k / N), vin = th.map(t => vi * Math.sin(t));
  const g0 = o.guess, gep = g0 ? g0.ep.slice() : new Array(N).fill(0), gid = g0 ? g0.id.slice() : new Array(N).fill(R.d.I), gip = g0 ? g0.ip.slice() : new Array(N).fill(Ie0);
  const drvAt = (v, ep, Vdk, i0) => cf ? rootDec(i => fd(VGd + v - ep - Rip * i, Ebd - ep - Rip * i) - i, i0, Math.max(1e-4, 0.05 * i0), 0, 50, 1e-10)
    : rootDec(i => fd(v - Vdk, Ebd - Rip * i - ep - Vdk) - i, i0, Math.max(1e-4, 0.05 * i0), 0, 50, 1e-10);
  const outAt = (vk, Ipm, i0) => rootDec(i => fo(VGo - kfb * RL * (i - Ipm) - vk, Ebo - RL * (i - Ipm) - vk)[0] - i, i0, Math.max(1e-4, 0.05 * i0), 0, 50, 1e-10);
  const outAtP = (vk, Iem, i0, Vkm) => rootDec(i => { const v = pt(i, Iem, vk, Vkm), c = currents(Mo, v[0], v[1], v[2]); return c[0] + sc.x * c[1] - i; }, i0, Math.max(1e-4, 0.05 * i0), 0, 50, 1e-10);
  // one pass over the cycle at fixed constants
  const pass = (x, keep) => {
    const [C, Ipm, Vdk, I2m, Vkm] = x, ep = new Array(N), id = new Array(N), ip = new Array(N), ig = new Array(N), i2 = new Array(N), ie = sc ? new Array(N) : ip, vks = new Array(N);
    for (let k = 0; k < N; k++) {
      const v = vin[k]; let di = gid[k], oi = gip[k], lastG = 0, lastP = 0, last2 = 0, lastK = 0;
      const F = !sc ? e => { di = drvAt(v, e, Vdk, di); const ikr = C - s * ni * di, vk = s * e / ni + Ris * ikr; oi = outAt(vk, Ipm, oi);
        lastG = fo(VGo - kfb * RL * (oi - Ipm) - vk, Ebo - RL * (oi - Ipm) - vk)[1]; return s * (oi + lastG - ikr); }
        : e => { di = drvAt(v, e, Vdk, di); const ikr = C - s * ni * di, vk = s * e / ni + Ris * ikr; oi = outAtP(vk, Ipm, oi, Vkm);
          const w = pt(oi, Ipm, vk, Vkm), c = currents(Mo, w[0], w[1], w[2]); lastP = c[0]; last2 = c[1]; lastG = c[2] || 0; lastK = vk; return s * (lastP + lastG + (cath ? I2m : last2) - ikr); };
      const e = rootDec(F, gep[k], Math.max(0.5, 0.02 * Math.abs(gep[k])), -Emax, Emax, 1e-7); F(e);
      ep[k] = e; id[k] = di; ig[k] = lastG;
      if (sc) { ie[k] = oi; ip[k] = lastP; i2[k] = last2; vks[k] = lastK; } else ip[k] = oi;
    }
    if (keep) for (let k = 0; k < N; k++) { gep[k] = ep[k]; gid[k] = id[k]; gip[k] = ie[k]; }
    const m = a => a.reduce((p, q) => p + q, 0) / N;
    return { ep, id, ip, ig, i2, ie, r: [m(ep), m(ie) - Ipm, cf ? 0 : al === 1 ? Rk * m(id) - Vdk : R.d.Vk + al * Rk * (m(id) - R.d.I) - Vdk, ...(cath ? [m(i2) - I2m, m(vks) - Vkm] : [])] };
  };
  const keepG = Q => { for (let k = 0; k < N; k++) { gep[k] = Q.ep[k]; gid[k] = Q.id[k]; gip[k] = Q.ie[k]; } };
  let x = o.x0 ? o.x0.slice() : [R.o.Ik + s * ni * R.d.I, Ie0, cf ? 0 : R.d.Vk, ...(cath ? [R.o.I2, R.o.Vk] : [])], P = pass(x, true), it = 0;
  const U = [0, 1, ...(cf ? [] : [2]), ...(cath ? [3, 4] : [])], nU = U.length, dx = [1e-6, 1e-6, 1e-4, 1e-6, 1e-4];   // U: the unknowns in use
  const norm = r => Math.abs(r[0]) * 1e-3 + Math.abs(r[1]) + Math.abs(r[2]) * 1e-6 + (cath ? Math.abs(r[3]) + Math.abs(r[4]) * 1e-3 : 0);
  const solve = (J, r) => {   // J[i][j] = d r_i / d x_j
    const A = J.map(row => row.slice()), b = r.map(v => -v), d = new Array(nU);
    for (let c = 0; c < nU; c++) { let pv = c; for (let q = c + 1; q < nU; q++) if (Math.abs(A[q][c]) > Math.abs(A[pv][c])) pv = q; [A[c], A[pv]] = [A[pv], A[c]]; [b[c], b[pv]] = [b[pv], b[c]];
      for (let q = c + 1; q < nU; q++) { const f = A[q][c] / A[c][c]; for (let w = c; w < nU; w++) A[q][w] -= f * A[c][w]; b[q] -= f * b[c]; } }
    for (let q = nU - 1; q >= 0; q--) { let t = b[q]; for (let w = q + 1; w < nU; w++) t -= A[q][w] * d[w]; d[q] = t / A[q][q]; }
    return d;
  };
  const jac = () => { const J = Array.from({ length: nU }, () => new Array(nU)); for (let j = 0; j < nU; j++) { const q = U[j], xp = x.slice(); xp[q] += dx[q]; const Pj = pass(xp, false); for (let i = 0; i < nU; i++) J[i][j] = (Pj.r[U[i]] - P.r[U[i]]) / dx[q]; } return J; };
  let J = null, fresh = false;
  for (; it < 40 && norm(P.r) > 1e-10; it++) {
    if (!J) { J = jac(); fresh = true; }
    const d = solve(J, U.map(i => P.r[i])); if (!d.every(isFinite)) { if (fresh) break; J = null; continue; }
    let lam = 1, Pn, xn;
    for (let t = 0; t < 6; t++) { xn = x.slice(); U.forEach((q, j) => xn[q] = x[q] + lam * d[j]); Pn = pass(xn, false); if (norm(Pn.r) < norm(P.r)) break; lam /= 2; }
    if (!(norm(Pn.r) < norm(P.r))) { if (fresh) break; J = null; continue; }
    // Broyden update of the Jacobian with the accepted step
    const sx = U.map(q => xn[q] - x[q]), dy = U.map(i => Pn.r[i] - P.r[i]), ss = sx.reduce((p, q) => p + q * q, 0);
    if (ss > 0) for (let i = 0; i < nU; i++) { const Js = J[i].reduce((p, q, j) => p + q * sx[j], 0), u = (dy[i] - Js) / ss; for (let j = 0; j < nU; j++) J[i][j] += u * sx[j]; }
    if (norm(Pn.r) > 0.3 * norm(P.r)) J = null;   // slow progress: a fresh Jacobian next time
    x = xn; P = Pn; keepG(P); fresh = false;
  }
  const ok = norm(P.r) < 1e-7, Ipm = x[1], Vdk = cf ? 0 : x[2];
  const mean = a => a.reduce((p, q) => p + q, 0) / N, mn = a => Math.min(...a), mx = a => Math.max(...a);
  // i_k: the drive winding's current; i_kc: the output tube's own cathode current
  const ik = !sc ? P.ip.map((v, k) => v + P.ig[k]) : P.ip.map((v, k) => v + P.ig[k] + (cath ? x[3] : P.i2[k])), vk = P.ep.map((e, k) => s * e / ni + Ris * ik[k]);
  const ikc = !sc ? ik : P.ip.map((v, k) => v + P.ig[k] + P.i2[k]);
  const vop = P.ie.map(i => Ebo - RL * (i - Ipm)), vog = vop.map(v => VGo + kfb * (v - Ebo)), vgko = vog.map((g, k) => g - vk[k]), vpko = vop.map((v, k) => v - vk[k]);
  const dk = cf ? P.ep.map((e, k) => e + Rip * P.id[k]) : new Array(N).fill(Vdk), dp = cf ? new Array(N).fill(Ebd) : P.ep.map((e, k) => Ebd - Rip * P.id[k] - e);
  const vgkd = vin.map((v, k) => (cf ? VGd + v : v) - dk[k]), vpkd = dp.map((v, k) => v - dk[k]);
  const ipm = mean(P.ip), iem = mean(P.ie), iac = P.ie.map(i => i - iem), vac = vop.map(v => v - mean(vop)), Po = mean(vac.map(v => v * v)) / RL;
  const H = harmonics(vop, 7), thd = 100 * Math.sqrt(H.slice(1).reduce((p, h) => p + h * h, 0)) / Math.max(H[0], 1e-30);
  const ac = a => { const m0 = mean(a); return a.map(v => v - m0); }, vkac = ac(vk), vpkac = ac(vpko);
  const shD = -mean(vkac.map((v, k) => v * iac[k])) / Math.max(Po, 1e-30), shO = -mean(vpkac.map((v, k) => v * iac[k])) / Math.max(Po, 1e-30);
  const idm = mean(P.id), ikm = mean(ik);
  // screen: its voltage to ground and to the cathode, current and dissipation
  let scr = {};
  if (sc) {
    const vg2 = vop.map(v => sc.Vs + sc.x * (v - Ebo)), vg2k = vg2.map((v, k) => v - (cath ? x[4] : vk[k]));
    scr = { scr: true, ie: P.ie, ig2: P.i2, vg2, vg2k, ig2_: { min: mn(P.i2), mean: mean(P.i2), max: mx(P.i2) }, vg2_: { min: mn(vg2), max: mx(vg2) }, vg2k_: { min: mn(vg2k), max: mx(vg2k) }, Pg2: mean(P.i2.map((i, k) => i * vg2k[k])) };
  }
  return { ok, it, x, vi, s, N, th, vin, ep: P.ep, id: P.id, ip: P.ip, ig: P.ig, ik, vk, vop, vog, vgko, vpko, dk, dp, vgkd, vpkd,
    Po, fund: H[0], H, thd, h2: 100 * H[1] / H[0], h3: 100 * H[2] / H[0], shD, shO,
    id_: { min: mn(P.id), mean: idm, max: mx(P.id) }, ip_: { min: mn(P.ip), mean: ipm, max: mx(P.ip) }, ik_: { min: mn(ik), mean: ikm, max: mx(ik) },
    vgkoMax: mx(vgko), vgkdMax: mx(vgkd), a2: mx(vgko) > 0, igMax: mx(P.ig), Pgrid: mean(P.ig.map((g, k) => g * vgko[k])),
    Pdd: mean(P.id.map((i, k) => i * vpkd[k])), Pdo: mean(P.ip.map((i, k) => i * vpko[k])), vpkd_: { min: mn(vpkd), max: mx(vpkd) }, vpko_: { min: mn(vpko), max: mx(vpko) },
    dcAT: ni * idm + s * ikm, ikc, ikc_: { min: mn(ikc), mean: mean(ikc), max: mx(ikc) }, ...scr, guess: { ep: P.ep, id: P.id, ip: P.ie } };
}
// largest drive before the first limit: driver grid at 0 V, driver current down to 5 % of I_dq, output grid onset (unless A2 is allowed)
function kdrvMax(D, R, o = {}) {
  const a2 = !!o.a2 && kdA2able(D.out.model), N = o.N || 96, Iq = R.d.I;
  let last = null;
  const at = v => { const L = kdrvLarge(D, R, v, { N, x0: last && last.x, guess: last && last.guess }); last = L; return L; };
  const hit = L => { const w = []; if (L.vgkdMax >= 0) w.push('grid'); if (L.id_.min <= 0.05 * Iq) w.push('cutoff'); if (!a2 && L.vgkoMax >= 0) w.push('a1'); return w; };
  let lo = 0, hi = Math.max(0.5, 0.5 * Math.abs(R.d.Vgk)), Lhi = null, Llo = null;
  for (let k = 0; k < 14; k++) { const L = at(hi); if (hit(L).length) { Lhi = L; break; } lo = hi; Llo = L; hi *= 2; }
  if (!Lhi) return { vmax: lo, why: [], L: Llo };
  for (let k = 0; k < 22 && hi - lo > 1e-3 * hi; k++) { const m = 0.5 * (lo + hi), L = at(m); if (hit(L).length) { hi = m; Lhi = L; } else { lo = m; Llo = L; } }
  // the binding limit: the one met at the bracket's upper end
  return { vmax: lo, why: hit(Lhi), L: Llo || at(lo) };
}
// output onset of grid current alone (A2 allowed): the drive where the output grid reaches 0 V
function kdrvA1(D, R, vtop, o = {}) {
  let lo = 0, hi = vtop, Llo = null; const N = o.N || 96;
  const Ltop = kdrvLarge(D, R, hi, { N }); if (Ltop.vgkoMax < 0) return null;
  for (let k = 0; k < 22 && hi - lo > 1e-3 * hi; k++) { const m = 0.5 * (lo + hi), L = kdrvLarge(D, R, m, { N, x0: Llo && Llo.x }); if (L.vgkoMax >= 0) hi = m; else { lo = m; Llo = L; } }
  return { v: lo, L: Llo };
}
// compare: the same output tube, load and bias, driven at its grid (cathode held at its idle voltage) up to its own A1 onset
function kdGridCompare(D, R, N = 96) {
  const O = D.out, M = O.model, tri = isTri(M), RL = O.RL, Vk = R.o.Vk, VG = R.o.VG, vg = Math.max(0, Vk - VG), sc = kdScreen(D);
  // load current at (grid to cathode g, plate to cathode v); a pentode's screen follows the plate by x, its cathode is held
  const f = sc ? (g, v) => (c => c[0] + sc.x * c[1])(currents(M, g, sc.Vs + sc.x * (v + Vk - O.Vb) - Vk, v)) : (g, v) => tri ? currents(M, g, 0, v)[0] : (c => c[0] + c[1])(currents(M, g, v, v));
  let Ipm = sc ? R.o.I + sc.x * R.o.I2 : R.o.I, ip = [];
  for (let it = 0; it < 40; it++) {
    ip = Array.from({ length: N }, (_, k) => rootDec(i => f(VG + vg * Math.sin(2 * Math.PI * k / N) - Vk, O.Vb - RL * (i - Ipm) - Vk) - i, Ipm, 1e-3, 0, 50, 1e-11));
    const m = ip.reduce((p, q) => p + q, 0) / N; if (Math.abs(m - Ipm) < 1e-9) { Ipm = m; break; } Ipm = m;
  }
  const v = ip.map(i => -RL * (i - Ipm)), Po = v.reduce((p, q) => p + q * q, 0) / N / RL;
  return { vg, Po, ipMax: Math.max(...ip), swing: Math.max(...v) - Math.min(...v) };
}
// a plate curve of the output tube against plate-to-cathode voltage: triode or strapped as ipO; a pentode with its screen at the
// idle screen-to-cathode voltage, following the plate by x for a tap or winding
function kdCurve(D, R, vgk, vpk) {
  const sc = kdScreen(D); if (!sc) return ipO(D.out.model, vgk, vpk);
  return currents(D.out.model, vgk, R.o.Vg2k + sc.x * (vpk - (R.o.Vp - R.o.Vk)), vpk)[0];
}
// ---------- interstage DC balance (task 005) ----------
// Δ(v) = n_i mean(i_d) + s mean(i_k), in mA per secondary turn (n_i ī_d − ī_k when the DC cancels), at v = f v_max;
// v_max from kdrvMax (A2 off) unless o.vmax is given
const KD_LIN = Array.from({ length: 13 }, (_, k) => k / 12), KD_LOG = Array.from({ length: 13 }, (_, k) => Math.pow(10, -2 + k / 6));
function kdrvDC(D, R, o = {}) {
  const N = o.N || 64, f = o.f || KD_LIN; let vmax = o.vmax, why = o.why || [];
  if (vmax == null) { const m = kdrvMax(D, R, { N }); vmax = m.vmax; why = m.why; }
  let last = null; const v = f.map(x => x * vmax), d = [], L = [];
  for (const vi of v) { const X = kdrvLarge(D, R, vi, { N, x0: last && last.x, guess: last && last.guess }); last = X; d.push(1e3 * X.dcAT); if (o.keep) L.push(X); }
  return { v, f, d, vmax, why, ...(o.keep ? { L } : {}) };
}
const kdMean = (a, w) => a.reduce((p, q, k) => p + q * w[k], 0) / w.reduce((p, q) => p + q, 0);
// the driver idle current that optimizes Δ: mode 'theta' (o.theta, or mode a number: Δ = 0 at θ v_max), 'minimax',
// 'clean' (equal time per dB, −40 dB to 0), 'uniform' (every amplitude alike) or 'pushed' (weights f²); v_max is that of the
// design being balanced (found again at the new I_dq, at most 3 rounds, unless o.vmax fixes it). The slope of Δ against I_dq
// is n_i: I ← I − g / n_i, at most 6 passes per round, until |g| < 0.01 mA
function kdrvBalance(D, R, mode, o = {}) {
  if (o.vmax == null) {
    let vmax = kdrvMax(D, R, { N: o.N || 64 }).vmax, B = null, Dx = D;
    for (let k = 0; k < 3; k++) {
      B = kdrvBalance(Dx, null, mode, { ...o, vmax }); Dx = { ...D, Iq: B.Idq };
      const v = kdrvMax(Dx, kdrvQ(Dx), { N: o.N || 64 }).vmax; if (Math.abs(v - vmax) < 0.02) break; vmax = v;
    }
    return B;
  }
  const th = typeof mode === 'number' ? mode : o.theta, md = typeof mode === 'number' ? 'theta' : mode, N = o.N || 64, vmax = o.vmax;
  const gOf = Dx => {
    const Rx = kdrvQ(Dx);
    if (md === 'theta') return kdrvDC(Dx, Rx, { N, vmax, f: [Math.min(1, Math.max(0, +th || 0))] }).d[0];
    if (md === 'clean') return kdMean(kdrvDC(Dx, Rx, { N, vmax, f: KD_LOG }).d, KD_LOG.map(() => 1));
    const d = kdrvDC(Dx, Rx, { N, vmax }).d;
    if (md === 'minimax') return (Math.max(...d) + Math.min(...d)) / 2;
    if (md === 'pushed') return kdMean(d, KD_LIN.map(x => x * x));
    return kdMean(d, KD_LIN.map(() => 1));
  };
  let I = D.Iq, g = 0, it = 0;
  for (; it < 6; it++) { g = gOf({ ...D, Iq: I }); if (!isFinite(g) || Math.abs(g) < 0.01) break; I = Math.max(1e-4, I - g / 1e3 / D.ni); }
  const Df = { ...D, Iq: I }, c = kdrvDC(Df, kdrvQ(Df), { N, vmax }), a = c.d.map(Math.abs);
  return { Idq: I, d: c.d, f: c.f, vmax, g, it, max: Math.max(...a), rms: Math.sqrt(c.d.reduce((p, q) => p + q * q, 0) / c.d.length) };
}
// I_dq = I_ok / n_i (Δ = 0 at idle), then α so that Δ(v_max) = 0 (16 bisection steps); v_max is found again at each α
function kdrvFlatten(D, R, o = {}) {
  const N = o.N || 64, Idq = R.o.Ik / D.ni, D1 = { ...D, Iq: Idq, alpha: 1 }, R1 = kdrvQ(D1);
  if (D.mode === 'cf' || D.s !== -1 || !R1.ok) return { ok: false, hint: D.mode === 'cf' ? 'the bias split needs a common-cathode driver' : 'the bias split needs the cancelling sense' };
  const at = al => { const Da = { ...D1, alpha: al }, m = kdrvMax(Da, R1, { N }); return { d: 1e3 * kdrvLarge(Da, R1, m.vmax, { N, x0: m.L && m.L.x, guess: m.L && m.L.guess }).dcAT, vmax: m.vmax }; };
  const d0 = at(0).d, d1 = at(1).d;
  if (d0 < 0) return { ok: false, dAt0: d0, dAt1: d1, Idq, hint: 'the output’s DC shift is stronger than this driver can match: try a driver with more curvature (6L6T), a higher n_i or a lower E_bd' };
  let lo = 0, hi = 1;   // Δ(v_max) rises as α falls
  if (d1 >= 0) lo = hi = 1;
  else for (let k = 0; k < 16; k++) { const m = 0.5 * (lo + hi); if (at(m).d >= 0) lo = m; else hi = m; }
  const alpha = 0.5 * (lo + hi), Da = { ...D1, alpha }, c = kdrvDC(Da, R1, { N });
  return { ok: true, alpha, Idq, dMax: Math.max(...c.d.map(Math.abs)), d: c.d, f: c.f, vmax: c.vmax, Vz: (1 - alpha) * R1.d.Vk, Rs: alpha * R1.d.Rk, Vk0: R1.d.Vk, Rk: R1.d.Rk, dAt0: d0, dAt1: d1 };
}
// transient netlist (as tasks/004-ref.py): L 100 H, C 100 µF, 700 ms, the last 10 ms measured, Fourier of the output plate
function kdrvTranNetlist(D, R, vi, f = 1000) {
  const net = kdrvNetlist(D, R); if (!net) return null;
  const g = v => (+v).toPrecision(9), RL = D.out.RL, ni = D.ni;
  let t = net.split('X1 in1 pa1 KD_STAGE')[0].replace(/^\* Glass & Iron: single-ended cathode drive, /m, '* Glass & Iron: single-ended cathode drive, transient at ' + g(vi) + ' V pk, ');
  t = t.replace(/^(LP \S+ \S+ ).*$/m, '$1100').replace(/^(LO \S+ \S+ ).*$/m, '$1100').replace(/^(LS \S+ \S+ ).*$/m, '$1' + g(100 / (ni * ni)))
    .replace(/^(CK \S+ \S+ ).*$/m, '$1100u').replace(/^(CO \S+ \S+ ).*$/m, '$1100u');
  const sc = kdScreen(D);
  if (sc) {
    // the primary parts and the screen winding keep their ratios (100 H for the whole primary); the screen choke is 1 H with
    // 100 µF to the cathode and a series RC across it to damp their resonance (no effect on the signal path)
    if (sc.feed === 'ul' && sc.x > 0.005 && sc.x < 0.995) t = t.replace(/^(LO \S+ \S+ ).*$/m, '$1' + g(100 * sc.x * sc.x)).replace(/^(LO2 \S+ \S+ ).*$/m, '$1' + g(100 * (1 - sc.x) * (1 - sc.x)));
    t = t.replace(/^(LW \S+ \S+ ).*$/m, '$1' + g(100 * sc.x * sc.x)).replace(/^LCH .*$/m, 'LCH ss vs0 1').replace(/^CSK .*$/m, 'CSK vs0 kk 100u\nRSD vs0 sd 100\nCSD sd kk 1000u');
  }
  return t + ['X1 in1 pa1 KD_STAGE', `RL1 pa1 0 ${g(RL)}`, `VS1 in1 0 SIN(0 ${g(vi)} ${g(f)})`, '.options reltol=1e-5', '.control', 'set numdgt=8', 'set nfreqs=8',
    `tran ${g(2e-3 / f)} 700m 690m ${g(2e-3 / f)}`, 'let vgk=v(x1.og)-v(x1.kk)', 'let id=i(v.x1.vpd)', `let io=i(v.x1.vpo)-v(pa1)/${g(RL)}`, ...(sc ? ['let ipl=i(v.x1.via)', 'let isc=i(v.x1.vis)'] : []), `let pl=v(pa1)*v(pa1)/${g(RL)}`,
    'meas tran po AVG pl', 'meas tran vgkmax MAX vgk', 'meas tran idmin MIN id', 'meas tran idavg AVG id', 'meas tran ioavg AVG io', 'meas tran iomin MIN io', 'meas tran iomax MAX io',
    ...(sc ? ['meas tran ipavg AVG ipl', 'meas tran ipmin MIN ipl', 'meas tran ipmax MAX ipl', 'meas tran isavg AVG isc', 'meas tran ismin MIN isc', 'meas tran ismax MAX isc'] : []),
    `fourier ${g(f)} v(pa1)`, '.endc', '.end', ''].join('\n');
}
// coupling capacitor C between a source resistance Zo and a load R: complex transfer relative to the capacitor shorted
const coupH = (C, Zo, R, f) => { const x = 2 * Math.PI * f * C * (Zo + R); return cdv(cplx(0, x), cplx(1, x)); };
// preamp response: its own cathode bypass and input pole, then the coupling capacitor into the driver; relative to 1 kHz
function preResp(D, r, fr) { const m = cab(coupH(D.Cc, r.ss.Zout[0], D.Rgn, 1000)), own = drvResp(D, r, fr); return fr.map((f, i) => cmu(own[i], cdv(coupH(D.Cc, r.ss.Zout[0], D.Rgn, f), cplx(m)))); }
// ---------- digitized curves: interpolation and fitting ----------
function mono(xs, ys) {
  // monotone cubic (Fritsch–Carlson); xs ascending
  const n = xs.length; if (!n) return () => NaN; if (n === 1) return () => ys[0];
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / ((xs[i + 1] - xs[i]) || 1e-12));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return x => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
function nelder(f, x0, step, iters) {
  const n = x0.length; let P = [x0.slice()];
  for (let i = 0; i < n; i++) { const p = x0.slice(); p[i] += step[i]; P.push(p); }
  let F = P.map(f);
  for (let it = 0; it < iters; it++) {
    const idx = F.map((v, i) => i).sort((a, b) => F[a] - F[b]); P = idx.map(i => P[i]); F = idx.map(i => F[i]);
    if (it > 60 && F[n] - F[0] <= 1e-13 * (Math.abs(F[0]) + 1e-15)) break;
    const c = new Array(n).fill(0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[j] += P[i][j] / n;
    const xr = c.map((v, j) => 2 * v - P[n][j]), fr = f(xr);
    if (fr < F[0]) { const xe = c.map((v, j) => 3 * v - 2 * P[n][j]), fe = f(xe); if (fe < fr) { P[n] = xe; F[n] = fe; } else { P[n] = xr; F[n] = fr; } }
    else if (fr < F[n - 1]) { P[n] = xr; F[n] = fr; }
    else {
      const xc = fr < F[n] ? c.map((v, j) => v + 0.5 * (xr[j] - v)) : c.map((v, j) => v + 0.5 * (P[n][j] - v)), fc = f(xc);
      if (fc < Math.min(fr, F[n])) { P[n] = xc; F[n] = fc; }
      else for (let i = 1; i <= n; i++) { P[i] = P[i].map((v, j) => P[0][j] + 0.5 * (v - P[0][j])); F[i] = f(P[i]); }
    }
  }
  let b = 0; for (let i = 1; i <= n; i++) if (F[i] < F[b]) b = i;
  return { x: P[b], f: F[b] };
}
const qval = (M, p) => { const [ip, ig2] = currents(M, p.vg1, p.vg2, p.vp); return p.q === 'ig2' ? ig2 : p.q === 'ipg2' ? ip + ig2 : ip; };
// pts: [{vg1, vg2, vp, q:'ip'|'ig2'|'ipg2', I (A), t (trace index)}]
function fitModel(type, pts, start) {
  if (pts.filter(p => p.q !== 'ig2').length < 6) return { err: 'Add at least 6 points on plate-current traces before fitting.' };
  const useG2 = type === 'pent' && pts.some(p => p.q !== 'ip');
  const keys = ['mu', 'ex', 'kg1', 'kp', 'kvb', ...(useG2 ? ['kg2'] : [])];
  const scale = {}; ['ip', 'ig2', 'ipg2'].forEach(q => { const v = pts.filter(p => p.q === q).map(p => p.I); scale[q] = v.length ? Math.max(...v) : 1; });
  const toM = z => { const M = { type, kg2: start.kg2 || 4000 }; keys.forEach((k, i) => M[k] = Math.exp(z[i])); return M; };
  const f = z => {
    const M = toM(z); let pen = 0;
    if (M.ex < 1) pen += (1 - M.ex) ** 2 * 100; if (M.ex > 2.2) pen += (M.ex - 2.2) ** 2 * 100;
    let s = 0; for (const p of pts) { const r = (qval(M, p) - p.I) / scale[p.q]; s += r * r; }
    return s / pts.length + pen;
  };
  const generic = type === 'tri' ? { mu: 5, ex: 1.4, kg1: 1500, kp: 60, kvb: 300, kg2: 4000 } : { mu: 10, ex: 1.35, kg1: 1000, kp: 50, kvb: 20, kg2: 4000 };
  let best = null;
  for (const st of [start, generic, { ...generic, mu: generic.mu * 2, kp: generic.kp * 2 }]) {
    let z = keys.map(k => Math.log(Math.max(1e-6, st[k] || generic[k])));
    let r = nelder(f, z, keys.map(() => 0.35), 3000);
    for (let k = 0; k < 3; k++) r = nelder(f, r.x, keys.map(() => 0.08), 2000);
    if (!best || r.f < best.f) best = r;
  }
  const M = toM(best.x);
  const res = pts.map(p => qval(M, p) - p.I);
  const per = {}; pts.forEach((p, i) => { (per[p.t] = per[p.t] || []).push(res[i]); });
  const rms = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
  return { M, rms: rms(res), max: Math.max(...res.map(Math.abs)), per: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, rms(v)])), cost: best.f, keys };
}

// ---- other model families, fitted to the same digitized points ----
function fitStats(M, pts) {
  const res = pts.map(p => qval(M, p) - p.I), per = {}; pts.forEach((p, i) => { (per[p.t] = per[p.t] || []).push(res[i]); });
  const rms = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / Math.max(1, a.length));
  return { rms: rms(res), max: Math.max(0, ...res.map(Math.abs)), per: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, rms(v)])) };
}
function fitPow(base, pts, start) {
  const tri = base === 'tri', ip = pts.filter(p => p.q !== 'ig2'); if (ip.length < 5) return { err: 'Add at least 5 points on plate-current traces.' };
  const sc = Math.max(...ip.map(p => p.I)) || 1, mu0 = start.mu || (tri ? 5 : 10);
  const toM = z => ({ type: 'pow', tri, K: Math.exp(z[0]), mu: Math.exp(z[1]), ex: z[2], V0: z[3], ...(tri ? {} : { Vk: Math.exp(z[4]), lam: Math.max(0, z[5]), kg2: start.kg2 || 4000 }) });
  const f = z => { const M = toM(z); let pen = (M.ex < 1 ? (1 - M.ex) ** 2 * 100 : 0) + (M.ex > 2.5 ? (M.ex - 2.5) ** 2 * 100 : 0); let s = 0; for (const p of ip) { const r = (qval(M, p) - p.I) / sc; s += r * r; } return s / ip.length + pen; };
  const smax = Math.max(...ip.map(p => p.vg1 + (tri ? p.vp : p.vg2) / mu0)), K0 = sc / Math.pow(Math.max(1, smax), 1.5);
  let best = null;
  for (const m of [1, 0.7, 1.4]) { const z0 = [Math.log(K0), Math.log(mu0 * m), 1.5, 0, ...(tri ? [] : [Math.log(20), 0])]; let r = nelder(f, z0, z0.map((v, i) => i === 2 ? 0.2 : i === 3 ? 2 : i === 5 ? 1e-4 : 0.3), 3000); r = nelder(f, r.x, r.x.map(() => 0.05), 2000); if (!best || r.f < best.f) best = r; }
  const M = toM(best.x); if (!tri) { const g2 = pts.filter(p => p.q === 'ig2'); if (!g2.length) M.kg2 = start.kg2 || 4000; }
  return { M, ...fitStats(M, pts), k: tri ? 4 : 6 };
}
// least-squares polynomial surface in (u, w): u = v_g1 + (v_g2 − V_g2,ref)/μ_s, w = √(v_p) for pentodes (the knee) or v_p for triodes,
// fitted to I^(2/3) so the 3/2-power law is a low-order polynomial; reweighted so the residuals are in current, not in I^(2/3)
function fitPoly(base, pts, start, deg = 3) {
  const tri = base === 'tri', ip = pts.filter(p => p.q === 'ip' || (tri && p.q !== 'ig2')); const terms = []; for (let i = 0; i <= deg; i++) for (let j = 0; i + j <= deg; j++) terms.push([i, j]);
  if (ip.length < terms.length + 2) return { err: `Add at least ${terms.length + 2} plate-current points for a degree-${deg} surface.` };
  const vg2s = ip.map(p => p.vg2), V2r = tri ? 0 : vg2s.sort((a, b) => vg2s.filter(v => v === a).length - vg2s.filter(v => v === b).length).pop(), mus = start.mus || start.mu || 10;
  const u = p => p.vg1 + (tri ? 0 : (p.vg2 - V2r) / mus), us0 = ip.map(u), u0 = (Math.max(...us0) + Math.min(...us0)) / 2, us = Math.max(1, (Math.max(...us0) - Math.min(...us0)) / 2), ws = Math.max(1, Math.max(...ip.map(p => p.vp)));
  const pw = 1.5, vx = tri ? 'lin' : 'sqrt', W = v => vx === 'sqrt' ? Math.sqrt(v / ws) : v / ws, n = terms.length, Imax = Math.max(...ip.map(p => p.I)), floor = Math.pow(0.0001 * Imax, 1 / pw);
  const rowOf = p => { const un = (u(p) - u0) / us, wn = W(p.vp); return terms.map(([i, j]) => Math.pow(un, i) * Math.pow(wn, j)); };
  let x = null;
  for (let it = 0; it < 3; it++) {
    const A = Array.from({ length: n }, () => new Array(n).fill(0)), b = new Array(n).fill(0);
    ip.forEach(p => {
      const row = rowOf(p), y = Math.pow(Math.max(0, p.I), 1 / pw);
      let yy = y; if (x) { const s = row.reduce((a, r, k) => a + r * x[k], 0); yy = Math.max(y, s); }
      const w = pw * Math.pow(Math.max(yy, floor), pw - 1), w2 = w * w;
      for (let r = 0; r < n; r++) { b[r] += w2 * row[r] * y; for (let c = 0; c < n; c++) A[r][c] += w2 * row[r] * row[c]; }
    });
    for (let r = 0; r < n; r++) A[r][r] += 1e-12 * (A[r][r] + 1e-9);
    for (let k = 0; k < n; k++) { let m = k; for (let r = k + 1; r < n; r++) if (Math.abs(A[r][k]) > Math.abs(A[m][k])) m = r; [A[k], A[m]] = [A[m], A[k]]; [b[k], b[m]] = [b[m], b[k]]; for (let r = k + 1; r < n; r++) { const q = A[r][k] / A[k][k]; for (let c = k; c < n; c++) A[r][c] -= q * A[k][c]; b[r] -= q * b[k]; } }
    x = new Array(n).fill(0); for (let k = n - 1; k >= 0; k--) { let s = b[k]; for (let c = k + 1; c < n; c++) s -= A[k][c] * x[c]; x[k] = s / A[k][k]; }
  }
  const g2 = pts.filter(p => p.q === 'ig2' || p.q === 'ipg2'), M = { type: 'poly', tri, deg, pw, vx, c: terms.map((t, k) => [t[0], t[1], x[k]]), u0, us, ws, ucut: Math.min(...us0) - us * 0.25, mus, V2r, k2: 0 };
  if (!tri && g2.length) { let a = 0, c = 0; g2.forEach(p => { const [i0] = currents(M, p.vg1, p.vg2, p.vp); if (i0 > 1e-6) { a += (p.q === 'ipg2' ? p.I / i0 - 1 : p.I / i0); c++; } }); M.k2 = c ? Math.max(0, a / c) : 0; }
  return { M, ...fitStats(M, pts), k: n };
}
// interpolated table straight from plate-current traces (no model)
function fitTable(base, traces, start) {
  const tri = base === 'tri', ip = traces.filter(t => (tri || t.q === 'ip') && t.pts.length > 2);
  const vg2s = ip.map(t => t.vg2), V2r = tri ? 0 : +(vg2s.sort((a, b) => vg2s.filter(v => v === a).length - vg2s.filter(v => v === b).length).pop());
  const same = ip.filter(t => tri || +t.vg2 === V2r); if (same.length < 2) return { err: 'Needs at least two plate-current traces at the same screen voltage.' };
  const tr = same.map(t => { const p = t.pts.slice().sort((a, b) => a[0] - b[0]); return { g: +t.vg1, xs: p.map(q => q[0]), ys: p.map(q => q[1] / 1e3) }; });
  const M = { type: 'table', tri, tr, mus: start.mus || start.mu || 10, V2r, k2: 0 };
  return { M, k: tr.reduce((a, t) => a + t.xs.length, 0) };
}
// Ayumi: fitted with a1 = a2 = 1 and K2 from continuity at GG = 0 (K2·μ2^(-e2) = C·μ^(-1.5)), e2 = 1.5 − b1, Y3 = 1 − Y2, K_g = C/2
function ayumiFrom(tri, C, mu, G0, b1, mu2, Kd, Y2, EA) {
  const e2 = 1.5 - b1; return { type: 'ayumi', tri, G0, a1: 1, b1, a2: 1, mu2, e2, C, mu, K2: C * Math.pow(mu, -1.5) * Math.pow(mu2, e2), Kg: C / 2, Kd, ...(tri ? {} : { Y2, Y3: 1 - Y2, EA }) };
}
function fitAyumi(base, pts, start) {
  const tri = base === 'tri'; if (pts.filter(p => p.q !== 'ig2').length < 6) return { err: 'Add at least 6 points on plate-current traces.' };
  const scale = {}; ['ip', 'ig2', 'ipg2'].forEach(q => { const v = pts.filter(p => p.q === q).map(p => p.I); scale[q] = v.length ? Math.max(...v) : 1; });
  const mu0 = start.mu || (tri ? 5 : 10), smax = Math.max(...pts.map(p => p.vg1 + (tri ? p.vp : p.vg2) / mu0)), C0 = scale.ip / Math.pow(Math.max(1, smax), 1.5);
  const toM = z => ayumiFrom(tri, Math.exp(z[0]), Math.exp(z[1]), z[2], -Math.exp(z[3]), Math.exp(z[4]), Math.exp(z[5]), tri ? 0 : 1 / (1 + Math.exp(-z[6])), tri ? 0 : Math.exp(z[7]));
  const f = z => { const M = toM(z); let s = 0; for (const p of pts) { const r = (qval(M, p) - p.I) / scale[p.q]; s += r * r; } return s / pts.length + (Math.abs(z[2]) > 5 ? (Math.abs(z[2]) - 5) ** 2 : 0); };
  let best = null;
  for (const [m, g] of [[1, 0.3], [0.8, -0.5]]) {
    const z0 = [Math.log(C0), Math.log(mu0 * m), g, Math.log(0.5), Math.log(mu0 * m * 0.7), Math.log(C0 * 0.7), ...(tri ? [] : [1.8, Math.log(1500)])];
    let r = nelder(f, z0, z0.map((v, i) => i === 2 ? 0.5 : 0.3), 1800); r = nelder(f, r.x, r.x.map(() => 0.06), 1200);
    if (!best || r.f < best.f) best = r;
  }
  const M = toM(best.x); return { M, ...fitStats(M, pts), k: tri ? 6 : 8 };
}
function fitCL(base, pts, start) {
  const tri = base === 'tri', ip = pts.filter(p => p.q !== 'ig2'); if (ip.length < 4) return { err: 'Add at least 4 points on plate-current traces.' };
  const scale = {}; ['ip', 'ig2', 'ipg2'].forEach(q => { const v = pts.filter(p => p.q === q).map(p => p.I); scale[q] = v.length ? Math.max(...v) : 1; });
  const mu0 = start.mu || (tri ? 5 : 10), smax = Math.max(...ip.map(p => p.vg1 + (tri ? p.vp : p.vg2) / mu0)), K0 = scale.ip / Math.pow(Math.max(1, smax), 1.5);
  const toM = z => tri ? { type: 'cl', tri, K: Math.exp(z[0]), mu: Math.exp(z[1]) } : { type: 'cl', tri, K: Math.exp(z[0]), mu: Math.exp(z[1]), mup: Math.exp(z[2]), Vk: Math.exp(z[3]), alpha: 1 / (1 + Math.exp(-z[4])) };
  const f = z => { const M = toM(z); let s = 0; for (const p of pts) { const r = (qval(M, p) - p.I) / scale[p.q]; s += r * r; } return s / pts.length; };
  let best = null;
  for (const m of [1, 0.7, 1.4]) { const z0 = [Math.log(K0), Math.log(mu0 * m), ...(tri ? [] : [Math.log(mu0 * m * 30), Math.log(60), 2.4])]; let r = nelder(f, z0, z0.map(() => 0.3), 3000); r = nelder(f, r.x, r.x.map(() => 0.05), 2000); if (!best || r.f < best.f) best = r; }
  const M = toM(best.x); return { M, ...fitStats(M, pts), k: tri ? 2 : 5 };
}
// points sampled from a model over the region a load line uses, for converting it to another family
function sampleModel(M, o = {}) {
  // the region a load line uses: grid from 0 to cutoff, plate to the plot's voltage axis, currents up to the plot's current axis (o.Imax)
  const tri = isTri(M), Vmax = o.Vmax || 600, vs0 = tri ? 0 : (o.Vs || 300), mu = M.mu > 0 ? M.mu : (M.mus || 10), cut = (tri ? Vmax * 0.6 : vs0) / mu, pts = [], Imax = o.Imax || Infinity;
  const vs2 = tri ? [0] : [vs0 * 0.85, vs0 * 1.1];
  vs2.forEach((vg2, si) => { for (let i = 0; i <= 8; i++) { const vg1 = -cut * i / 8.5; for (let j = 1; j <= 12; j++) { const vp = Vmax * Math.pow(j / 12, 1.4); const [ip, ig2] = currents(M, vg1, vg2, vp); if (ip > Imax * 1.2) continue; pts.push({ vg1, vg2, vp, q: 'ip', I: ip, t: si * 10 + i }); if (!tri && ig2 > 0 && j % 3 === 0) pts.push({ vg1, vg2, vp, q: 'ig2', I: ig2, t: 100 + si * 10 + i }); } } });
  return pts;
}
function convertModel(M, fam, o = {}) {
  const base = isTri(M) ? 'tri' : 'pent', pts = sampleModel(M, o), r = fitFamily(fam, base, pts, { ...M, mu: M.mu > 0 ? M.mu : 10 }, []);
  if (r.err) return r; const out = { ...r.M, Pa: M.Pa, Pg2: M.Pg2, Vh: M.Vh, Ih: M.Ih, name: M.name, ...(M.notice ? { notice: M.notice } : {}) }; return { M: out, rms: r.rms, max: r.max, n: pts.length };
}
function fitFamily(fam, base, pts, start, traces) {
  if (fam === 'ayumi') return fitAyumi(base, pts, start);
  if (fam === 'cl') return fitCL(base, pts, start);
  if (fam === 'koren') { const r = fitModel(base, pts, start); return r.err ? r : { ...r, M: { ...r.M, type: base }, k: r.keys.length }; }
  if (fam === 'pow') return fitPow(base, pts, start);
  if (fam.startsWith('poly')) return fitPoly(base, pts, start, +fam.slice(4) || 3);
  if (fam === 'table') { const r = fitTable(base, traces, start); return r.err ? r : { ...r, ...fitStats(r.M, pts) }; }
  return { err: 'Unknown model family.' };
}

// ---------- SPICE: read tube models (Koren, Ayumi v3, Child–Langmuir/Leach–Rydel) and write subcircuits ----------
const NUMRE = '([-+]?\\d*\\.?\\d+(?:[eE][-+]?\\d+)?)';
function spNum(v, suf) { const s = (suf || '').toLowerCase(); const m = s.startsWith('meg') ? 1e6 : ({ f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, m: 1e-3, k: 1e3, g: 1e9, t: 1e12 })[s[0]] || 1; return +v * m; }
function spParams(str, P) { const re = /([A-Za-z_]\w*)\s*=\s*([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)([a-zA-Z]*)/g; let m; while ((m = re.exec(str))) P[m[1].toLowerCase()] = spNum(m[2], m[3]); return P; }
function spClassify(c) {
  const P = c.params, T = c.lines, find = re => { for (const l of T) { const m = re.exec(l); if (m) return m; } return null; }, line = k => T.find(l => new RegExp('^' + k + '\\s', 'i').test(l)) || '';
  const N = NUMRE, pw = '(?:\\*\\*|\\^)';
  // Ayumi, TINA form (.PARAM X1..X9, Y1..Y4, EA)
  if (P.x7 != null && P.x9 != null && P.x8 != null) {
    const tri = !(P.ea > 0); return { family: 'ayumi', model: { type: 'ayumi', tri, G0: P.x1, a1: P.x2, b1: P.x3, a2: P.x4, mu2: P.x5, e2: P.x6, C: P.x7, mu: P.x8, K2: P.x9, Kg: P.y1, Kd: tri ? P.y2 : P.y4, ...(tri ? {} : { Y2: P.y2, Y3: P.y3, EA: P.ea }) } };
  }
  // Ayumi, LTspice form (BGG, BM1, BM2, BP, BIK ... lines)
  if (line('BGG') && line('BM1') && line('BP')) {
    const g = (l, re) => { const m = new RegExp(re, 'i').exec(l); return m ? m.slice(1).map(Number) : null; };
    const G = g(line('BGG'), 'V=V\\([^)]*\\)\\s*([+-])\\s*' + N), m1 = g(line('BM1'), 'V=\\(\\s*' + N + '\\s*\\*.*\\)\\s*' + pw + '\\s*' + N + '\\s*$');
    const m2 = g(line('BM2'), 'V=\\(\\s*' + N + '\\s*\\*.*?\\/\\s*' + N + '.*\\)\\s*' + pw + '\\s*' + N + '\\s*$'), bp = g(line('BP'), 'V=\\s*' + N + '\\s*\\*.*?\\/\\s*' + N);
    const k2 = g(line('BIK'), N + '\\s*\\*\\s*V\\(M1\\)'), kg = g(line('BIG'), 'V=\\s*' + N), tri = !line('BIK3');
    const kd = find(new RegExp('\\(\\s*' + N + '\\s*\\*\\s*(?:URAMP\\(V\\(A,K\\)\\)|V\\(EP\\))\\s*' + pw + '\\s*1\\.5\\s*\\)', 'i'));
    if (!G || !m1 || !m2 || !bp || !k2 || !kd) return { why: 'Ayumi-style model, but its equations could not be read' };
    const M = { type: 'ayumi', tri, G0: (G[0] === undefined ? 0 : 0) + (line('BGG').includes('-') && /\)\s*-/.test(line('BGG')) ? -G[1] : +G[1]), a1: m1[0], b1: m1[1], a2: m2[0], mu2: m2[1], e2: m2[2], C: bp[0], mu: bp[1], K2: k2[0], Kg: kg ? kg[0] : bp[0] / 2, Kd: +kd[1] };
    if (!tri) { const y = g(line('BIG2T'), '\\(\\s*' + N + '\\s*\\*\\s*\\(1-.*?\\)\\s*' + pw + '\\s*1\\.5\\s*\\+\\s*' + N + '\\s*\\)'), ea = g(line('BIK3'), '\\+\\s*' + N + '\\s*\\)\\s*\\/'); if (!y || !ea) return { why: 'Ayumi pentode, but its screen equations could not be read' }; M.Y2 = y[0]; M.Y3 = y[1]; M.EA = ea[0]; }
    return { family: 'ayumi', model: M };
  }
  // Koren (Sofia variant: KK1, ERP, KVB squared, grid offset vg0)
  if (P.kk1 && P.erp && P.mu && P.kp && P.kvb != null) return { family: 'koren', model: { type: 'tri', mu: P.mu, ex: P.erp, kg1: P.kk1, kp: P.kp, kvb: P.kvb * P.kvb, vo: -(P.vg0 || 0) }, warn: P.va0 ? 'plate offset va0 ignored' : '' };
  // Koren triode or pentode
  if (P.mu && P.ex && P.kg1 && P.kp && P.kvb != null) {
    const g1 = line('G1'), e1 = line('E1'), twice = /\/\s*\(\s*2\s*\*\s*KG1\s*\)/i.test(g1), vo = /\+\s*VCT\b/i.test(e1) ? (P.vct || 0) : 0;
    if (P.kg2) return { family: 'koren', model: { type: 'pent', mu: P.mu, ex: P.ex, kg1: P.kg1 * (twice ? 2 : 1), kg2: P.kg2, kp: P.kp, kvb: P.kvb, vo } };
    if (/sqrt\s*\(\s*kvb/i.test(e1) || !e1) return { family: 'koren', model: { type: 'tri', mu: P.mu, ex: P.ex, kg1: P.kg1 * (twice ? 2 : 1), kp: P.kp, kvb: P.kvb, vo } };
  }
  // Child–Langmuir, Leach/Rydel form
  const V = 'V\\(\\w+,\\w+\\)';
  const esp = find(new RegExp('VALUE=\\{\\s*' + V + '\\s*\\+\\s*' + N + '\\s*\\*\\s*' + V + '\\s*\\+\\s*' + N + '\\s*\\*\\s*' + V + '\\s*\\}', 'i'));
  const k15 = find(new RegExp('VALUE=\\{\\s*' + N + '\\s*\\*\\s*\\(PWR\\(V\\(2\\),1\\.5\\)\\+PWRS\\(V\\(2\\),1\\.5\\)\\)\\/2\\s*\\}', 'i'));
  if (esp && k15) {
    const a = +esp[1], b = +esp[2], K = +k15[1], e2 = find(new RegExp('PWR\\(\\s*' + N + '\\s*\\*\\s*' + V + '\\s*,\\s*1\\.5\\)\\s*\\*\\s*' + V + '\\s*\\/\\s*' + N, 'i')), gp = find(new RegExp('VALUE=\\{\\s*' + N + '\\s*\\*\\s*\\(V\\(3,4\\)', 'i'));
    return { family: 'cl', model: { type: 'cl', tri: false, K: K * Math.pow(b, 1.5), mu: b / a, mup: b, Vk: e2 ? +e2[2] : 50, alpha: gp ? +gp[1] : 0.92 } };
  }
  const et = find(new RegExp('VALUE=\\{\\s*' + V + '\\s*\\+\\s*' + N + '\\s*\\*\\s*' + V + '\\s*\\}', 'i'));
  if (et && k15) { const mu = +et[1], K = +k15[1]; return { family: 'cl', model: { type: 'cl', tri: true, K: K * Math.pow(mu, 1.5), mu } }; }
  if (T.some(l => /TRIODENH/i.test(l))) return { why: 'calls the TRIODENH subcircuit, which is not in the file' };
  if (T.some(l => /^X/i.test(l))) return { why: 'calls another subcircuit (generic model with parameters)' };
  if (T.some(l => /uramp\(V\(P,K\)\s*\*\s*ln/i.test(l))) return { why: 'extended Koren form with extra constants (not one of the supported families)' };
  return { why: 'formulation not recognised' };
}
// the authors' copyright and credit lines in a SPICE file's comments; they travel with the model (model.notice)
const NOTICE = /copyright|all rights reserved|©|developed by|\brev\.\s*[\d.]+\s*\(\w+\)/i;
const noticeLine = l => l.replace(/^\s*\*+/, '').replace(/\s+/g, ' ').replace(/\s*\*+\s*$/, '').trim();
function parseSpice(text, file = '') {
  const raw = String(text).replace(/\r/g, '').split('\n').map(l => /^\s*\*/.test(l) ? l : l.replace(/\s;.*$/, '').replace(/;\s.*$/, '')), L = [];
  for (const l of raw) { if (/^\s*\+/.test(l) && L.length && !/^\s*\*/.test(L[L.length - 1])) L[L.length - 1] += ' ' + l.replace(/^\s*\+/, ''); else L.push(l); }
  const tubes = [], skipped = []; let cur = null, note = '', mine = [], preamble = null; // mine: notices since the last subcircuit; preamble: those heading the file
  for (const r of L) {
    const l = r.replace(/\s;.*$/, '').replace(/^\s+/, '').trim(); if (!l) continue;
    if (l.startsWith('*')) { if (NOTICE.test(l)) { const t = noticeLine(l); if (t && !mine.includes(t)) mine.push(t); } const m = /(?:model|Type)\s*:\s*(.+)$/i.exec(l); if (m && !cur) note = m[1].trim(); continue; }
    if (/^\.subckt\s/i.test(l)) { if (preamble === null) preamble = mine.slice(); const t = l.split(/\s+/), pi = t.findIndex(x => /^params:?$/i.test(x)); cur = { name: t[1].replace(/\.$/, ''), nodes: t.slice(2, pi < 0 ? undefined : pi).filter(x => !/=/.test(x)), params: spParams(pi < 0 ? l.split(/\s+/).slice(2).filter(x => /=/.test(x)).join(' ') : t.slice(pi + 1).join(' '), {}), lines: [], caps: {} }; continue; }
    if (/^\.ends/i.test(l)) {
      if (cur) { const k = spClassify(cur); if (k.model) { const nt = (mine.length ? mine : preamble || []).join('; '), M = { ...k.model, ...ratingsFor(cur.name), ...(nt ? { notice: nt } : {}) }; tubes.push({ ...(nt ? { notice: nt } : {}), name: cur.name, family: k.family, base: isTri(M) ? 'tri' : 'pent', model: M, caps: cur.caps, file, note: [note, k.warn].filter(Boolean).join('; ') }); } else skipped.push({ name: cur.name, file, why: k.why }); }
      cur = null; note = ''; mine = []; continue;
    }
    if (!cur) continue;
    if (/^\.?param\s/i.test(l)) { spParams(l, cur.params); continue; }
    if (/^\.func/i.test(l)) { cur.lines.push(l); continue; }
    const cm = /^C(\w*)\s+(\S+)\s+(\S+)\s+([\d.]+)([a-zA-Z]*)/i.exec(l); if (cm && !/\{/.test(l)) cur.caps[(cm[2] + '-' + cm[3]).toUpperCase()] = spNum(cm[4], cm[5]);
    cur.lines.push(l);
  }
  return { tubes, skipped };
}
// >>> TYPES (generated by data/make_ratings.py: do not edit by hand)
const TYPES = {
  "12AT7": {Va: 300, Ik: 15, Pa: 2.5},
  "12AU7": {Va: 300, Vap: 1200, Ik: 20, Ikp: 60, Pa: 2.75},
  "12AX7": {Va: 300, Ik: 8, Pa: 1},
  "12AY7": {Vh: 6.3, Ih: 0.3, Va: 300, Pa: 1.5},
  "12B4A": {Vh: 6.3, Ih: 0.6, Va: 550, Ik: 30, Ikp: 105, Pa: 5.5},
  "12BH7": {Vh: 6.3, Ih: 0.6, Va: 300, Vap: 1500, Ik: 20, Ikp: 70, Pa: 3.5},
  "12BY7A": {Vh: 6.3, Ih: 0.6, Va: 330, Vg2: 190, Pa: 6.5, Pg2: 1.2},
  "12GN7A": {Vh: 12.6, Ih: 0.3, Va: 400, Vg2: 330, Pa: 7.5, Pg2: 1.5},
  "14AF7": {Vh: 12.6, Ih: 0.15, Va: 300, Pa: 2.5},
  "20P1": {Vh: 38, Ih: 0.2, Pa: 15, Pg2: 5},
  "211": {Va: 1250, Ik: 175, Pa: 100},
  "24": {Vh: 2.5, Ih: 1.75},
  "25E5": {Vh: 25, Ih: 0.3, Pa: 11, Pg2: 5},
  "27": {Vh: 2.5, Ih: 1.75},
  "2A3": {Va: 300, Pa: 15},
  "300B": {Va: 450, Ik: 100, Pa: 40},
  "35C5": {Vh: 35, Ih: 0.15, Va: 150, Vg2: 130, Pa: 5.2, Pg2: 1.1},
  "3A167M": {Vh: 6.3, Ih: 0.45},
  "3C33": {Vh: 12.6, Ih: 1.125, Vap: 2000, Ik: 120, Ikp: 500, Pa: 15},
  "45": {Vh: 2.5, Ih: 1.5, Va: 275},
  "46": {Vh: 2.5, Ih: 1.75, Va: 300},
  "5687": {Va: 300, Pa: 4.2},
  "5751": {Vh: 6.3, Ih: 0.35, Va: 330, Ik: 4, Pa: 0.7, Vhk: 100},
  "5842": {Vh: 6.3, Ih: 0.3},
  "5881": {Va: 360, Vg2: 270, Pa: 23, Pg2: 3},
  "5965": {Vh: 6.3, Ih: 0.45},
  "5998": {Vh: 6.3, Ih: 2.4, Va: 250, Pa: 13},
  "6072": {Vh: 6.3, Ih: 0.35, Va: 330, Pa: 1.5},
  "6080": {Vh: 6.3, Ih: 2.5, Va: 250, Ik: 125, Pa: 13},
  "6146B": {Va: 750, Vg2: 250, Pa: 25, Pg2: 3},
  "6197": {Vh: 6.3, Ih: 0.65, Va: 300, Vg2: 250, Pa: 7.5, Pg2: 2.5},
  "6267": {Vh: 6.3, Ih: 0.2, Va: 300, Vg2: 200, Ik: 6, Pa: 1, Pg2: 0.2, Vhk: 100},
  "6336": {Vh: 6.3, Ih: 5, Va: 400, Pa: 30},
  "6350": {Vh: 6.3, Ih: 0.6, Va: 330, Pa: 4},
  "6414": {Vh: 6.3, Ih: 0.45, Va: 200, Pa: 2},
  "6550A": {Va: 660, Vg2: 440, Ik: 190, Pa: 42, Pg2: 6},
  "6AK6": {Vh: 6.3, Ih: 0.15},
  "6AN8P": {Vh: 6.3, Ih: 0.45, Va: 330, Vg2: 330, Pa: 2.3, Pg2: 0.55},
  "6AN8T": {Vh: 6.3, Ih: 0.45, Va: 330, Pa: 2.8},
  "6AQ8": {Vh: 6.3, Ih: 0.435},
  "6AS7G": {Vh: 6.3, Ih: 2.5, Va: 250, Ik: 125, Pa: 13},
  "6AU6": {Vh: 6.3, Ih: 0.3, Va: 350, Vg2: 330, Pa: 3.5, Pg2: 0.75, Vhk: 200},
  "6B4G": {Va: 325, Pa: 15},
  "6BL7": {Vh: 6.3, Ih: 1.5, Va: 500, Ik: 60, Pa: 10},
  "6BM8P": {Vh: 6.3, Ih: 0.78, Va: 300, Vap: 2500, Vg2: 300, Ik: 50, Pa: 7, Vhk: 100},
  "6BM8T": {Vh: 6.3, Ih: 0.78, Va: 300, Ik: 15, Pa: 1, Vhk: 100},
  "6BQ6": {Vh: 6.3, Ih: 1.2, Va: 550, Vg2: 175, Ik: 110, Pa: 11, Pg2: 2.5},
  "6BQ7A": {Vh: 6.3, Ih: 0.4},
  "6BR7": {Vh: 6.3, Ih: 0.15},
  "6BX7": {Vh: 6.3, Ih: 1.5, Va: 500, Ik: 60, Pa: 10},
  "6C19P": {Vh: 6.3, Ih: 1, Va: 350, Ik: 140, Pa: 11, Vhk: 250},
  "6C33CB": {Vh: 6.3, Ih: 6.6, Va: 250, Ik: 600, Pa: 60},
  "6C4": {Vh: 6.3, Ih: 0.15},
  "6C5": {Vh: 6.3, Ih: 0.3},
  "6CB5": {Vh: 6.3, Ih: 2.5, Vg2: 220, Ik: 240, Pa: 26, Pg2: 4},
  "6CB6": {Vh: 6.3, Ih: 0.3, Va: 330, Vg2: 330, Pa: 2.3, Pg2: 0.55},
  "6CD6": {Vh: 6.3, Ih: 2.5, Va: 700, Vg2: 175, Ik: 200, Pa: 20, Pg2: 3},
  "6CG7": {Va: 330, Pa: 4},
  "6CK4": {Vh: 6.3, Ih: 1.25, Va: 550, Ik: 100, Pa: 12},
  "6CL6": {Vh: 6.3, Ih: 0.65},
  "6CW5": {Vh: 6.3, Ih: 0.76, Pa: 12, Pg2: 1.75},
  "6DJ8": {Va: 130, Pa: 1.8},
  "6DQ5": {Vh: 6.3, Ih: 2.5, Pa: 24, Pg2: 3.2},
  "6EJ7": {Vh: 6.3, Ih: 0.3},
  "6EM71": {Vh: 6.3, Ih: 0.925, Va: 330, Ik: 22, Pa: 1.5},
  "6EM72": {Vh: 6.3, Ih: 0.925, Va: 330, Vap: 1500, Ik: 50, Pa: 10},
  "6F6": {Vh: 6.3, Ih: 0.7, Va: 375, Pa: 11, Pg2: 3.75},
  "6FQ7": {Vh: 6.3, Ih: 0.6, Va: 330, Pa: 4},
  "6GB5": {Vh: 6.3, Ih: 1.38, Va: 275, Vg2: 275, Ik: 275, Pa: 17, Pg2: 6},
  "6GW8P": {Vh: 6.3, Ih: 0.66},
  "6GW8T": {Vh: 6.3, Ih: 0.66},
  "6GY5": {Vh: 6.3, Ih: 1.5, Va: 770, Vg2: 220, Ik: 230, Pa: 18, Pg2: 3.5},
  "6J7": {Vh: 6.3, Ih: 0.3},
  "6JG6A": {Vh: 6.3, Ih: 1.6, Pa: 17, Pg2: 3.5},
  "6JS6": {Vh: 6.3, Ih: 2.25, Va: 990, Vg2: 190, Ik: 315, Pa: 28, Pg2: 5.5},
  "6K6": {Va: 315, Vg2: 285, Pa: 8.5, Pg2: 2.8},
  "6K7": {Vh: 6.3, Ih: 0.3},
  "6KD6": {Vh: 6.3, Ih: 2.85, Pa: 33, Pg2: 5},
  "6KV6": {Vh: 6.3, Ih: 1.6, Va: 770, Vg2: 220, Ik: 275, Pa: 20, Pg2: 2},
  "6L6": {Va: 360, Vg2: 270, Pa: 19, Pg2: 2.5},
  "6L6GC": {Va: 500, Vg2: 500, Pa: 30, Pg2: 5},
  "6LB6": {Vh: 6.3, Ih: 2.25, Pa: 30, Pg2: 5},
  "6LF6": {Vh: 6.3, Ih: 2, Va: 990, Vg2: 275, Ikp: 1400, Pa: 40},
  "6LG6": {Vh: 6.3, Ih: 2, Pa: 28, Pg2: 5},
  "6S4A": {Vh: 6.3, Ih: 0.6, Va: 550, Ik: 30, Pa: 8.5},
  "6SC7": {Vh: 6.3, Ih: 0.3, Va: 250},
  "6SJ7": {Vh: 6.3, Ih: 0.3, Va: 300, Vg2: 300, Pa: 2.5, Pg2: 0.7},
  "6SJ7T": {Vh: 6.3, Ih: 0.3, Va: 250, Pa: 2.5},
  "6SL7": {Va: 300, Pa: 1},
  "6SN7": {Vh: 6.3, Ih: 0.6, Va: 450, Ik: 20, Pa: 5},
  "6SQ7": {Vh: 6.3, Ih: 0.3, Va: 300, Pa: 0.5},
  "6U8P": {Vh: 6.3, Ih: 0.45, Va: 330, Vg2: 330, Ik: 20, Pa: 3, Pg2: 0.55, Vhk: 90},
  "6U8T": {Vh: 6.3, Ih: 0.45, Va: 330, Ik: 20, Pa: 2.5, Vhk: 90},
  "6V6": {Va: 350, Vg2: 315, Pa: 14, Pg2: 2.2},
  "6W6": {Vh: 6.3, Ih: 1.2, Va: 330, Vg2: 165, Pa: 12, Pg2: 1.35},
  "7027A": {Va: 600, Vg2: 500, Pa: 35, Pg2: 5},
  "75": {Vh: 6.3, Ih: 0.3},
  "7581": {Va: 500, Vg2: 450, Pa: 30, Pg2: 5},
  "7591": {Vh: 6.3, Ih: 0.8, Va: 550, Vg2: 440, Ik: 85, Pa: 19, Pg2: 3.3},
  "76": {Vh: 6.3, Ih: 0.3, Va: 250, Pa: 1.4, Vhk: 90},
  "77": {Vh: 6.3, Ih: 0.3, Va: 300, Vg2: 100, Pa: 0.75, Pg2: 0.1},
  "801": {Vh: 7.5, Va: 600, Pa: 20},
  "807": {Va: 600, Vg2: 300, Pa: 25, Pg2: 3.5},
  "829B": {Vh: 6.3, Ih: 2.25, Va: 750, Vg2: 240, Pa: 20, Pg2: 3.5},
  "8417": {Vh: 6.3, Ih: 1.6, Va: 660, Vg2: 500, Pa: 35, Pg2: 5},
  "845": {Va: 1250, Ik: 120, Pa: 100},
  "9002": {Vh: 6.3, Ih: 0.15, Va: 250},
  "DA30": {Vh: 4, Ih: 2},
  "E180CC": {Vh: 6.3, Ih: 0.4, Va: 275, Ik: 20, Pa: 2, Vhk: 100},
  "EC86": {Vh: 6.3, Ih: 0.175},
  "ECC84": {Vh: 6.3, Ih: 0.335},
  "ECC99": {Vh: 6.3, Ih: 0.8, Va: 400, Ik: 60, Pa: 3.5},
  "ECL85P": {Vh: 6.3, Ih: 0.875},
  "ECL85T": {Vh: 6.3, Ih: 0.875},
  "EL12": {Vh: 6.3, Ih: 1.2, Va: 250, Vg2: 250, Ik: 90, Pa: 18, Pg2: 2, Vhk: 50},
  "EL32": {Vh: 6.3, Ih: 0.2, Ik: 45, Pa: 8, Pg2: 1.6, Vhk: 50},
  "EL34": {Va: 800, Vg2: 500, Ik: 150, Pa: 25, Pg2: 8},
  "EL36": {Va: 250, Vg2: 250, Ik: 200, Pa: 12, Pg2: 5},
  "EL84": {Va: 300, Vg2: 300, Ik: 65, Pa: 12, Pg2: 2},
  "KT66": {Va: 500, Vg2: 400, Pa: 25, Pg2: 3.5},
  "KT77": {Vh: 6.3, Ih: 1.4, Va: 800, Vg2: 650, Ik: 180, Pa: 25, Pg2: 6},
  "KT88": {Va: 800, Vg2: 600, Ik: 230, Pa: 42, Pg2: 8},
  "KT90": {Vh: 6.3, Ih: 1.6, Va: 750, Vg2: 650, Ik: 230, Pa: 50, Pg2: 8},
  "PX25": {Vh: 4, Ih: 2, Va: 500, Pa: 25},
  "PX4": {Vh: 4, Ih: 1, Va: 300, Pa: 15},
  "RE604": {Va: 250, Pa: 10},
  "WE396A": {Vh: 6.3, Ih: 0.3, Va: 300, Pa: 1.5}
};
const ALIAS = {"12BH7A": "12BH7", "12AU7A": "12AU7", "GL211": "211", "WE300B": "300B", "6SL7GT": "6SL7", "6SN7GTB": "6SN7", "6V6GTA": "6V6", "6BQ5": "EL84", "ECC88": "6DJ8", "6C33C": "6C33CB", "L6_AN": "6L6", "6550": "6550A"};
// <<< TYPES
// plate/screen ratings and heaters for common tubes (datasheet design-centre values; check yours)
const RATINGS = [[/^(EL34|6CA7)/i, 25, 8, 6.3, 1.5], [/^KT88/i, 35, 6, 6.3, 1.6], [/^6550/i, 35, 6, 6.3, 1.6], [/^KT66/i, 25, 3.5, 6.3, 1.27], [/^KT77/i, 25, 6, 6.3, 1.4], [/^KT90/i, 50, 8, 6.3, 1.6],
  [/^(6L6GC|7027|7581)/i, 30, 5, 6.3, 0.9], [/^5881/i, 23, 3, 6.3, 0.9], [/^6L6/i, 19, 2.5, 6.3, 0.9], [/^(EL84|6BQ5|6P14)/i, 12, 2, 6.3, 0.76], [/^(6V6|6AQ5|6P1P)/i, 14, 2.2, 6.3, 0.45], [/^6F6/i, 11, 3.75, 6.3, 0.7], [/^6K6/i, 8.5, 2.8, 6.3, 0.4], [/^6W6/i, 10, 1.25, 6.3, 1.2],
  [/^(EL36|6CM5)/i, 12, 4, 6.3, 1.25], [/^6146/i, 25, 3, 6.3, 1.125], [/^807/i, 25, 3.5, 6.3, 0.9], [/^KT33/i, 15, 2.5, 13, 0.3], [/^EL95/i, 6, 1.2, 6.3, 0.2], [/^(6P3S|6P6S)/i, 20, 2.5, 6.3, 0.9],
  [/^300B/i, 40, 0, 5, 1.2], [/^2A3/i, 15, 0, 2.5, 2.5], [/^45/i, 10, 0, 2.5, 1.5], [/^6B4/i, 15, 0, 6.3, 1], [/^(211|VT4)/i, 75, 0, 10, 3.25], [/^845/i, 75, 0, 10, 3.25], [/^(6C33|6S33)/i, 60, 0, 6.3, 6.6], [/^(6AS7|6080)/i, 13, 0, 6.3, 2.5], [/^PX4/i, 15, 0, 4, 1], [/^PX25/i, 25, 0, 4, 2], [/^(6C4C|6S4S)/i, 15, 0, 6.3, 1],
  [/^(12AX7|ECC83)/i, 1, 0, 6.3, 0.3], [/^(12AT7|ECC81)/i, 2.5, 0, 6.3, 0.3], [/^(12AU7|ECC82)/i, 2.75, 0, 6.3, 0.3], [/^(6SN7|6N8S)/i, 5, 0, 6.3, 0.6], [/^6SL7/i, 1, 0, 6.3, 0.3], [/^ECC99/i, 5, 0, 6.3, 0.8], [/^5687/i, 4.2, 0, 6.3, 0.9], [/^6CG7/i, 4, 0, 6.3, 0.6], [/^(6DJ8|E88CC|6922|ECC88)/i, 1.5, 0, 6.3, 0.365]];
// type name behind a library or preset name: "6SN7GTB (Child-Langmuir)" -> 6SN7. trio: a pentode wired as a triode ("EL34T")
function typeOf(name) {
  let k = String(name || '').replace(/\s*\(.*\)$/, '').replace(/_AN$/, '').trim();
  if (TYPES[ALIAS[k] || k]) return { key: ALIAS[k] || k, d: TYPES[ALIAS[k] || k], trio: false };
  if (k.endsWith('T')) { const b = ALIAS[k.slice(0, -1)] || k.slice(0, -1); if (TYPES[b]) return { key: b, d: TYPES[b], trio: true }; }
  return { key: ALIAS[k] || k, d: null, trio: false };
}
const builtRow = name => RATINGS.find(([re]) => re.test(typeOf(name).key)) || RATINGS.find(([re]) => re.test(name));
// the regex table's own values for one name (used by data/make_ratings.py)
function builtIn(name) { const r = builtRow(name); return r ? { Pa: r[1], Pg2: r[2], Vh: r[3], Ih: r[4] } : null; }
function ratingsFor(name) {
  const r = builtRow(name), d = typeOf(name).d || {};
  if (r) return { Pa: r[1], ...(r[2] ? { Pg2: r[2] } : {}), Vh: r[3], Ih: r[4], ratingsFrom: 'built-in table' };
  const h = { Vh: d.Vh || 6.3, Ih: d.Ih || 0.5 };
  if (d.Pa) return { Pa: d.Pa, ...(d.Pg2 ? { Pg2: d.Pg2 } : {}), ...h, ratingsFrom: d.Vh && d.Ih ? 'TDSL and datasheet table' : 'TDSL and datasheet table; heater assumed' };
  return { Pa: 10, ...h, ratingsFrom: d.Vh && d.Ih ? 'unknown: placeholder 10 W; heater from table' : 'unknown: placeholder 10 W' };
}
// maximum plate and screen voltage (V) and cathode current, DC and peak (mA), matched on the tube name; 0 = no published
// value on file. TDSL Personal Edition 1.1 ratings, with datasheets for what it lacks: 6550A (GE; Pa 42 W, the preset),
// 300B (Western Electric, manual bias), 2A3 (RCA, voltage only), ECC99 (JJ), 12AU7 peak current (GE 12AU7-A).
// No 6V6 cathode current: the 35 or 40 mA figure belongs to triode-connected TV vertical deflection service; the audio
// ratings give none, and RCA's own push-pull operating points pass it at full signal
const LIMITS = [[/^6550 \(beam\)/i, 660, 440, 190], [/^6550/i, 600, 400, 175], [/^(EL34|6CA7)/i, 800, 500, 150], [/^6L6GC/i, 500, 500], [/^7581/i, 500, 450], [/^7027/i, 600, 500], [/^5881/i, 360, 270], [/^6L6/i, 360, 270],
  [/^6V6/i, 350, 315], [/^KT88/i, 800, 600, 230], [/^KT66/i, 500, 400], [/^(EL84|6BQ5)/i, 300, 300, 65], [/^6K6/i, 315, 285], [/^(EL36|6CM5)/i, 250, 250, 200], [/^6146/i, 750, 250], [/^807/i, 600, 300],
  [/^300B/i, 450, 0, 100], [/^2A3/i, 300], [/^6B4/i, 325], [/^(211|VT4)/i, 1250, 0, 175], [/^845/i, 1250, 0, 120], [/^6AS7/i, 250],
  [/^(12AX7|ECC83)/i, 300, 0, 8], [/^(12AT7|ECC81)/i, 300, 0, 15], [/^(12AU7|ECC82)/i, 300, 0, 20, 60], [/^ECC99/i, 400, 0, 60], [/^5687/i, 300], [/^6SL7/i, 300], [/^6CG7/i, 330], [/^(6DJ8|ECC88)/i, 130]];
const LIMIT_KEYS = ['Va', 'Vap', 'Vg2', 'Ik', 'Ikp'];
// a value typed on the model wins; then the preset rows above; then the per-type table. A pentode wired as a
// triode has its screen on the plate, so the lower of the two voltage ratings applies
function limitsFor(M) {
  const name = (M && M.name) || '', t = typeOf(name), d = t.d || {}, r = LIMITS.find(([re]) => re.test(name)) || LIMITS.find(([re]) => re.test(t.key)) || [];
  const row = { Va: r[1], Vg2: r[2], Ik: r[3], Ikp: r[4] }, out = {};
  LIMIT_KEYS.forEach(k => out[k] = row[k] || d[k] || 0);
  if (M && isTri(M) && out.Vg2 > 0 && out.Va > out.Vg2) out.Va = out.Vg2;
  LIMIT_KEYS.forEach(k => { if (M && +M[k] > 0) out[k] = +M[k]; });
  return out;
}
// one LTspice/ngspice subcircuit per tube, behavioural sources only; pins A G2 G1 K (pentode) or A G K (triode)
function spiceSubckt(M, name) {
  const g = v => (+v).toPrecision(8), tri = isTri(M), A = 'V(A,K)', S = tri ? 'V(A,K)' : 'V(G2,K)', G = tri ? 'V(G,K)' : 'V(G1,K)', pos = x => `max(${x},0)`, pw = (x, e) => `pow(max(${x},0)+1e-15,${e})`;
  const head = `.SUBCKT ${name} ${tri ? 'A G K' : 'A G2 G1 K'}`, out = [...(M.notice ? [`* Source model: ${String(M.notice).replace(/[\r\n]+/g, ' ')}`] : []), head]; const B = (n, expr) => out.push(`B${n} ${n} 0 V=${expr}`, `R${n} ${n} 0 1G`);
  const t = M.type;
  if (t === 'tri' || t === 'pent') {
    const vo = M.vo ? `+${g(M.vo)}` : '';
    out.push(`.PARAM mu=${g(M.mu)} ex=${g(M.ex)} kg1=${g(M.kg1)} kp=${g(M.kp)} kvb=${g(M.kvb)}${tri ? '' : ` kg2=${g(M.kg2)}`}`);
    if (tri) { B('z', `kp*(1/mu+(${G}${vo})/sqrt(kvb+${A}*${A}))`); B('e1', `${pos(A)}/kp*(max(V(z),0)+ln(1+exp(-abs(V(z)))))`); out.push(`BA A K I=2*${pw('V(e1)', 'ex')}/kg1`); }
    else { B('z', `kp*(1/mu+(${G}${vo})/max(${S},1e-6))`); B('e1', `max(${S},1e-6)/kp*(max(V(z),0)+ln(1+exp(-abs(V(z)))))`); out.push(`BA A K I=2*${pw('V(e1)', 'ex')}/kg1*atan(${pos(A)}/kvb)`, `BS G2 K I=${pw(`${G}${vo}+${S}/mu`, 'ex')}/kg2`); }
  } else if (t === 'ayumi') {
    B('gg', `${G}+${g(M.G0)}`); B('vs', pos(S)); B('va', pos(A));
    B('ik', `u(V(gg))*${g(M.C)}*${pw(`V(gg)+V(vs)/${g(M.mu)}`, 1.5)}+(1-u(V(gg)))*${g(M.K2)}*pow(${g(M.a1)}*(V(vs)+1e-10),${g(M.b1)})*${pw(`${g(M.a2)}*(V(gg)+V(vs)/${g(M.mu2)})`, g(M.e2))}`);
    B('ig', `${g(M.Kg || 0)}*${pw(G, 1.5)}*(${pos(G)}/(V(va)+${pos(G)}+1e-12)*1.2+0.4)`);
    if (tri) out.push(`BA A K I=max(V(ik)-V(ig)-max(V(ik)-V(ig)-${g(M.Kd)}*${pw('V(va)', 1.5)},0),0)+1e-10*${A}`);
    else {
      B('ik2', `(V(ik)-V(ig))*(1-0.4*(exp(-V(va)/max(V(vs),1e-6)*15)-exp(-15)))`); B('ig2t', `V(ik2)*(${g(M.Y2)}*${pw('1-V(va)/(V(va)+10)', 1.5)}+${g(M.Y3)})`);
      B('ik3', `V(ik2)*(V(va)+${g(M.EA)})/(V(vs)+${g(M.EA)})`); B('ik4', `V(ik3)-max(V(ik3)-${g(M.Kd)}*${pw('V(va)+max(V(vs)-V(va),0)', 1.5)},0)`);
      B('ip', `max(V(ik4)-V(ig2t)-max(V(ik4)-V(ig2t)-${g(M.Kd)}*${pw('V(va)', 1.5)},0),0)`); out.push(`BA A K I=V(ip)+1e-10*${A}`, `BS G2 K I=max(V(ik4)-V(ip),0)`);
    }
    out.push(`BG ${tri ? 'G' : 'G1'} K I=V(ig)`);
  } else if (t === 'cl') {
    if (tri) out.push(`BA A K I=${g(M.K)}*${pw(`${G}+${A}/${g(M.mu)}`, 1.5)}*u(${A})`);
    else { B('ik', `${g(M.K)}*${pw(`${G}+${S}/${g(M.mu)}+${A}/${g(M.mup || 1e9)}`, 1.5)}`); B('ip', `${g(M.alpha || 0.92)}*min(V(ik),${g(M.K)}*${pw(`${S}/${g(M.mu)}`, 1.5)}*${pos(A)}/${g(M.Vk)})`); out.push(`BA A K I=V(ip)*u(${A})`, `BS G2 K I=max(V(ik)-V(ip),0)`); }
  } else if (t === 'pow') {
    B('s', `${G}+${tri ? A : S}/${g(M.mu)}+${g(M.V0 || 0)}`);
    if (tri) out.push(`BA A K I=${g(M.K)}*${pw('V(s)', g(M.ex))}*u(${A})`);
    else out.push(`BA A K I=${g(M.K)}*${pw('V(s)', g(M.ex))}*(1-exp(-${pos(A)}/${g(M.Vk)}))*(1+${g(M.lam || 0)}*${pos(A)})`, `BS G2 K I=${M.kg2 > 0 ? `${pw('V(s)', g(M.ex))}/${g(M.kg2)}` : '0'}`);
  } else if (t === 'lin') {
    B('il', `${g(M.gm)}*(${G}-${g(M.Vco)}${tri ? '' : `+(${S}-${g(M.V2r)})/${g(M.mus)}`})+${A}/${g(M.rp)}`);
    const ipx = `max(${M.Rk > 0 ? `min(V(il),${pos(A)}/${g(M.Rk)})` : 'V(il)'},0)*u(${A})`;
    out.push(`BA A K I=${ipx}`);
    if (!tri) {
      if (M.srow !== 'own') out.push(`BS G2 K I=${g(M.k2 || 0)}*${ipx}`);
      else { B('is', `${g(M.gms)}*(${G}-(${g(M.Vcs)}))+${g(M.gss)}*(${S}-${g(M.V2r)})+(${g(M.gsp)})*${A}`); out.push(`BS G2 K I=max(V(is),0)*u(V(il))*u(${A})`); }
    }
  } else if (t === 'poly') {
    B('un', `(${G}${tri ? '' : `+(${S}-${g(M.V2r)})/${g(M.mus)}`}-${g(M.u0)})/${g(M.us)}`); B('wn', M.vx === 'sqrt' ? `sqrt(${pos(A)}/${g(M.ws)})` : `${pos(A)}/${g(M.ws)}`);
    const sum = M.c.map(([i, j, c]) => `${g(c)}${i ? `*pow(V(un),${i})` : ''}${j ? `*pow(V(wn),${j})` : ''}`).join('+');
    B('sp', sum); out.push(`BA A K I=${M.pw ? pw('V(sp)', M.pw) : 'max(V(sp),0)'}*u(${G}${tri ? '' : `+(${S}-${g(M.V2r)})/${g(M.mus)}`}-${g(M.ucut)})*u(${A})`); if (!tri) out.push(`BS G2 K I=${g(M.k2 || 0)}*${M.pw ? pw('V(sp)', M.pw) : 'max(V(sp),0)'}*u(${A})`);
  } else return null;
  out.push(`RAK A K 1G`, '.ENDS'); return out.join('\n');
}

return { KD_POWER, kdScreen, kdCurve, pentPorts, kdrvSmallPent, kdrvSmall, kdrvQ, kdrvNetlist, kdrvLarge, kdrvMax, kdrvDC, kdrvBalance, kdrvFlatten, kdAlpha, kdrvA1, kdGridCompare, kdrvTranNetlist, kdGridModel, kdA2able, ipO, kdOutTri, drvStress, limitsFor, ratingsFor, builtIn, typeOf, LIMIT_KEYS, PRESETS, DRV_PRESETS, driver, driverBase, driverAt, drvResp, drvInputR, coupH, preResp, drvQ, drvLocus, prepBias, inputNet, cathSrc, stageResp, currents, state, run, solveBias, simulate, ideal, mono, fitModel, fitFamily, fitStats, extractLin, linPorts, smallSignal, isTri, sampleModel, convertModel, parseSpice, spiceSubckt };
})();
if (typeof module !== 'undefined') module.exports = TUBE;
