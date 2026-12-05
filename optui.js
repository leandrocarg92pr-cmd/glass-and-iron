// ---------- Optimization section: the core searches and the combined search ----------
function coreSearchHTML(r) {
  const el = S.el, opt = r.isOPT;
  return `<div id="tradeMats">${tradeMatsUI()}</div>` + `<div class="row" style="padding:8px 0 0"><button class="btn pri" id="sizeW">Find the lightest core</button><button class="btn pri" id="sizeV">Find the smallest core</button><span class="note" id="sizeMsg">Both search every ticked material, ${S.core === 'EI' ? 'standard EI size and stack (' + tradeStacks().join(', ') + ' × a)' : 'toroid size'}, design each as specified (full power down to ${el.f} Hz, flux at ${el.BacPct} % / ${el.BpkPct} % of the material's B_lim), keep those under ${el.fill} % fill and ${el.dTmax} °C, and apply the lightest (core + copper) or the smallest (outside volume, winding included). They use the same search as the comparison below and mark their picks in its table.</span></div>` +
    (opt ? `<div class="row" style="padding:8px 0 0"><button class="btn" id="tradeRun">Compare cores and materials</button><span class="note" id="tradeMsg">For each material, size and stack, winds as many turns as the window (${el.fill} %) and ΔT (${el.dTmax} °C) allow, and finds the lowest frequency it can then carry at full ${r.guitar ? 'guitar' : 'sine'} power within that material's B_ac. Weight against bass: pick the compromise.</span></div><div id="tradeBox">${tradeHTML()}</div>` : '');
}
// every figure a search can limit or aim at; `late` ones need the frequency response or a B–H run, so they are computed only for designs that pass the cheap ones
const OPT_M = [
  { k: 'mass', n: 'Weight', u: 'kg', op: '<=', d: 2, def: v => Math.ceil(v * 10) / 10, get: r => r.massFe + r.massCu },
  { k: 'vol', n: 'Outside volume', u: 'cm³', op: '<=', d: 0, def: v => Math.ceil(v / 10) * 10, get: r => boxOf(r).vol },
  { k: 'eff', n: 'Efficiency', u: '%', op: '>=', d: 1, on: true, def: (v, s) => s.app === 'OPT' ? 90 : 85, get: r => r.eff },
  { k: 'dT', n: 'Temperature rise', u: '°C', op: '<=', d: 0, def: (v, s) => +s.el.dTmax || 40, get: r => r.dT },
  { k: 'fL', n: 'Low −3 dB', u: 'Hz', app: 'OPT', op: '<=', d: 1, late: 1, def: (v, s) => +s.el.fLt || +s.el.f, get: r => r.resp.fL || 0.99 },
  { k: 'fH', n: 'High −3 dB', u: 'kHz', app: 'OPT', op: '>=', d: 1, on: true, late: 1, def: () => 20, get: r => (r.resp.fH || 2e6) / 1000 },
  { k: 'peak', n: 'HF peaking above midband', u: 'dB', app: 'OPT', op: '<=', d: 2, late: 1, def: () => 1, get: r => Math.max(0, r.resp.peak) },
  { k: 'ins', n: 'Copper insertion loss', u: 'dB', app: 'OPT', op: '<=', d: 2, late: 1, def: () => 0.5, get: r => -r.resp.ins },
  { k: 'DF', n: 'Damping factor', u: '', app: 'OPT', op: '>=', d: 3, late: 1, def: v => +(0.9 * v).toPrecision(2), get: r => r.resp.DF },
  { k: 'Lp', n: 'Primary inductance L_p', u: 'H', app: 'OPT', op: '>=', d: 1, def: v => +v.toPrecision(2), get: r => r.Lm },
  { k: 'Ll', n: 'Leakage inductance L_l', u: 'mH', app: 'OPT', op: '<=', d: 2, def: v => +v.toPrecision(2), get: r => r.Ll * 1000 },
  { k: 'thdP', n: 'THD at full power', u: '%', app: 'OPT', op: '<=', d: 2, late: 1, def: () => 3, get: r => r.resp.thdOp },
  { k: 'thdS', n: 'THD at low level', u: '%', app: 'OPT', op: '<=', d: 3, late: 1, def: () => 0.5, get: (r, s) => { const P = tradePw()[0], Ba = Math.sqrt(P * s.el.Raa) * Math.SQRT2 / (2 * Math.PI * s.el.f * r.Np * r.geo.Ac); return r.Bdc + Ba > s.el.Bmax ? Infinity : TX.thdLevel(r, s, P, s.el.f); } },
  { k: 'reg', n: 'Worst regulation', u: '%', app: 'PT', op: '<=', d: 1, def: () => 10, get: r => Math.max(...r.reg.filter(Boolean).map(g => g.reg)) },
  { k: 'i0', n: 'No-load current', u: 'mA', app: 'PT', op: '<=', d: 1, def: v => Math.ceil(v), get: r => 1000 * Math.hypot(r.wave.rms, r.Pcore / r.Vp) }
];
// recipes: one click fills in the limits and the goal, then runs the search; `now` limits are scaled from the design in view
const optNow = (r, k, x) => { const m = OPT_M.find(q => q.k === k), v = r ? optVal(m, r, S) : NaN; return isFinite(v) && v > 0 ? m.def(x * v) : null; };
const OPT_R = [
  { k: 'guitar', app: 'OPT', n: 'Guitar amp', goal: 'mass', d: 'The lightest transformer that passes 70 Hz to 10 kHz (−3 dB) at 85 % efficiency or better.', lim: () => [['fL', '<=', 70], ['fH', '>=', 10], ['eff', '>=', 85]] },
  { k: 'hifi', app: 'OPT', n: 'Hi-fi bandwidth', goal: 'mass', d: 'The lightest transformer that passes 20 Hz to 40 kHz (−3 dB) with no more than 1 dB of peaking.', lim: () => [['fL', '<=', 20], ['fH', '>=', 40], ['peak', '<=', 1]] },
  { k: 'eff', app: 'OPT', n: '92 % efficiency', goal: 'mass', d: 'The lightest transformer with 92 % efficiency or better.', lim: () => [['eff', '>=', 92]] },
  { k: 'thd', app: 'OPT', n: 'Low distortion', goal: 'thdP', d: 'The lowest THD at full power, weighing at most 1.5 times the design in view, at 85 % efficiency or better.', lim: r => [['mass', '<=', optNow(r, 'mass', 1.5)], ['eff', '>=', 85]] },
  { k: 'small', app: 'OPT', n: 'Smallest box', goal: 'vol', d: 'The smallest outside volume with 85 % efficiency or better.', lim: () => [['eff', '>=', 85]] },
  { k: 'light', app: 'PT', n: 'Lightest', goal: 'mass', d: 'The lightest transformer with 85 % efficiency or better and 10 % regulation or better.', lim: () => [['eff', '>=', 85], ['reg', '<=', 10]] },
  { k: 'stiff', app: 'PT', n: 'Stiff supply', goal: 'reg', d: 'The lowest regulation, weighing at most 1.5 times the design in view.', lim: r => [['mass', '<=', optNow(r, 'mass', 1.5)]] },
  { k: 'cool', app: 'PT', n: 'Cool running', goal: 'dT', d: 'The lowest temperature rise, weighing at most 1.5 times the design in view.', lim: r => [['mass', '<=', optNow(r, 'mass', 1.5)]] },
  { k: 'ptsmall', app: 'PT', n: 'Smallest box', goal: 'vol', d: 'The smallest outside volume with 85 % efficiency or better.', lim: () => [['eff', '>=', 85]] }
];
const optRecipes = () => OPT_R.filter(x => x.app === S.app);
const optSig = o => JSON.stringify([optMetrics().filter(m => o.lim[m.k].on).map(m => [m.k, o.lim[m.k].op, +o.lim[m.k].v]), o.goal, o.dir]);
const optActive = () => { const o = S.opt; return o.rec && o.recSig === optSig(o) ? optRecipes().find(x => x.k === o.rec) : null; };
function optRecipe(k) {
  const x = optRecipes().find(q => q.k === k); if (!x || optBusy) return;
  const o = ensureOpt(lastDesign), set = x.lim(lastDesign).filter(l => l[2] != null);
  if (!optActive()) o.own = { app: S.app, v: JSON.stringify([o.lim, o.goal, o.dir]) };   // what you had typed, so it can be put back
  optMetrics().forEach(m => o.lim[m.k].on = false);
  set.forEach(([m, op, v]) => o.lim[m] = { on: true, op, v });
  o.goal = x.goal; o.dir = 'min'; o.rec = k; o.recSig = optSig(o);
  renderOpt(lastDesign); save(); optRun();
  const b = document.querySelector(`[data-orec="${k}"]`); if (b) { b.focus({ preventScroll: true }); }
}
function optOwn() {
  const o = S.opt; if (!o.own || o.own.app !== S.app || optBusy) return;
  [o.lim, o.goal, o.dir] = JSON.parse(o.own.v); delete o.own; delete o.rec; delete o.recSig; renderOpt(lastDesign); save();
}
const optRecipeNote = () => { const x = optActive(); return x ? x.d : 'A recipe fills in the limits and the goal below and runs the search. What the search may change stays as you set it.'; };
function recipeHTML() {
  const act = optActive(), o = S.opt;
  return `<div class="orec" role="group" aria-label="Recipes"><h3>Recipes</h3><div class="row">${optRecipes().map(x => `<button class="btn" data-orec="${x.k}" aria-pressed="${act === x}" ${optBusy ? 'disabled' : ''}>${x.n}</button>`).join('')}` +
    `<button class="btn" id="oOwn" ${act && o.own && o.own.app === S.app ? '' : 'hidden'}>Back to my own limits</button></div><p class="note" id="oRecNote">${optRecipeNote()}</p>` +
    `<div class="row orun" id="oRecRun" ${act && (optBusy || optRes) ? '' : 'hidden'}><button class="btn" id="oSee" ${optBusy ? 'hidden' : ''}>See the results</button><button class="btn" id="oStopR" ${optBusy ? '' : 'hidden'}>Stop</button><span class="note" id="oRecProg" role="status"></span></div></div>`;
}
function recipeRefresh() {
  const act = optActive(), o = S.opt;
  document.querySelectorAll('[data-orec]').forEach(b => { b.setAttribute('aria-pressed', !!act && act.k === b.dataset.orec); b.disabled = optBusy; });
  const own = $('#oOwn'); if (own) { own.hidden = !(act && o.own && o.own.app === S.app); own.disabled = optBusy; }
  const run = $('#oRecRun'); if (run) { run.hidden = !(act && (optBusy || optRes)); $('#oSee').hidden = optBusy; $('#oStopR').hidden = !optBusy; if (!optBusy) $('#oRecProg').textContent = ''; }
  const n = $('#oRecNote'); if (n) { const t = TR(optRecipeNote()); if (n.textContent !== t) n.textContent = t; }
}
const optLow = n => /^.[A-Z0-9]/.test(n) ? n : n[0].toLowerCase() + n.slice(1);
const optMetrics = () => OPT_M.filter(m => !m.app || m.app === S.app);
const optFmt = (m, v) => v == null || Number.isNaN(v) ? '—' : v === Infinity ? TR('saturates') : m.k === 'fL' && v < 1 ? '< 1' : m.k === 'fH' && v >= 2000 ? '> 2000' : v >= 1e5 ? v.toExponential(2) : fx(v, v >= 100 ? 0 : m.d);
const optU = (m, v) => optFmt(m, v) + (m.u && v !== Infinity && v != null ? ' ' + m.u : '');
const optMet = (op, v, need) => op === '>=' ? v >= need * (1 - 1e-9) : v <= need * (1 + 1e-9);
const optOver = (op, v, need) => optMet(op, v, need) ? 0 : !isFinite(v) ? 10 : Math.abs(v - need) / Math.max(Math.abs(need), 1e-9);
function optVal(m, r, s) { try { return m.get(r, s); } catch (e) { return NaN; } }
function ensureOpt(r) {
  const o = S.opt || (S.opt = {});
  if (!o.lim) o.lim = {};
  if (!o.ax) o.ax = { mat: true, size: true, il: true, flux: true, J: true };
  optMetrics().forEach(m => { if (o.lim[m.k]) return; let cur = NaN; if (r && (!m.late || r.resp)) cur = optVal(m, r, S); let v = m.def(isFinite(cur) ? cur : 1, S); if (!isFinite(v)) v = 1; o.lim[m.k] = { on: !!m.on, op: m.op, v }; });
  if (!optMetrics().some(m => m.k === o.goal)) { o.goal = 'mass'; o.dir = 'min'; }
  if (o.dir !== 'max') o.dir = 'min';
  return o;
}
const optList = (txt, lo, hi) => [...new Set(String(txt).split(/[\s,;]+/).map(Number).filter(v => v >= lo && v <= hi))].sort((a, b) => a - b);
const optFluxDef = () => { const p = Math.round(+S.el.BacPct), top = +S.el.BpkPct || 100; return [Math.round(0.75 * p), p, Math.round(1.25 * p)].filter(v => v > 0 && v <= top).join(', '); };
const optJDef = () => [...new Set([2, +S.el.J || 2.5, 3.5])].sort((a, b) => a - b).join(', ');
// build orders to try: the primary parts in turn (and mirrored), the output windings kept together, alternating from the core outward
function ilVariants() {
  const cur = String(S.build).split(/[\s,;/]+/).filter(Boolean);
  const pri = S.W.filter(w => w.role === 'pri').map(w => w.id), out = S.W.filter(w => w.role === 'out').map(w => w.id), m = pri.length;
  const why = S.app !== 'OPT' ? 'output transformers only' : S.W.some(w => w.role !== 'pri' && w.role !== 'out') ? 'not with auxiliary windings: their place in the build matters' : !m || !out.length ? 'needs a primary and an output winding' : '';
  const list = [cur.join(', ')];
  if (!why) {
    const counts = m === 1 ? [1, 2, 3, 4] : m === 2 ? [2, 4, 6] : [m, 2 * m];
    counts.forEach(nP => {
      const orders = [Array.from({ length: nP }, (_, i) => pri[i % m])];
      if (m > 1 && nP >= 2 * m) orders.push(Array.from({ length: nP }, (_, i) => pri[Math.floor(i / m) % 2 ? m - 1 - i % m : i % m]));
      orders.forEach(seq => [nP - 1, nP, nP + 1].forEach(nS => {
        if (nS < 1) return; const b = [];
        if (nS > nP) b.push(...out);
        seq.forEach((p, i) => { b.push(p); const used = i + (nS > nP ? 1 : 0); if (used < nS) b.push(...out); });
        list.push(b.join(', '));
      }));
    });
  }
  const n = b => b.split(', ').length;
  return { why, list: [...new Set(list)].sort((a, b) => n(a) - n(b)) };
}
function coreSizes() {
  const sizes = [];
  if (S.core === 'EI') { for (const [name, a] of EI_SIZES) for (const k of tradeStacks()) sizes.push({ name, label: `${name} × ${+(k * a).toFixed(1)}`, a, S: +(k * a).toFixed(1) });
    if (!S.ei.custom && !sizes.some(c => Math.abs(c.a - S.ei.a) < 0.05 && Math.abs(c.S - S.ei.S) < 0.05)) sizes.push({ name: 'EI-' + Math.round(3 * S.ei.a), label: `EI-${Math.round(3 * S.ei.a)} × ${S.ei.S}`, a: S.ei.a, S: S.ei.S });
    sizes.sort((p, q) => p.a * p.S - q.a * q.S); }
  else { const t0 = S.tor, rID = t0.ID / t0.OD, rH = t0.HT / t0.OD; for (let OD = 50; OD <= 260; OD += 10) { const tor = { ...t0, OD, ID: Math.round(OD * rID), HT: Math.round(OD * rH) }; sizes.push({ name: OD + ' mm', label: `${OD}/${tor.ID} × ${tor.HT}`, tor }); } }
  return sizes;
}
const optCurCore = () => S.core === 'EI' ? { label: `${S.ei.custom ? 'custom EI' : 'EI-' + Math.round(3 * S.ei.a)} × ${S.ei.S}`, a: S.ei.a, S: S.ei.S, keep: true } : { label: `${S.tor.OD}/${S.tor.ID} × ${S.tor.HT}`, tor: { ...S.tor }, keep: true };
// what the search will walk through, from the ticked axes
function optSpace() {
  const o = S.opt, ax = o.ax, el = S.el;
  const mats = ax.mat ? tradeMatsFor().filter(k => !tradePick || tradePick.has(k)) : [S.matKey];
  const cores = ax.size ? coreSizes() : [optCurCore()];
  const il = ilVariants(), builds = ax.il && !il.why ? il.list : [String(S.build)];
  const manual = el.nMode === 'manual';
  let flux = ax.flux && !manual ? optList(o.flux === undefined || o.flux === '' ? optFluxDef() : o.flux, 1, +el.BpkPct || 100) : [];
  if (!flux.length) flux = [+el.BacPct];
  let J = ax.J && el.wireAuto ? optList(o.J === undefined || o.J === '' ? optJDef() : o.J, 0.3, 20) : [];
  if (!J.length) J = [+el.J];
  return { mats, cores, builds, flux, J, ilWhy: il.why, manual, n: mats.length * cores.length * builds.length * flux.length * J.length };
}
// one candidate design (without the response, which is added only where needed)
function optDesign(base, p) {
  const s = JSON.parse(base);
  if (p.mk !== s.matKey && MATERIALS[p.mk]) { s.mat = { ...MATERIALS[p.mk] }; s.matKey = p.mk; }
  if (!p.c.keep) { if (p.c.tor) s.tor = { ...p.c.tor }; else { s.ei.a = p.c.a; s.ei.S = p.c.S; s.ei.custom = false; } }
  s.build = p.build; s.el.BacPct = p.flux; s.el.J = p.J;
  let r; try { r = TX.design(s); } catch (e) { return null; }
  return r && !r.fatal ? { s, r } : null;
}
function optResp(d) { if (d.s.app === 'OPT' && !d.r.resp) { d.s._lite = true; try { d.r.resp = TX.respond(d.s, d.r); } catch (e) { d.r.resp = null; } } return d; }
// build rules every candidate must keep: window fill, peak flux, temperature rise
function buildCheck(s, r) {
  const fillL = (+s.el.fill || 85) / 100, dTm = +s.el.dTmax || 40;
  const fillX = r.geo.type === 'EI' ? r.b.build / (fillL * r.geo.w) : r.b.build / (0.35 * r.geo.ID);
  const why = [];
  if (fillX > 1) why.push({ x: fillX, k: 'fill', t: r.geo.type === 'EI' ? `the winding fills ${fx(100 * r.b.build / r.geo.w, 0)} % of the window (limit ${fx(fillL * 100, 0)} %)` : `the winding leaves a hole of ${fx(100 * (r.geo.ID - 2 * r.b.build) / r.geo.ID, 0)} % of the ID (minimum 30 %)` });
  if (r.Bpk > s.el.Bmax * 1.001) why.push({ x: r.Bpk / s.el.Bmax, k: 'B', t: `peak flux ${fx(r.Bpk, 2)} T is over ${fx(s.el.Bmax, 2)} T` });
  if (r.dT > dTm) why.push({ x: r.dT / dTm, k: 'dT', t: `ΔT ${fx(r.dT, 0)} °C is over ${fx(dTm, 0)} °C` });
  return why;
}
let optRes = null, optBusy = false, optStop = false, optPrev = null;
const OPT_KEEP = 12;
const optKey = () => { const { opt, zob, ...d } = S; const { Bac, Bmax, ...el } = d.el; return JSON.stringify({ ...d, el }); };
const optAsk = () => JSON.stringify([S.opt.lim, S.opt.goal, S.opt.dir, S.opt.ax, S.opt.flux, S.opt.J, tradePick ? [...tradePick].sort() : null]);
function optRun(done) {
  if (optBusy) return;
  const o = ensureOpt(lastDesign), M = optMetrics(), lim = M.filter(m => o.lim[m.k].on && isFinite(+o.lim[m.k].v)).map(m => ({ m, op: o.lim[m.k].op, v: +o.lim[m.k].v }));
  const goal = M.find(m => m.k === o.goal), sign = o.dir === 'max' ? -1 : 1, sp = optSpace();
  const baseS = JSON.parse(JSON.stringify(S)); delete baseS.opt; baseS._noResp = true; baseS._noWave = true;
  const base = JSON.stringify(baseS), appOPT = S.app === 'OPT';
  const lateNeeded = lim.some(l => l.m.late) || goal.late, needResp = appOPT && (lim.some(l => l.m.late && l.m.k !== 'thdS') || (goal.late && goal.k !== 'thdS'));
  const jobs = []; sp.mats.forEach(mk => sp.cores.forEach(c => jobs.push({ mk, c, lb: 0 })));
  // for the lightest or smallest, take the cores from the smallest up and stop once a bare core is already beyond the twelfth best
  const bounded = o.dir === 'min' && (goal.k === 'mass' || goal.k === 'vol');
  if (bounded) { jobs.forEach(j => { const s = JSON.parse(base); if (MATERIALS[j.mk] && j.mk !== s.matKey) { s.mat = { ...MATERIALS[j.mk] }; s.matKey = j.mk; } if (!j.c.keep) { if (j.c.tor) s.tor = { ...j.c.tor }; else { s.ei.a = j.c.a; s.ei.S = j.c.S; s.ei.custom = false; } }
      try { const g = TX.geometry(s); j.lb = goal.k === 'mass' ? g.vol * s.mat.dens : boxOf({ geo: g, b: { build: 0 } }).vol; } catch (e) { j.lb = 0; } }); jobs.sort((a, b) => a.lb - b.lb); }
  const pass = new Map(), near = new Map(), stat = lim.map(l => ({ met: 0, n: 0, best: null }));
  let tried = 0, fits = 0, nPass = 0, ji = 0, cut = false;
  const note = (map, key, rec, better) => { const old = map.get(key); if (!old || better(rec, old)) map.set(key, rec); };
  const byGoal = (a, b) => sign * (a.g - b.g) || a.mass - b.mass, byScore = (a, b) => a.score - b.score || a.mass - b.mass;
  // score a candidate against the limits; `late` figures are looked at only when asked
  function judge(d, why, withLate) {
    const vals = {}, miss = why.map(w => ({ t: w.t })); let score = why.reduce((a, w) => a + (w.x - 1) + 0.05, 0);
    lim.forEach((l, i) => { if (l.m.late && !withLate) return; const v = optVal(l.m, d.r, d.s); vals[l.m.k] = v; const over = Number.isNaN(v) ? 10 : optOver(l.op, v, l.v);
      if (over > 0) { score += over + 0.05; miss.push({ k: l.m.k, v, op: l.op, need: l.v }); } });
    return { vals, miss, score };
  }
  const tally = (d, withLate) => lim.forEach((l, i) => { if (!!l.m.late !== withLate) return; const v = optVal(l.m, d.r, d.s); if (Number.isNaN(v)) return; const q = stat[i]; q.n++; if (optMet(l.op, v, l.v)) q.met++; if (q.best == null || (l.op === '>=' ? v > q.best : v < q.best)) q.best = v; });
  function* walk() {
    for (ji = 0; ji < jobs.length; ji++) {
      const j = jobs[ji];
      if (bounded && pass.size >= OPT_KEEP) { const w = [...pass.values()].sort(byGoal)[OPT_KEEP - 1]; if (j.lb > w.g) { cut = true; return; } }
      for (const flux of sp.flux) for (const J of sp.J) for (let vi = 0; vi < sp.builds.length; vi++) {
        const p = { mk: j.mk, c: j.c, flux, J, build: sp.builds[vi] }, d = optDesign(base, p); tried++; yield;
        if (!d) { if (!vi) break; continue; }
        const why = buildCheck(d.s, d.r);
        // more sections only add insulation: if the leanest build overfills the window, or the flux is over, the others will too
        const hopeless = !vi && why.some(w => w.k === 'B' || (w.k === 'fill' && w.x > 1.1) || (w.k === 'dT' && w.x > 1.3));
        const key = j.c.label + '|' + j.mk, mass = d.r.massFe + d.r.massCu;
        if (!why.length) { fits++; tally(d, false); }
        let q = judge(d, why, false);
        if (!why.length && !q.miss.length) {
          if (needResp) optResp(d);
          if (lateNeeded) { tally(d, true); q = judge(d, why, true); }
          if (!q.miss.length) { const g = optVal(goal, appOPT && goal.late ? optResp(d).r : d.r, d.s); if (!Number.isNaN(g)) { nPass++; note(pass, key, { ...p, g, mass, score: 0 }, (a, b) => byGoal(a, b) < 0); } }
        }
        if (q.miss.length && !pass.size) note(near, key, { ...p, mass, score: q.score }, (a, b) => byScore(a, b) < 0);
        if (hopeless) break;
      }
    }
  }
  const it = walk(); optBusy = true; optStop = false; optRes = null; optShow();
  const key = optKey(), ask = optAsk(), t00 = performance.now();
  const finish = () => {
    const full = (p) => { const d = optDesign(base, p); if (!d) return null; optResp(d); const q = judge(d, buildCheck(d.s, d.r), true); const vals = {}; M.forEach(m => vals[m.k] = optVal(m, d.r, d.s)); return { ...p, vals, miss: q.miss, score: q.score, N: d.r.Np, g: vals[goal.k], mass: d.r.massFe + d.r.massCu }; };
    const top = [...pass.values()].sort(byGoal).slice(0, OPT_KEEP).map(full).filter(Boolean);
    const miss = top.length ? [] : [...near.values()].sort(byScore).slice(0, 40).map(full).filter(Boolean).sort(byScore).slice(0, 8);
    optRes = { key, ask, top, miss, lim: lim.map((l, i) => ({ k: l.m.k, op: l.op, v: l.v, ...stat[i] })), goal: goal.k, dir: o.dir, tried, fits, nPass, cut, stopped: optStop, secs: (performance.now() - t00) / 1000, core: S.core, app: S.app, varied: { il: sp.builds.length > 1, flux: sp.flux.length > 1, J: sp.J.length > 1 } };
    optBusy = false; optShow(); if (done) done();
  };
  const step = () => {
    const t0 = performance.now(); let end = false;
    while (!end && !optStop && performance.now() - t0 < 40) end = it.next().done;
    if (S.app !== baseS.app || S.core !== baseS.core || S.topo !== baseS.topo) { optBusy = false; optShow(); return; }   // the design in view changed: drop the search
    const m = $('#optMsg'); if (m) m.textContent = `Searching… core ${Math.min(ji + 1, jobs.length)} of ${jobs.length}, ${tried} designs tried, ${nPass} meet the limits.`;
    const rp = $('#oRecProg'); if (rp && m) rp.textContent = m.textContent;
    if (end || optStop) return finish();
    setTimeout(step, 0);
  };
  setTimeout(step, 0);
}
// a miss is kept as figures, and worded when shown, so it follows the language
const optMissText = (x, M) => { if (x.t) return TR(x.t); const m = M.find(q => q.k === x.k); return `${TR(m.n)} ${optU(m, x.v)} (${TR('needs')} ${x.op === '>=' ? '≥' : '≤'} ${x.need}${m.u ? ' ' + m.u : ''})`; };
const optSay = (...parts) => parts.filter(Boolean).map(t => TR(t)).join(' ');
function optResultsHTML() {
  const R = optRes; if (!R || R.core !== S.core || R.app !== S.app) return '';
  const M = optMetrics(), by = k => M.find(m => m.k === k), goal = by(R.goal);
  const stale = R.key !== optKey() || R.ask !== optAsk();
  const cols = [...new Set([R.goal, ...R.lim.map(l => l.k), 'mass', 'eff', 'dT', ...(S.app === 'OPT' ? ['fL', 'fH'] : [])])].map(by).filter(Boolean);
  const list = R.top.length ? R.top : R.miss, none = !R.top.length;
  const head = ['', 'Core × stack (mm)', 'Material', ...(S.app === 'OPT' ? ['Build order, core outward'] : []), 'B %', 'J A/mm²', 'Turns', ...(none ? ['What it misses'] : []), ...cols.map(m => `<span data-noi18n>${TR(m.n)}${m.u ? ' (' + m.u + ')' : ''}</span>`)];
  const rows = list.map((p, i) => [`<button class="btn" data-ouse="${i}">Use</button>`, `<b data-noi18n>${esc(p.c.label)}</b>`, esc(MAT_SHORT[p.mk] || p.mk), ...(S.app === 'OPT' ? [`<span class="obuild" data-noi18n>${esc(p.build)}</span>`] : []), fx(p.flux, 0), String(p.J), String(p.N),
    ...(none ? [`<span class="omiss" data-noi18n>${p.miss.map(x => esc(optMissText(x, M))).join('<br>')}</span>`] : []),
    ...cols.map(m => { const l = R.lim.find(x => x.k === m.k), v = p.vals[m.k], ok = !l || optMet(l.op, v, l.v); return `${m.k === R.goal ? '<b>' : ''}${ok ? '' : '✗ '}${optFmt(m, v)}${m.k === R.goal ? '</b>' : ''}`; })]);
  const lims = R.lim.length ? tbl(['Limit', 'Met by', 'Best seen'], R.lim.map(l => { const m = by(l.k); return [`<span data-noi18n>${esc(TR(m.n))} ${l.op === '>=' ? '≥' : '≤'} ${l.v}${m.u ? ' ' + m.u : ''}</span>`, l.n ? `${l.met} of ${l.n} checked` : 'not reached', l.best == null ? '—' : optU(m, l.best)]; })).replace('class="res"', 'class="res olims"') : '';
  const sum = R.top.length
    ? `${optSay(`${R.nPass} designs meet every ticked limit. One row per core and material, best first:`)} ${esc(TR(goal.n))}, ${TR(R.dir === 'max' ? 'highest first' : 'lowest first')}.`
    : optSay(R.fits ? 'No design meets every ticked limit at once. These come closest; each lists what it misses. Relax a limit, or widen what may change.' : 'No design tried fits the window and stays within the flux and temperature limits. Tick more materials or core sizes, or lower the flux percentages.');
  return (stale ? '<p class="note"><b>Settings or limits changed since this search; run it again.</b></p>' : '') +
    `<p class="osum" role="status" data-noi18n>${sum}</p><p class="note" data-noi18n>${optSay(`${R.tried} designs tried in ${fx(R.secs, 1)} s, ${R.fits} of them fit.`, R.cut ? 'The search stopped early: every core left is already too big to enter the list.' : '', R.stopped ? 'Stopped by you before the end.' : '')}</p>` +
    (rows.length ? tbl(head, rows).replace('class="res"', 'class="res trade ores"') : '') +
    lims + (R.lim.some(l => by(l.k).late) ? '<p class="note">Response and distortion figures are worked out only for designs that already pass the other limits.</p>' : '');
}
function optCurHTML(m) {
  const r = lastDesign, l = S.opt.lim[m.k]; if (!r || (m.late && S.app === 'OPT' && !r.resp)) return '—';
  const v = optVal(m, r, S), ok = !l.on || optMet(l.op, v, +l.v);
  return `${optU(m, v)}${l.on ? ok ? ' <span class="ook">✓<span class="vh"> meets</span></span>' : ' <span class="obad">✗<span class="vh"> misses</span></span>' : ''}`;
}
function optCountText() { const sp = optSpace(); return `Up to ${sp.n} designs: ${sp.mats.length} materials × ${sp.cores.length} cores × ${sp.builds.length} build orders × ${sp.flux.length} flux values × ${sp.J.length} current densities.`; }
function combinedHTML(r) {
  const o = ensureOpt(r), el = S.el, M = optMetrics(), sp = optSpace();
  const rows = M.map(m => { const l = o.lim[m.k]; return `<tr class="${l.on ? '' : 'off'}"><td><label class="chk"><input type="checkbox" data-olim="${m.k}" ${l.on ? 'checked' : ''}><span>${m.n}</span></label></td>` +
    `<td><select data-oop="${m.k}" aria-label="${m.n}: at least or at most"><option value="<=" ${l.op === '<=' ? 'selected' : ''}>≤ at most</option><option value=">=" ${l.op === '>=' ? 'selected' : ''}>≥ at least</option></select></td>` +
    `<td class="ov"><input data-ov="${m.k}" inputmode="decimal" autocomplete="off" value="${esc(l.v)}" aria-label="${m.n}: limit"><span class="ou">${m.u}</span></td>` +
    `<td class="num"><span class="onow">now </span><span data-ocur="${m.k}">${optCurHTML(m)}</span></td></tr>`; }).join('');
  const goal = `<div class="row ogoal"><label>Among the designs that meet every ticked limit, prefer the <select id="oDir"><option value="min" ${o.dir === 'min' ? 'selected' : ''}>lowest</option><option value="max" ${o.dir === 'max' ? 'selected' : ''}>highest</option></select></label><select id="oGoal" aria-label="Figure to optimise">${M.map(m => `<option value="${m.k}" ${o.goal === m.k ? 'selected' : ''}>${m.n}</option>`).join('')}</select></div>`;
  const axis = (k, label, extra = '', dis = '') => `<div class="oax"><label class="chk"><input type="checkbox" data-oax="${k}" ${o.ax[k] && !dis ? 'checked' : ''} ${dis ? 'disabled' : ''}><span>${label}</span></label>${extra}${dis ? `<span class="note">${dis}</span>` : ''}</div>`;
  const space = `<div class="ospace" role="group" aria-label="What the search may change"><h3>What the search may change</h3>` +
    axis('mat', 'Core material', '<span class="note">the materials ticked in Core search above</span>') +
    axis('size', 'Core size and stack', S.core === 'EI' ? `<span class="note" data-noi18n>${TR('standard EI sizes × stacks')} ${tradeStacks().join(', ')}</span>` : '<span class="note">toroid sizes 50 to 260 mm</span>') +
    (S.app === 'OPT' ? axis('il', 'Interleaving', sp.ilWhy ? '' : `<span class="note">${ilVariants().list.length} build orders</span>`, sp.ilWhy) : '') +
    axis('flux', 'Flux density', `<input data-otxt="flux" aria-label="Flux values, percent of B_lim" value="${esc(o.flux === undefined || o.flux === '' ? optFluxDef() : o.flux)}" autocomplete="off"><span class="note">${S.app === 'OPT' ? 'B_ac' : 'B peak'}, % of B_lim</span>`, sp.manual ? 'turns are typed by hand, so flux cannot vary' : '') +
    axis('J', 'Current density', `<input data-otxt="J" aria-label="Current density values, A per square millimetre" value="${esc(o.J === undefined || o.J === '' ? optJDef() : o.J)}" autocomplete="off"><span class="note">A/mm²</span>`, el.wireAuto ? '' : 'wire sizes are typed by hand') + `</div>`;
  return `<p class="note">Tick what the design must meet, choose what to aim for, and run one search over every combination. Every design must also fit the window (${el.fill} % fill) and stay within the peak flux and ΔT limits (${el.dTmax} °C).</p>` +
    recipeHTML() + `<div class="scroll"><table class="res olim"><tr><th>Must meet</th><th>Direction</th><th>Limit</th><th>This design</th></tr>${rows}</table></div>` + goal + space +
    `<div class="row" style="padding:10px 0 0"><button class="btn pri" id="oRun">Run combined search</button><button class="btn" id="oStop" hidden>Stop</button>${optPrev && optPrev.core === S.core && optPrev.app === S.app ? '<button class="btn" id="oUndo">Restore the design from before Use</button>' : ''}<span class="note" id="optMsg">${optCountText()}</span></div><div id="optBox">${optResultsHTML()}</div>`;
}
function optShow() {
  const box = $('#optBox'); if (box) box.innerHTML = optResultsHTML();
  const run = $('#oRun'), stop = $('#oStop'); if (run) run.disabled = optBusy; if (stop) stop.hidden = !optBusy;
  const m = $('#optMsg'); if (m && !optBusy) m.textContent = optCountText();
  recipeRefresh();
}
function renderOpt(r) {
  const el = $('#grpOpt'); if (!el) return;
  el.innerHTML = card('Core search', coreSearchHTML(r)) + card('Combined search', combinedHTML(r));
  if (optBusy) optShow();
}
function optUse(i) {
  const p = optRes && (optRes.top.length ? optRes.top : optRes.miss)[i]; if (!p) return;
  optPrev = { app: S.app, core: S.core, v: JSON.stringify({ matKey: S.matKey, mat: S.mat, ei: S.ei, tor: S.tor, build: S.build, flux: S.el.BacPct, J: S.el.J }) };
  const fresh = optRes.key === optKey();
  if (p.mk !== S.matKey) setMaterial(p.mk);
  if (!p.c.keep) { if (S.core === 'EI') { S.ei.a = p.c.a; S.ei.S = p.c.S; S.ei.custom = false; } else S.tor = { ...p.c.tor }; }
  S.build = p.build; S.el.BacPct = p.flux; if (S.el.wireAuto) S.el.J = p.J; syncLimits();
  if (fresh) optRes.key = optKey();
  renderInputs(); compute();
  const m = $('#optMsg'); if (m) m.innerHTML = `<span data-noi18n>${esc(TR('Now showing this design:'))} ${esc(p.c.label)}, ${esc(TR(MAT_SHORT[p.mk] || p.mk))}.</span>`;
}
function optUndo() {
  if (!optPrev || optPrev.core !== S.core || optPrev.app !== S.app) return; const v = JSON.parse(optPrev.v);
  S.matKey = v.matKey; S.mat = v.mat; S.ei = v.ei; S.tor = v.tor; S.build = v.build; S.el.BacPct = v.flux; S.el.J = v.J; syncLimits(); optPrev = null; renderInputs(); compute();
}
function optRefresh() {   // limits and axes edited: keep the fields (and the focus), refresh what depends on them
  optMetrics().forEach(m => { const c = document.querySelector(`[data-ocur="${m.k}"]`); if (c) { c.innerHTML = optCurHTML(m); const tr = c.closest('tr'); if (tr) tr.classList.toggle('off', !S.opt.lim[m.k].on); } });
  optShow(); save();
}
$('#grpOpt').addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.ov) { const n = parseFloat(String(t.value).replace(',', '.')); S.opt.lim[d.ov].v = isFinite(n) ? n : ''; optRefresh(); }
  else if (d.otxt) { S.opt[d.otxt] = t.value; optRefresh(); }
});
$('#grpOpt').addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.olim) S.opt.lim[d.olim].on = t.checked;
  else if (d.oop) S.opt.lim[d.oop].op = t.value;
  else if (d.oax) S.opt.ax[d.oax] = t.checked;
  else if (t.id === 'oGoal') { S.opt.goal = t.value; const m = optMetrics().find(x => x.k === t.value); S.opt.dir = m && m.op === '>=' ? 'max' : 'min'; $('#oDir').value = S.opt.dir; }
  else if (t.id === 'oDir') S.opt.dir = t.value;
  else if (!d.tmat) return;
  optRefresh();
});
$('#grpOpt').addEventListener('click', e => {
  if (e.target.id === 'oRun') optRun();
  if (e.target.id === 'oStop' || e.target.id === 'oStopR') optStop = true;
  if (e.target.id === 'oSee') $('#oRun').closest('.row').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  if (e.target.id === 'oUndo') optUndo();
  if (e.target.id === 'oOwn') optOwn();
  const rec = e.target.closest && e.target.closest('[data-orec]'); if (rec) optRecipe(rec.dataset.orec);
  const u = e.target.closest && e.target.closest('[data-ouse]'); if (u) optUse(+u.dataset.ouse);
});
