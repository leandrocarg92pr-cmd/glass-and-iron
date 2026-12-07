// ---------- push-pull class AB design card (tube stage, Analysis tab): closed forms of the ideal straight-line model ----------
// R_B = Z_aa/4, α* = 2 I_q R_B / E_b, α = v̂/E_b, 0 ≤ α ≤ ᾱ = 1 − V_kn/E_b. Same model as TUBE.ideal.
const CLASSAB = (() => {
  const fAlpha = l => Math.SQRT2 / Math.PI * Math.sqrt(1 + Math.sqrt(Math.max(0, 1 - (Math.PI * l) ** 2)));   // α′, the local maximum of D (λ ≤ 1/π)
  const f = l => Math.asin(Math.PI * l) / Math.PI + (1 + Math.sqrt(1 - (Math.PI * l) ** 2)) / (Math.PI * Math.PI * l);   // D(α′) / B I_q
  const bis = (g, lo, hi) => { const s = g(lo) > 0; for (let i = 0; i < 100; i++) { const m = 0.5 * (lo + hi); if ((g(m) > 0) === s) lo = m; else hi = m; } return 0.5 * (lo + hi); };
  const lambdaStar = bis(l => f(l) - 1, 0.05, 1 / Math.PI - 1e-12);
  // plate dissipation per tube
  function D(a, B, Iq, RL) {
    const l = 2 * Iq * RL / B;
    if (!(l > 0)) return B * B / RL * (a / Math.PI - a * a / 4);
    if (a <= l) return B * Iq * (1 - a * a / (2 * l));
    return B * Iq * (2 / Math.PI * Math.asin(l / a) + 2 / (Math.PI * l) * Math.sqrt(a * a - l * l) - a * a / (2 * l));
  }
  const Pout = (a, B, RL) => a * a * B * B / (2 * RL);
  const eta = (a, B, Iq, RL) => { const p = Pout(a, B, RL); return p > 0 ? p / (2 * D(a, B, Iq, RL) + p) : 0; };
  function analyse(B, Iq, Raa, Vs) {
    const RL = Raa / 4, lambda = 2 * Iq * RL / B, abar = 1 - Vs / B;
    const aLoc = lambda <= 1 / Math.PI ? fAlpha(lambda) : null;
    // worst case within 0…ᾱ: idle, unless the local maximum (or the end of the range on the way up to it) is higher
    let worst = { a: 0, D: D(0, B, Iq, RL) };
    if (lambda < lambdaStar) { const a = Math.min(fAlpha(lambda), abar), d = D(a, B, Iq, RL); if (d > worst.D) worst = { a, D: d }; }
    const share = Math.min(1, lambda / abar);
    return { RL, lambda, abar, aLoc, worst, shareSig: share, sharePow: share * share };
  }
  // design for idle dissipation γW and worst-case dissipation ρW per tube, knee point (V_s, I_s), rated dissipation W
  function design(Vs, Is, W, g, r) {
    if (![Vs, Is, W, g, r].every(isFinite) || !(Vs >= 0 && Is > 0 && W > 0 && g > 0 && r > 0)) return { err: 'values' };
    if (!(r > g)) return { err: 'order' };
    const lambda = bis(l => f(l) - r / g, 1e-9, lambdaStar), disc = 1 - 2 * lambda * Vs * Is / (g * W);
    if (disc < 0) return { err: 'complex' };
    const B = g * W / (lambda * Is) * (1 + Math.sqrt(disc)), Iq = g * W / B, RL = (B - Vs) / Is, abar = 1 - Vs / B, aLoc = fAlpha(lambda);
    if (!(RL > 0) || aLoc > abar) return { err: 'full', lambda, aLoc, abar };
    return { lambda, aLoc, abar, B, Iq, Raa: 4 * RL, RL, Dw: D(aLoc, B, Iq, RL), Pmax: Pout(abar, B, RL) };
  }
  return { D, Pout, eta, f, fAlpha, lambdaStar, analyse, design };
})();
window.CLASSAB = CLASSAB;
const AB_LEAD = "This card analyses a push-pull output stage with a sine drive. Each tube is replaced by straight lines, which gives output power, plate dissipation and efficiency at every drive level in closed form, and shows where class A ends and where the tubes run hottest. The full tube model is plotted beside it. At the bottom, it works backwards: from the dissipation you want at idle and at the worst drive, it finds B+, I_q and Z_aa.";
const AB_DEFS = [["E_b", "Supply from plate to cathode: B+ less the cathode voltage."], ["R_B", "Load that one tube drives when the other is cut off: Z_aa / 4."], ["V_kn, I_kn", "Knee: the lowest plate voltage the swing reaches, and the plate current there."], ["α", "Drive level: the peak voltage swing of one half primary divided by E_b. Zero at idle."], ["ᾱ", "Full drive, 1 − V_kn / E_b: the swing has reached the knee."], ["α*", "Where class A ends, 2 I_q R_B / E_b: above this α one tube cuts off for part of the cycle. Small α* is close to class B; α* of ᾱ or more is class A all the way."], ["α′", "Drive at which the dissipation passes through a second maximum. It exists for α* up to 0.318 and is above the idle value only for α* below α*_crit = 0.2306."], ["P_D", "Average plate dissipation of one tube, in watts."], ["P_ref", "Reference dissipation per tube, in watts: normally the plate rating."], ["p_0", "Idle dissipation as a fraction of P_ref: P_D at idle = p_0 P_ref."], ["p_max", "Worst-case dissipation over all sine drive levels, as a fraction of P_ref: largest P_D = p_max P_ref."], ["P_out, η", "Output power of the pair, and plate efficiency P_out / (P_out + 2 P_D)."]];
const AB_VIEWS = [['both', 'Both'], ['ideal', 'Straight-line model'], ['full', 'Full simulation']];
const AB_ERR = {
  values: 'Give positive numbers for V_kn, I_kn, the rated dissipation and both fractions.',
  order: 'The worst-case fraction p_max must be larger than the idle fraction p_0.',
  complex: 'No real supply voltage: the knee takes too much. Lower V_kn or I_kn, or raise p_0 P_ref.',
  full: 'The local maximum of the dissipation would lie beyond full drive: the worst case is then at full drive, and this helper does not apply. Lower V_kn or raise p_max / p_0.'
};
const AB_FIELDS = [['Vs', 'Knee voltage V_kn (V)'], ['Is', 'Knee current I_kn (mA)'], ['W', 'Rated dissipation P_ref per tube (W)'], ['g', 'Idle dissipation / P_ref, p_0'], ['r', 'Worst-case dissipation / P_ref, p_max']];
function abState() { const t = S.tube; if (!t.ab || typeof t.ab !== 'object') t.ab = {}; const a = t.ab; ['Vs', 'Is', 'W'].forEach(k => { if (a[k] === undefined) a[k] = ''; }); if (!AB_VIEWS.some(v => v[0] === a.view)) a.view = 'both'; if (a.g === undefined) a.g = 0.6; if (a.r === undefined) a.r = 0.8; return a; }
// where the tube's V_g1k = 0 curve, in this connection, meets the class B load line: winding voltage v_t with i_eff = v_t / R_L
function abKnee(r) {
  const T = { ...r.P, Vk: r.Vk || 0 }, B = r.P.Vb - T.Vk, RL = r.P.Raa / 4, c = +T.c || 0;
  const h = vt => TUBE.state(T, vt, T.Vk + c * vt).ieff - vt / RL;
  let lo = 0, hi = B; if (!(h(lo) > 0)) return null;
  for (let i = 0; i < 60; i++) { const m = 0.5 * (lo + hi); if (h(m) > 0) lo = m; else hi = m; }
  return { Vs: B - lo, Is: lo / RL };
}
// the full simulation against drive, up to the grid-current onset; a bypassed cathode resistor shifts the bias with drive
function abSim(r) {
  const B0 = TUBE.prepBias(r.P), T = B0.T, B = r.P.Vb - (T.Vk || 0), mean = a => a.reduce((p, q) => p + q, 0) / a.length, ik = s => s.ip + s.ig2;
  const memo = new Map();
  const at = Vd => {
    if (memo.has(Vd)) return memo.get(Vd);
    let V = T.Vk || 0, s;
    if (B0.bm === 'cath' && Vd > 0) {
      const R = B0.Rk, n = B0.n, g0 = Math.max(1e-6, ik(TUBE.state({ ...T, Vk: T.Vk - 0.5 }, 0, 0)) - ik(TUBE.state({ ...T, Vk: T.Vk + 0.5 }, 0, 0)));
      for (let i = 0; i < 8; i++) { const q = TUBE.simulate({ ...T, Vk: V }, 0, Vd, 48), tgt = R * n * mean([...q.A, ...q.B].map(ik)), dV = (tgt - V) / (1 + R * n * g0); V = Math.max(0, V + dV); if (Math.abs(dV) < 0.005) break; }
    }
    s = TUBE.simulate({ ...T, Vk: V }, B0.bias, Vd, 96);
    const N = s.v.length; let re = 0, im = 0; s.v.forEach((v, i) => { re += 2 * v * Math.cos(2 * Math.PI * i / N); im += 2 * v * Math.sin(2 * Math.PI * i / N); });
    const h1 = 2 * Math.hypot(re, im) / N, P = h1 * h1 / 2 / r.P.Raa, D = mean(s.A.map(q => q.ip * q.vpk)), Ip = mean(s.A.map(q => q.ip));
    // efficiency from the plate supply alone (plate-to-cathode volts), like the straight-line model
    const o = { a: Math.max(...s.v.map(Math.abs)) / B, P, D, eta: P > 0 ? P / (2 * (r.P.Vb - V) * Ip) : 0 };
    memo.set(Vd, o); return o;
  };
  const sweep = Array.from({ length: 25 }, (_, i) => at(r.Vmax * i / 24)), top = sweep.at(-1);
  const atAlpha = a => {
    // the cut-off tube still passes a little current, so the simulation reaches its onset slightly short of the straight-line ᾱ
    if (a > top.a * 1.02) return null;
    if (a > top.a) return { ...top, atOnset: true };
    let lo = 0, hi = r.Vmax; for (let i = 0; i < 30; i++) { const m = 0.5 * (lo + hi); if (at(m).a < a) lo = m; else hi = m; }
    return at(0.5 * (lo + hi));
  };
  return { sweep, top, atAlpha };
}
let abMemo = null;
function abData() {
  const r = tubeRes; if (!r || !tubeOn() || r.P.topo !== 'PP') return null;   // a frame queued before the case left the tube stage
  const st = abState(), B = r.P.Vb - (r.Vk || 0), Iq = r.Iq ?? r.P.Iq, Raa = r.P.Raa;
  const key = JSON.stringify([r.P.model, r.P.Vb, r.P.Vs, Iq, Raa, r.P.x, r.P.c, r.P.bmode, r.P.Rk, r.P.Vz, r.P.kshare, r.Vk, st.Vs]);
  if (!abMemo || abMemo.key !== key) {
    const knee = abKnee(r), Vs = num0(st.Vs) ? +st.Vs : knee ? knee.Vs : NaN, ok = isFinite(Vs) && Vs >= 0 && Vs < B;
    const A = ok ? CLASSAB.analyse(B, Iq, Raa, Vs) : null, sim = abSim(r);
    let rows = [];
    if (A) {
      const lv = [1, 2, 3, 4, 5].map(k => ({ a: A.abar * k / 5, mark: ['ᾱ / 5', '2ᾱ / 5', '3ᾱ / 5', '4ᾱ / 5', 'ᾱ'][k - 1] }));
      if (A.lambda < A.abar) lv.push({ a: A.lambda, mark: 'α*' });
      if (A.aLoc != null && A.aLoc < A.abar) lv.push({ a: A.aLoc, mark: 'α′' });
      rows = lv.sort((p, q) => p.a - q.a).map(o => ({ ...o, s: sim.atAlpha(o.a) }));
    }
    abMemo = { key, B, Iq, Raa, RL: Raa / 4, Vs, knee, A, sim, rows };
  }
  const knee = abMemo.knee, IsUse = num0(st.Is) ? +st.Is / 1000 : knee ? knee.Is : NaN, W = num0(st.W) ? +st.W : r.P.model.Pa;
  const des = CLASSAB.design(abMemo.Vs, IsUse, W, st.g === '' ? NaN : +st.g, st.r === '' ? NaN : +st.r);
  return { ...abMemo, des, W, Is: IsUse, now: r.vpk / abMemo.B };
}
function abBodyHTML() {
  const st = abState(), fld = ([k, l]) => `<label>${l}<input data-ab="${k}" inputmode="decimal" autocomplete="off" value="${esc(String(st[k]))}"></label>`;
  const intro = `<details class="abintro" ${st.intro === false ? '' : 'open'}><summary>What this card does, and its symbols</summary><p>${AB_LEAD}</p><dl>${AB_DEFS.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join('')}</dl></details>`;
  const view = `<div class="abview"><span id="abViewL">Curves shown</span><div class="seg" role="group" aria-labelledby="abViewL">${AB_VIEWS.map(([k, l]) => `<button type="button" data-abview="${k}" aria-pressed="${st.view === k}">${l}</button>`).join('')}</div></div>`;
  return intro + `<h4 class="fgrp">Knee of the straight-line model</h4><div class="fields abf">${AB_FIELDS.slice(0, 2).map(fld).join('')}</div>` +
    `<p class="note">Blank: where the tube’s V_g1k = 0 curve, in this connection, meets the load line I = (E_b − v) / R_B with R_B = Z_aa / 4. E_b is the plate-to-cathode supply and α the peak swing of one half primary divided by E_b.</p>` +
    `<div id="abSum"></div>` + view + `<div class="fig tall"><canvas id="cAB" role="img" aria-label="Output power, plate dissipation and efficiency against drive"></canvas></div>` +
    legend([['--acc', 'Output power, both tubes (W)'], ['--c3', 'Plate dissipation per tube (W)'], ['--c4', 'Plate efficiency (%, right axis)'], ['--mute', 'Solid: straight-line model. Dashed: full simulation at the same α, up to the grid-current onset', 1]]) +
    `<div id="abTab"></div>` +
    `<h4 class="fgrp">Design from the dissipation</h4><div class="fields abf">${AB_FIELDS.slice(2).map(fld).join('')}</div>` +
    `<p class="note">Finds B+, I_q and Z_aa that give p_0 P_ref per tube at idle and p_max P_ref at the worst drive, with the load line through the knee (V_kn, I_kn). Blank P_ref: the plate rating of the tube.</p>` +
    `<div id="abDes"></div><div style="padding:6px 0"><button type="button" class="btn pri" id="abApply">Apply B+, I_q and Z_aa</button></div><p class="note" role="status" id="abSaid"></p>` +
    `<details><summary>How this is calculated</summary><p class="note">Each tube is a straight line: no current below cutoff, class A while both conduct, then one tube alone driving Z_aa / 4. With α* = 2 I_q R_B / E_b, the swing stays in class A up to α = α*. The output is α² E_b² / (2 R_B). The dissipation falls from E_b I_q while α ≤ α*; if α* is below α*_crit = 0.2306 it rises again to a maximum at α′ that exceeds the idle value. ᾱ = 1 − V_kn / E_b is the largest swing. Overdrive beyond ᾱ and grid current are not modelled. The formulas are in the manual, chapter 11.</p></details>`;
}
function abDraw() {
  const box = $('#abBox'); if (!box) return;
  const d = abData(); if (!d) return;
  const st = abState(), ph = { Vs: d.knee ? fx(d.knee.Vs, 1) : '', Is: d.knee ? fx(d.knee.Is * 1000, 0) : '', W: String(tubeRes.P.model.Pa) };
  box.querySelectorAll('[data-ab]').forEach(n => { const k = n.dataset.ab; if (ph[k] !== undefined) n.placeholder = ph[k]; if (document.activeElement !== n && n.value !== String(st[k])) n.value = st[k]; });
  const A = d.A, put = (id, h) => { const n = $(id); if (n && n._h !== h) { n._h = h; n.innerHTML = h; } };
  if (!A) { put('#abSum', '<p class="note">The knee voltage V_kn must be between 0 and the plate supply.</p>'); put('#abTab', ''); }
  else {
    const alone = A.lambda >= A.abar;
    put('#abSum', tbl(null, [['α* = 2 I_q R_B / E_b (end of class A)', fx(A.lambda, 4)], ['ᾱ = 1 − V_kn / E_b (full drive)', fx(A.abar, 4)],
      ['α′ (local maximum of the dissipation)', A.aLoc == null ? '—' : fx(A.aLoc, 4)], ['Worst plate dissipation per tube', fx(A.worst.D, 3) + ' W'], ['Where the worst case is', A.worst.a === 0 ? TR('at idle') : 'α = ' + fx(A.worst.a, 4)],
      ['Class-A share of the full swing, signal / power', alone ? '100 % / 100 %' : `${fx(100 * A.shareSig, 1)} % / ${fx(100 * A.sharePow, 1)} %`]]));
    const star = s => s.atOnset ? ' *' : '';
    const row = (name, a, s) => [name, fx(a, 4), fx(CLASSAB.Pout(a, d.B, d.RL), 3), s ? fx(s.P, 3) + star(s) : '—', fx(CLASSAB.D(a, d.B, d.Iq, d.RL), 3), s ? fx(s.D, 3) : '—', fx(100 * CLASSAB.eta(a, d.B, d.Iq, d.RL), 2), s ? fx(100 * s.eta, 2) : '—'];
    const rows = d.rows.map(o => row(o.mark, o.a, o.s));
    rows.push(row(TR('this drive'), d.now, d.sim.atAlpha(d.now)));
    const all = [...d.rows.map(o => o.s), d.sim.atAlpha(d.now)];
    put('#abTab', tbl(['Point', 'α', 'P_out ideal (W)', 'P_out full (W)', 'P_D ideal (W)', 'P_D full (W)', 'η ideal (%)', 'η full (%)'], rows) +
      (all.some(s => s && s.atOnset) ? `<p class="note">* The full simulation reaches the grid-current onset just short of this α; its values there are shown.</p>` : '') +
      (all.some(s => !s) ? '<p class="note">—: the full simulation reaches the grid-current onset well before this α.</p>' : '') +
      '<p class="note">The full output power is the fundamental: where the wave flattens it exceeds the sine value at the same peak.</p>');
  }
  const q = d.des;
  const vmax = TUBE.limitsFor(S.tube.model).Va;
  put('#abDes', q.err ? `<ul class="warns"><li>${AB_ERR[q.err]}</li></ul>` : (vmax && q.B > vmax ? '<ul class="warns"><li>This supply is above the plate voltage rating of the tube.</li></ul>' : '') + tbl(null, [['α*', fx(q.lambda, 5)], ['α′ / ᾱ', `${fx(q.aLoc, 4)} / ${fx(q.abar, 4)}`], ['Plate-to-cathode supply E_b', fx(q.B, 1) + ' V'], ['Idle current I_q, per tube', fx(q.Iq * 1000, 2) + ' mA'], ['Plate-to-plate load Z_aa', fx(q.Raa, 0) + ' Ω'], ['Worst plate dissipation per tube', fx(q.Dw, 3) + ' W'], ['Straight-line output at ᾱ', fx(q.Pmax, 2) + ' W']]));
  const b = $('#abApply'); if (b) b.disabled = !!q.err;
  chart('cAB', abPlot);
}
function abPlot(cv) {
  const d = abData(); if (!d || !d.A) { const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); return; }
  const A = d.A, view = abState().view, x = Array.from({ length: 201 }, (_, i) => A.abar * i / 200), sw = d.sim.sweep, xs = sw.map(o => o.a);
  const P = x.map(a => CLASSAB.Pout(a, d.B, d.RL)), D = x.map(a => CLASSAB.D(a, d.B, d.Iq, d.RL)), E = x.map(a => 100 * CLASSAB.eta(a, d.B, d.Iq, d.RL));
  const top = Math.max(...P, ...D, ...sw.map(o => o.P), ...sw.map(o => o.D));
  const marks = [['α*', A.lambda], ['α′', A.aLoc], ['ᾱ', A.abar]].filter(m => m[1] != null && m[1] <= A.abar * 1.0001);
  plot(cv, {
    x: { min: 0, max: Math.max(A.abar, d.sim.top.a) * 1.04, label: 'α = v̂ / E_b', cname: 'α', cfmt: v => fx(v, 3) }, y: { min: 0, max: top * 1.1, label: 'W' }, y2: { min: 0, max: 100, label: 'efficiency (%)' }, cursor: true,
    series: [...(view === 'full' ? [] : [{ x, y: P, c: '--acc', w: 2.5, name: 'P_out', unit: ' W' }, { x, y: D, c: '--c3', w: 2.5, name: 'D', unit: ' W' }, { x, y: E, c: '--c4', w: 2.5, axis: 'y2', name: 'η', unit: ' %' }]),
      ...(view === 'ideal' ? [] : [{ x: xs, y: sw.map(o => o.P), c: '--acc', w: 1.8, dash: 1, name: 'P_out full', unit: ' W' }, { x: xs, y: sw.map(o => o.D), c: '--c3', w: 1.8, dash: 1, name: 'P_D full', unit: ' W' }, { x: xs, y: sw.map(o => 100 * o.eta), c: '--c4', w: 1.8, dash: 1, axis: 'y2', name: 'η full', unit: ' %' }])],
    vl: marks.map(m => ({ x: m[1] })),
    over: (g, X, Y, Y2, b) => { g.font = '12px Geist, sans-serif'; g.fillStyle = css('--ink'); g.textAlign = 'left'; marks.forEach((m, i) => g.fillText(m[0], X(m[1]) + 3, b.y1 + 12 + 13 * (i % 2))); }
  });
}
function abApply() {
  const d = abData(); if (!d || d.des.err) return;
  const q = d.des, t = S.tube, say = s => { const n = $('#abSaid'); if (n) n.textContent = s; };
  const lim = k => sliders().find(s => s[0] === k), inside = (k, v) => { const s = lim(k); return !s || (v / s[5] >= s[2] - 1e-9 && v / s[5] <= s[3] + 1e-9); };
  const bm = t.bmode || 'fixed', old = { Vb: t.Vb, Vs: t.Vs, Iq: t.Iq, Raa: t.Raa, loadMode: t.loadMode, Rk: t.Rk, Vz: t.Vz };
  t.Iq = +q.Iq.toFixed(5); t.Raa = Math.round(q.Raa); t.loadMode = 'Raa'; if (bm === 'cath') t.Rk = ''; if (bm === 'zener') t.Vz = '';
  // with a cathode part the plates see B+ − V_k, so B+ = B + V_k at the new operating point
  setTube('Vb', +q.B.toFixed(1));
  if (bm !== 'fixed') for (let i = 0; i < 6; i++) setTube('Vb', +(q.B + TUBE.prepBias(tubeParams()).Vk).toFixed(1));
  if (!['Vb', 'Iq', 'Raa'].every(k => inside(k, t[k]))) { Object.assign(t, old); say('Not applied: B+, I_q or Z_aa falls outside the range of its slider. Change the inputs, or widen the range in Settings.'); return; }
  ['Vb', 'Iq', 'Raa', 'Vs'].forEach(syncSlider); quickTube(); save();
  say(tubeRes && TUBE.prepBias(tubeParams()).ok ? 'Applied to the tube stage.' : 'Applied, but this tube cannot reach that idle current.');
}
{ const rT = renderTube; renderTube = function () {
  rT();
  const rd = $('#tRead'); if (!rd || S.topo !== 'PP' || !tubeOn() || $('#abBox')) return;
  const host = rd.parentNode, box = document.createElement('div'); box.id = 'abBox'; box.style.cssText = 'margin-top:14px';
  box.innerHTML = card('Class AB design', abBodyHTML()); host.appendChild(box); abDraw();
};
  const uT = updateTubeView; updateTubeView = function () { uT(); onFrame('classab', abDraw); }; }
tubeBand.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.ab; if (!k) return;
  const raw = e.target.value.trim().replace(',', '.'), v = raw === '' ? '' : Number(raw), ok = raw === '' || (isFinite(v) && v >= 0);
  e.target.setAttribute('aria-invalid', String(!ok)); if (!ok) return;
  abState()[k] = v; const s = $('#abSaid'); if (s) s.textContent = ''; onFrame('classab', abDraw); save();
});
tubeBand.addEventListener('click', e => {
  if (e.target.closest('#abApply')) return abApply();
  const v = e.target.closest('[data-abview]');
  if (v) { abState().view = v.dataset.abview; document.querySelectorAll('[data-abview]').forEach(b => b.setAttribute('aria-pressed', String(b === v))); abDraw(); save(); return; }
  const s = e.target.closest('.abintro > summary');
  if (s) { abState().intro = !s.parentNode.open; save(); }   // the click comes before the details element flips
});
