
// ---------- Zobel network: a series R–C across the load or across the primary, against a resistive or a voice-coil load ----------
const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2], E24 = [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
function stdVal(v, ser) { if (!(v > 0)) return v; const d = Math.pow(10, Math.floor(Math.log10(v))); let best = null; for (const k of [...ser.map(x => x * d / 10), ...ser.map(x => x * d), ...ser.map(x => x * d * 10)]) if (best == null || Math.abs(Math.log(k / v)) < Math.abs(Math.log(best / v))) best = k; return +best.toPrecision(2); }
const ZOB_CU = { sec: 1e-6, pri: 1e-9 };   // the capacitor is typed in µF across the load, in nF across the primary
const zobRatio = q => { const ZL = q.DF * q.Zout; return { ZL, n2: q.RL / ZL }; };
// the textbook network for a voice coil: R = R_e and C = L_e / R_e², referred through the turns ratio on the primary side
function zobCoil(q, z, pos) { const k = pos === 'pri' ? zobRatio(q).n2 : 1, Le = z.Le * 1e-3; return { R: stdVal(k * z.Re, E24), C: stdVal(Le / (k * z.Re * z.Re) / ZOB_CU[pos], E12) }; }
function ensureZob(q) {
  const { ZL } = zobRatio(q); if (!S.zob || typeof S.zob !== 'object') S.zob = {};
  const z = S.zob; if (!['off', 'sec', 'pri'].includes(z.pos)) z.pos = 'off'; if (!['res', 'spk'].includes(z.load)) z.load = 'spk';
  if (!(+z.Re > 0)) z.Re = +(0.8 * ZL).toPrecision(2); if (!(+z.Le >= 0) || z.Le === '') z.Le = +(0.6 * ZL / 8).toPrecision(2);
  ['sec', 'pri'].forEach(p => { if (!z[p] || !(+z[p].R >= 0) || !(+z[p].C > 0)) z[p] = zobCoil(q, z, p); });
  return z;
}
const zobShown = () => S.app === 'OPT' && !!S.zob && (S.zob.pos === 'sec' || S.zob.pos === 'pri');
// the response with the chosen load, without and with the network
function zobRun(r, z, net) {
  const spk = z.load === 'spk' ? { Re: +z.Re, Le: z.Le * 1e-3 } : null;
  const zob = net ? { pos: net.pos, R: +net.R, C: net.C * ZOB_CU[net.pos] } : null;
  return TX.respond({ ...S, _lite: true, el: { ...S.el, spk, zob, zq: true } }, r);
}
const zobLabel = () => S.zob.load === 'spk' ? 'With speaker load and Zobel' : 'With Zobel network';
const zobNet = z => z.pos === 'off' ? null : { pos: z.pos, ...z[z.pos] };
let zobMemo = null;
function zobData(r) {
  const q = r.resp, z = ensureZob(q), k = JSON.stringify([z, S.el.kSrc]);
  if (zobMemo && zobMemo.r === r && zobMemo.k === k) return zobMemo.v;
  const base = zobRun(r, z, null), net = zobNet(z), w = net ? zobRun(r, z, net) : null;
  const v = { z, base, w, net }; zobMemo = { r, k, v }; return v;
}
const zi = (d, f) => d.fr.findIndex(x => x >= f * 0.999);
const zobPeak = d => d.peak;
// the lowest point from 1 kHz to 20 kHz, below the 1 kHz level
const zobDip = d => { const i = zi(d, 1000); return Math.min(...d.mag.slice(i).filter((v, k) => d.fr[i + k] <= 2e4)) - d.mag[i]; };
// R dissipation and C voltage for a sine at full power: the largest between 20 Hz and 20 kHz
function zobStress(r, d) {
  const { ZL } = zobRatio(r.resp), i1 = zi(d.w, 1000), C = d.net.C * ZOB_CU[d.net.pos], R = +d.net.R;
  const V1 = d.net.pos === 'sec' ? Math.sqrt(S.el.P * ZL) : r.Vp, sig = d.net.pos === 'sec' ? i => Math.pow(10, (d.w.mag[i] - d.w.mag[i1]) / 20) : i => d.w.vt[i] / d.w.vt[i1];
  let P = 0, fP = 0, Vc = 0, P1 = 0;
  d.w.fr.forEach((f, i) => { if (f < 20 || f > 20000) return; const V = V1 * sig(i), X = 1 / (2 * Math.PI * f * C), I = V / Math.hypot(R, X); if (I * I * R > P) { P = I * I * R; fP = f; } Vc = Math.max(Vc, I * X * Math.SQRT2); });
  { const V = V1, X = 1 / (2 * Math.PI * 1000 * C); P1 = V * V * R / (R * R + X * X); }
  return { P, fP, Vc, P1 };
}
// for a resistive load: the R and C that remove the high-frequency peak and keep the most bandwidth
function zobSearch(r, z, pos) {
  const base = zobRun(r, z, null); if (zobPeak(base) <= 0.1) return { none: true };
  const { ZL, n2 } = zobRatio(r.resp), R0 = pos === 'pri' ? ZL * n2 : ZL, f0 = base.fH || 5e4;
  let best = null;
  for (let i = 0; i <= 15; i++) for (let j = 0; j <= 18; j++) {
    const R = stdVal(R0 * Math.pow(10, -1.2 + 2 * i / 15), E24), f = f0 * Math.pow(10, -1 + 2.4 * j / 18), C = stdVal(1 / (2 * Math.PI * f * R) / ZOB_CU[pos], E12);
    const d = zobRun(r, z, { pos, R, C }), pk = zobPeak(d), fH = d.fH || 2e6, over = Math.max(0, pk - 0.2), score = over > 0 ? -1e9 - over : fH;
    if (!best || score > best.score) best = { score, R, C, pk, fH };
  }
  return best;
}
// with a speaker: R and C around the voice coil formula that keep the response within 0.2 dB above and 0.5 dB below the 1 kHz level (to 20 kHz),
// without pulling the load the tubes see (1 kHz to 20 kHz) under 60 % of its nominal value, and then with the most bandwidth;
// if no pair does, the pair with the smallest total excess over those limits (all in dB). Without the load floor the widest response is a network that shunts most of the output.
function zobSearchSpk(r, z, pos) {
  const c = zobCoil(r.resp, z, pos);
  if (zobPeak(zobRun(r, z, null)) <= 0.2) return { ...c, formula: true };
  const seen = new Set(); let best = null;
  const tryRC = (R, C) => {
    R = stdVal(R, E24); C = stdVal(C, E12); const k = R + '/' + C; if (seen.has(k)) return; seen.add(k);
    const d = zobRun(r, z, { pos, R, C }), pk = zobPeak(d), dip = zobDip(d), fH = d.fH || 2e6, low = Math.min(...d.zin.filter((v, i) => d.fr[i] >= 999 && d.fr[i] <= 2e4)), over = Math.max(0, pk - 0.2) + Math.max(0, -0.5 - dip) + Math.max(0, 20 * Math.log10(0.6 * r.resp.Raa_seen / low)), met = over < 0.005, score = met ? fH : -1e9 - over;   // 0.005 dB: what the table's two decimals hide
    if (!best || score > best.score) best = { score, R, C, pk, dip, fH, low: low / r.resp.Raa_seen, met };
  };
  tryRC(c.R, c.C);
  for (let i = 0; i <= 15; i++) for (let j = 0; j <= 20; j++) tryRC(c.R * Math.pow(10, -0.6 + 1.5 * i / 15), c.C * Math.pow(10, -1.4 + 2 * j / 20));
  const { R, C } = best;
  for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) tryRC(R * Math.pow(10, i / 40), C * Math.pow(10, j / 24));
  return best;
}
function zobCalc() {
  const r = lastDesign; if (!r || !r.resp) return; const z = ensureZob(r.resp);
  if (z.pos === 'off') z.pos = 'sec';
  let msg;
  if (z.load === 'spk') { const b = zobSearchSpk(r, z, z.pos); z[z.pos] = { R: b.R, C: b.C };
    msg = b.formula ? 'This response has no high-frequency peak with this speaker, so these are the voice coil formula values, which flatten the load the tubes see.' : b.met ? 'Searched with the speaker load: the widest response that stays within 0.2 dB above and 0.5 dB below the 1 kHz level up to 20 kHz and keeps the load the tubes see above 60 % of nominal.' : 'No single R and C meet all of: within 0.2 dB above and 0.5 dB below the 1 kHz level up to 20 kHz, and a load on the tubes above 60 % of nominal. These come closest; compare the other position.'; }
  else { const b = zobSearch(r, z, z.pos); if (b.none) msg = 'This response has no high-frequency peak, so with a resistive load it needs no Zobel network: switch it off, or choose the speaker load. Values are unchanged.'; else { z[z.pos] = { R: b.R, C: b.C }; msg = b.pk <= 0.2 ? 'Searched for the widest response with no more than 0.2 dB of peaking.' : 'No R and C found that bring the peaking under 0.2 dB; these give the least. The other position may damp it better.'; } }
  zobSaid = msg; save(); compute(); const btn = document.getElementById('zCalc'); if (btn) btn.focus({ preventScroll: true });
}
let zobSaid = '';
function zobOutHTML(r) {
  const d = zobData(r), f = v => v ? SI(v, 'Hz') : '> 2 MHz', lo = v => v ? SI(v, 'Hz') : '< 1 Hz', two = !!d.w;
  const col = fn => two ? [fn(d.base), fn(d.w)] : [fn(d.base)];
  const rows = [[TR('Low −3 dB'), ...col(x => lo(x.fL))], [TR('High −3 dB'), ...col(x => f(x.fH))], [TR('HF peaking above midband'), ...col(x => fx(zobPeak(x), 2) + ' dB')],
    ...[1000, 5000, 20000].map(fr => [`${TR('Load the tubes see at')} ${SI(fr, 'Hz')}`, ...col(x => SI(x.zin[zi(x, fr)], 'Ω'))])];
  let parts = '';
  if (two) { const st = zobStress(r, d); parts = tbl(null, [[TR('Resistor dissipation at full power, 1 kHz sine'), SI(st.P1, 'W')], [TR('Resistor dissipation, worst from 20 Hz to 20 kHz'), `${SI(st.P, 'W')} (${SI(st.fP, 'Hz')})`], [TR('Capacitor peak voltage, full-power sine'), fx(st.Vc, st.Vc < 100 ? 1 : 0) + ' V']]); }
  return tbl(['', ...(two ? ['Without network', 'With network'] : ['Without network'])], rows) + parts;
}
function zobHTML(r) {
  const d = zobData(r), z = d.z, seg = (label, attr, cur, opts) => `<div class="blk">${label}<div class="seg" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button type="button" ${attr}="${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</div></div>`;
  const fld = (k, label, u, v) => `<label class="zf"><b>${label}</b><span><input class="n" data-zv="${k}" inputmode="decimal" autocomplete="off" value="${esc(v)}"><i>${u}</i></span></label>`;
  const pos = z.pos, two = pos !== 'off';
  return `<p class="note" style="margin-top:0">A resistor and capacitor in series, across the load or across the primary. With a speaker it cancels the rise of the voice coil’s impedance; with any load it can damp a high-frequency peak.</p>` +
    `<div class="zrow">${seg('Network', 'data-zpos', pos, [['off', 'Off'], ['sec', 'Across the load'], ['pri', 'Across the primary']])}${seg('Load model', 'data-zload', z.load, [['res', 'Resistor'], ['spk', 'Speaker voice coil']])}</div>` +
    `<div class="zrow">${two ? fld(pos + '.R', 'Zobel resistor', 'Ω', z[pos].R) + fld(pos + '.C', 'Zobel capacitor', pos === 'sec' ? 'µF' : 'nF', z[pos].C) : ''}${z.load === 'spk' ? fld('Re', 'Voice coil resistance R_e', 'Ω', z.Re) + fld('Le', 'Voice coil inductance L_e', 'mH', z.Le) : ''}<button type="button" class="btn pri" id="zCalc">Calculate R and C</button></div>` +
    `<p class="note" role="status" id="zSaid">${zobSaid}</p>` +
    `<h4 class="fgrp">Response with this load</h4><div class="fig"><canvas id="cZ" role="img" aria-label="Frequency response without and with the Zobel network"></canvas></div>${legend(two ? [['--acc', 'With network'], ['--c3', 'Without network', 1]] : [['--c3', 'Without network']])}` +
    `<h4 class="fgrp">Load the tubes see</h4><div class="fig"><canvas id="cZi" role="img" aria-label="Impedance at the primary without and with the Zobel network"></canvas></div>${legend(two ? [['--acc', 'With network'], ['--c3', 'Without network', 1]] : [['--c3', 'Without network']])}` +
    `<div id="zOut">${zobOutHTML(r)}</div><p class="note">Curves are relative to the 1 kHz level without the network. The headline figures, diagnostics, optimization and SPICE export stay with the resistive load and no network. Pick a non-polarised capacitor rated well above the peak shown: clipping and an open speaker raise it.</p>`;
}
function zobCharts(r) {
  const F = () => ({ log: true, min: PL('respFmin', 1), max: PL('respFmax', 2e6), label: 'frequency (Hz)', cname: 'f', cfmt: v => SI(v, 'Hz') });
  chart('cZ', cv => { const d = zobData(r), b = d.base, ref = b.mag[zi(b, 1000)], rel = x => x.mag.map(m => m - ref), all = [...rel(b), ...(d.w ? rel(d.w) : [])].filter((v, i) => b.fr[i % b.fr.length] >= 200);
    plot(cv, { x: F(), y: { min: PL('respYmin', -15), max: PL('respYmax', Math.max(3, Math.ceil(Math.max(...all) + 1))), label: 'dB' }, cursor: true, hl: [{ y: -3 }],
      series: [{ x: b.fr, y: rel(b), c: '--c3', w: d.w ? 1.6 : 2.5, dash: d.w ? 1 : 0, name: 'Without network', unit: ' dB' }, ...(d.w ? [{ x: d.w.fr, y: rel(d.w), c: '--acc', w: 2.5, name: 'With network', unit: ' dB' }] : [])] }); });
  chart('cZi', cv => { const d = zobData(r), b = d.base, ys = [...b.zin, ...(d.w ? d.w.zin : [])].filter((v, i) => { const f = b.fr[i % b.fr.length]; return f >= 20 && f <= 1e5; }), fm = v => SI(v, 'Ω');
    plot(cv, { x: { ...F(), min: 20, max: 1e5 }, y: { log: true, min: Math.min(...ys) / 1.3, max: Math.max(...ys) * 1.3, label: 'Ω' }, cursor: true, hl: [{ y: r.resp.Raa_seen }],
      series: [{ x: b.fr, y: b.zin, c: '--c3', w: d.w ? 1.6 : 2.5, dash: d.w ? 1 : 0, name: 'Without network', fmt: fm }, ...(d.w ? [{ x: d.w.fr, y: d.w.zin, c: '--acc', w: 2.5, name: 'With network', fmt: fm }] : [])] }); });
}
$('#out').addEventListener('click', e => {
  const p = e.target.closest('button[data-zpos]'), l = e.target.closest('button[data-zload]');
  if (p || l) { if (!S.zob) return; if (p) S.zob.pos = p.dataset.zpos; else S.zob.load = l.dataset.zload; zobSaid = ''; save(); compute(); const b = document.querySelector(p ? `[data-zpos="${S.zob.pos}"]` : `[data-zload="${S.zob.load}"]`); if (b) b.focus({ preventScroll: true }); return; }
  if (e.target.id === 'zCalc') zobCalc();
});
// typing a value redraws the card's curves and table without rebuilding the fields
$('#out').addEventListener('input', e => {
  const k = e.target.dataset.zv; if (!k || !lastDesign || !S.zob) return;
  const v = parseFloat(String(e.target.value).replace(',', '.')), [a, b] = k.split('.'), ok = isFinite(v) && (b === 'C' || a === 'Re' ? v > 0 : v >= 0);
  e.target.setAttribute('aria-invalid', String(!ok)); if (!ok) return;
  if (b) S.zob[a][b] = v; else S.zob[a] = v; zobSaid = ''; const s = $('#zSaid'); if (s) s.textContent = '';
  onFrame('zob', () => { const o = $('#zOut'); if (o) o.innerHTML = zobOutHTML(lastDesign); ['cZ', 'cZi', 'cResp'].forEach(id => { const cv = document.getElementById(id), f = cv && charts.get(cv); if (f) f(); }); }); save();
});
