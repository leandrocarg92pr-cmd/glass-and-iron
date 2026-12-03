// ---------- fit tube from a plot ----------
const FCOL = ['--acc', '--c2', '--c3', '--c4', '--c5', '--c6'];
const FIMGK = 'txdesign-fitimg-';
let fitImg = null, fitImgKey = null, fitCal = 0, fitCalPts = [], fitMap = null, fitDrag = null, fitRes = null;
function fitState() {
  const t = S.tube;
  if (!t.fit) t.fit = { kind: 'plate', type: t.model.type, vg2: 250, traces: [], cal: null, op: 0.6, active: 0, Vp0: t.Vb || 250, Vg0: -10, fam: { from: 0, step: -5, count: 6, N: 8 }, fitted: null, view: { x0: 0, x1: 600, y1: 400 } };
  return t.fit;
}
function fitLoadImg() {
  const k = FIMGK + key; if (fitImgKey === k) return; fitImgKey = k; fitImg = null;
  try { const d = localStorage.getItem(k); if (d) { const im = new Image(); im.onload = () => { fitImg = im; fitDraw(); }; im.src = d; } } catch (e) {}
}
function fitExt() {
  const F = fitState(), c = F.cal;
  if (fitImg && c && c.p2 && c.p2[0] !== c.p1[0] && c.p2[1] !== c.p1[1]) {
    const V = px => c.V1 + (px - c.p1[0]) * (c.V2 - c.V1) / (c.p2[0] - c.p1[0]), I = py => c.I1 + (py - c.p1[1]) * (c.I2 - c.I1) / (c.p2[1] - c.p1[1]);
    return { x0: V(0), x1: V(fitImg.naturalWidth), y0: I(fitImg.naturalHeight), y1: I(0), cal: true };
  }
  const v = F.view; return F.kind === 'plate' ? { x0: v.x0, x1: v.x1, y0: 0, y1: v.y1 } : { x0: -Math.abs(v.gmin || 60), x1: 0, y0: 0, y1: v.y1 };
}
const fitModelNow = () => (fitState().fitted || S.tube.model);
function pointArgs(tr, x, kind) {
  const vg2 = v => tr.vg2 === 'P' ? v : +tr.vg2;
  return kind === 'plate' ? { vg1: +tr.vg1, vp: x, vg2: vg2(x) } : { vg1: x, vp: +tr.vp, vg2: vg2(+tr.vp) };
}
function modelI(M, tr, x, kind) { const a = pointArgs(tr, x, kind), [ip, ig2] = TUBE.currents(M, a.vg1, a.vg2, a.vp); return (tr.q === 'ig2' ? ig2 : tr.q === 'ipg2' ? ip + ig2 : ip) * 1e3; }
function newTrace(F, props) {
  const e = fitExt(), N = Math.max(3, Math.min(30, Math.round(props.N || F.fam.N))), M = fitModelNow();
  const tr = { q: 'ip', vg1: 0, vp: F.Vp0, vg2: F.vg2, N, pts: [], ...props };
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1), x = F.kind === 'plate' ? e.x0 + (e.x1 - e.x0) * (0.02 + 0.95 * Math.pow(u, 1.5)) : e.x0 + (e.x1 - e.x0) * (0.03 + 0.94 * u);
    let y = modelI(M, tr, x, F.kind); if (!isFinite(y)) y = 0; y = Math.min(Math.max(y, e.y0), e.y0 + 0.95 * (e.y1 - e.y0));
    tr.pts.push([x, y]);
  }
  return tr;
}
function resample(tr, N) {
  const p = tr.pts.slice().sort((a, b) => a[0] - b[0]), f = TUBE.mono(p.map(q => q[0]), p.map(q => q[1])), a = p[0][0], b = p.at(-1)[0];
  tr.N = N; tr.pts = Array.from({ length: N }, (_, i) => { const x = a + (b - a) * i / (N - 1); return [x, f(x)]; });
}
function fitHTML() {
  const F = fitState(), pent = F.type === 'pent', plate = F.kind === 'plate', c = F.cal;
  const rows = F.traces.map((tr, i) => `<tr ${i === F.active ? 'style="background:var(--bg)"' : ''}>
    <td><button class="btn" data-fsel="${i}" aria-label="Select trace ${i + 1}" style="min-width:40px;color:${css(FCOL[i % 6])};font-weight:700">${i + 1}</button></td>
    ${pent ? `<td><select data-ft="${i}" data-ff="q" aria-label="Quantity"><option value="ip" ${tr.q === 'ip' ? 'selected' : ''}>I_p</option><option value="ig2" ${tr.q === 'ig2' ? 'selected' : ''}>I_g2</option><option value="ipg2" ${tr.q === 'ipg2' ? 'selected' : ''}>I_p+I_g2</option></select></td>` : ''}
    <td><input class="n" data-ft="${i}" data-ff="${plate ? 'vg1' : 'vp'}" inputmode="decimal" value="${plate ? tr.vg1 : tr.vp}" aria-label="${plate ? 'V_g1k' : 'V_p'}"></td>
    ${pent ? `<td><input class="n" data-ft="${i}" data-ff="vg2" value="${tr.vg2}" aria-label="V_g2k or P"></td>` : ''}
    <td><input class="n" data-ft="${i}" data-ff="N" inputmode="numeric" value="${tr.N}" aria-label="Points"></td>
    <td class="num">${fitRes && fitRes.per && fitRes.per[i] != null ? fx(fitRes.per[i] * 1e3, 2) : ''}</td>
    <td><button class="btn" data-fdel="${i}" aria-label="Remove trace">×</button></td></tr>`).join('');
  return `<div class="tgrid"><div class="tctl">
    <label class="blk">Plot type<select id="fKind"><option value="plate" ${plate ? 'selected' : ''}>Plate curves: I against V_p, traces at fixed V_g1k</option><option value="transfer" ${plate ? '' : 'selected'}>Transfer curves: I against V_g1k, traces at fixed V_p</option></select></label>
    <label class="blk">Fit as<select id="fType"><option value="pent" ${pent ? 'selected' : ''}>Pentode / beam tetrode</option><option value="tri" ${pent ? '' : 'selected'}>Triode</option></select></label>
    <details open><summary>1 · Image and calibration</summary><div class="fields">
      <label class="full">Datasheet plot image<input type="file" id="fImg" accept="image/*"></label>
      <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="fCal">Calibrate: click 2 points</button><button class="btn" id="fImgClr">Remove image</button></div>
      ${c ? `<label>Point 1 ${plate ? 'V_p' : 'V_g1k'} (V)<input data-fc="V1" inputmode="decimal" value="${c.V1}"></label><label>Point 1 current (mA)<input data-fc="I1" inputmode="decimal" value="${c.I1}"></label><label>Point 2 ${plate ? 'V_p' : 'V_g1k'} (V)<input data-fc="V2" inputmode="decimal" value="${c.V2}"></label><label>Point 2 current (mA)<input data-fc="I2" inputmode="decimal" value="${c.I2}"></label>` : ''}
      ${!c ? `<label>${plate ? 'View V_p max' : 'View V_g1k min'} (V)<input data-fv="${plate ? 'x1' : 'gmin'}" inputmode="decimal" value="${plate ? F.view.x1 : (F.view.gmin || 60)}"></label><label>View I max (mA)<input data-fv="y1" inputmode="decimal" value="${F.view.y1}"></label>` : ''}
      <label class="full">Image opacity<input type="range" id="fOp" min="0.1" max="1" step="0.05" value="${F.op}"></label>
    </div></details>
    <details open><summary>2 · Traces (${F.traces.length})</summary><div class="fields">
      <label>${plate ? 'First V_g1k' : 'First V_p'} (V)<input data-fa="from" inputmode="decimal" value="${F.fam.from}"></label><label>Step (V)<input data-fa="step" inputmode="decimal" value="${F.fam.step}"></label>
      <label>Number of traces<input data-fa="count" inputmode="numeric" value="${F.fam.count}"></label><label>Points per trace<input data-fa="N" inputmode="numeric" value="${F.fam.N}"></label>
      ${pent ? `<label>${plate ? 'Screen V_g2k (V, P = tied to plate)' : 'Screen V_g2k (V)'}<input data-fs="vg2" value="${F.vg2}"></label>` : ''}
      ${plate ? '' : `<label>Grid V_g1k of traces is the x axis</label>`}
      <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="fFam">Add family</button><button class="btn" id="fOne">Add one trace</button>${F.traces.length ? '<button class="btn" id="fClear">Clear traces</button>' : ''}</div>
    </div>
    ${F.traces.length ? `<div class="scroll"><table class="wt"><thead><tr><th>#</th>${pent ? '<th>Current</th>' : ''}<th>${plate ? 'V_g1k' : 'V_p'}</th>${pent ? '<th>V_g2k</th>' : ''}<th>Pts</th><th>RMS mA</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
    </details>
    <div style="padding-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="fRun">Fit model to the points</button></div>
  </div>
  <div class="tplot"><div class="fig" id="fFig" style="height:480px;touch-action:none;background:var(--panel);border:1px solid var(--rule);border-radius:10px"><canvas id="cFit" role="img" aria-label="Digitizing canvas: datasheet image, draggable trace points and model curves"></canvas></div>
    <div class="legend" id="fLegend"></div><p class="note" id="fMsg">${F.traces.length ? 'Drag the points onto the curves of the image. Dashed lines are the model.' : 'Load an image, calibrate it, then add a family of traces.'}</p></div>
  <div class="tread" id="fRead"></div></div>`;
}
const fro = new ResizeObserver(() => { fitDraw(); fitTransferDraw(); });
function fitMount() { fitLoadImg(); const cv = $('#cFit'); if (cv) fro.observe(cv); const ct = $('#cTr'); if (ct) fro.observe(ct); fitDraw(); fitReadout(); }
function fitDraw() {
  const cv = $('#cFit'); if (!cv) return;
  const F = fitState(), e = fitExt(), plate = F.kind === 'plate', fig = $('#fFig');
  if (fitImg) { const W = cv.clientWidth, pw = W - (W < 420 ? 46 : 58) - 12, want = Math.round(Math.min(900, Math.max(300, pw * fitImg.naturalHeight / fitImg.naturalWidth + 50))); if (Math.abs(fig.clientHeight - want) > 3) { fig.style.height = want + 'px'; return; } }
  const M = fitModelNow(), series = [];
  F.traces.forEach((tr, i) => {
    const xs = []; for (let k = 0; k <= 120; k++) xs.push(e.x0 + (e.x1 - e.x0) * k / 120);
    series.push({ x: xs, y: xs.map(x => modelI(M, tr, x, F.kind)), c: FCOL[i % 6], w: 1.4, dash: 1 });
    const p = tr.pts.slice().sort((a, b) => a[0] - b[0]), f = TUBE.mono(p.map(q => q[0]), p.map(q => q[1]));
    const xi = []; for (let k = 0; k <= 80; k++) xi.push(p[0][0] + (p.at(-1)[0] - p[0][0]) * k / 80);
    series.push({ x: xi, y: xi.map(f), c: FCOL[i % 6], w: i === F.active ? 2.6 : 1.8 });
  });
  fitMap = plot(cv, {
    x: { min: e.x0, max: e.x1, label: plate ? 'V_p (V)' : 'V_g1k (V)' }, y: { min: e.y0, max: e.y1, label: 'current (mA)' }, series,
    under: (g, X, Y, Y2, b) => { if (!fitImg) return; g.globalAlpha = F.op; g.drawImage(fitImg, b.x0, b.y1, b.x1 - b.x0, b.y0 - b.y1); g.globalAlpha = 1; },
    over: (g, X, Y) => {
      F.traces.forEach((tr, i) => tr.pts.forEach(p => { const px = X(p[0]), py = Y(p[1]); g.fillStyle = css('--panel'); g.strokeStyle = css(FCOL[i % 6]); g.lineWidth = i === F.active ? 2.5 : 1.5; g.beginPath(); g.arc(px, py, i === F.active ? 6 : 4.5, 0, 7); g.fill(); g.stroke(); }));
      g.font = '500 12px Geist, sans-serif'; g.textAlign = 'left';
      F.traces.forEach((tr, i) => { const p = tr.pts.reduce((a, b) => b[0] > a[0] ? b : a); g.fillStyle = css(FCOL[i % 6]); g.fillText((plate ? tr.vg1 + ' V' : tr.vp + ' V') + (tr.q !== 'ip' ? (tr.q === 'ig2' ? ' g2' : ' p+g2') : ''), Math.min(X(p[0]) + 8, fitMap ? fitMap.x1 - 40 : X(p[0])), Y(p[1]) - 8); });
      if (fitCal) { g.fillStyle = css('--acc'); fitCalPts.forEach(p => { g.beginPath(); g.arc(p.px, p.py, 5, 0, 7); g.fill(); }); }
    }
  });
  $('#fLegend').innerHTML = legend([['--ink', 'Solid: your trace, interpolated (monotone cubic)'], ['--ink', 'Dashed: ' + (F.fitted ? 'fitted model' : 'current tube model'), 1]]).replace('class="legend"', 'style="display:contents"');
}
function fitPoints() {
  const F = fitState(), pts = [];
  F.traces.forEach((tr, i) => tr.pts.forEach(p => { const a = pointArgs(tr, p[0], F.kind); if (p[1] > 0.05 * 0 && isFinite(p[1])) pts.push({ ...a, q: F.type === 'tri' ? 'ip' : tr.q, I: p[1] / 1e3, t: i }); }));
  return pts;
}
function dataSmallSignal() {
  // from the user's traces: g_m, r_p, mu at (Vp0, Vg0)
  const F = fitState(), plate = F.kind === 'plate', Vp0 = +F.Vp0, Vg0 = +F.Vg0;
  const ip = F.traces.filter(t => t.q === 'ip' && t.pts.length > 1);
  const fn = tr => { const p = tr.pts.slice().sort((a, b) => a[0] - b[0]); return { f: TUBE.mono(p.map(q => q[0]), p.map(q => q[1] / 1e3)), lo: p[0][0], hi: p.at(-1)[0] }; };
  if (plate) {
    const same = ip.filter(t => F.type === 'tri' || String(t.vg2) === String(ip[0] && ip[0].vg2));
    if (same.length < 2) return null;
    const rows = same.map(t => { const g = fn(t), d = 0.5; return { vg: +t.vg1, I: g.f(Vp0), gp: (g.f(Vp0 + d) - g.f(Vp0 - d)) / (2 * d), ext: Vp0 < g.lo || Vp0 > g.hi }; }).sort((a, b) => a.vg - b.vg);
    const tf = TUBE.mono(rows.map(r => r.vg), rows.map(r => r.I)), d = 0.05, gm = (tf(Vg0 + d) - tf(Vg0 - d)) / (2 * d);
    const gpf = TUBE.mono(rows.map(r => r.vg), rows.map(r => r.gp)), gp = gpf(Vg0);
    return { gm, rp: 1 / gp, mu: gm / gp, I: tf(Vg0), pts: rows, ext: Vg0 < rows[0].vg || Vg0 > rows.at(-1).vg || rows.some(r => r.ext), vg2: same[0].vg2 };
  }
  const tr = ip.slice().sort((a, b) => Math.abs(a.vp - Vp0) - Math.abs(b.vp - Vp0));
  if (!tr.length) return null;
  const g = fn(tr[0]), d = 0.05, gm = (g.f(Vg0 + d) - g.f(Vg0 - d)) / (2 * d);
  let gp = NaN; if (tr[1] && tr[1].vp != tr[0].vp) { const g2 = fn(tr[1]); gp = (g2.f(Vg0) - g.f(Vg0)) / (tr[1].vp - tr[0].vp); }
  return { gm, rp: 1 / gp, mu: gm / gp, I: g.f(Vg0), pts: null, ext: false, vg2: tr[0].vg2 };
}
function modelSmallSignal(M, vg2) {
  const F = fitState(), Vp0 = +F.Vp0, Vg0 = +F.Vg0, s2 = v => vg2 === 'P' ? v : +vg2, d = 0.05, dv = 0.5;
  const I = (g, v) => TUBE.currents(M, g, s2(v), v)[0];
  const gm = (I(Vg0 + d, Vp0) - I(Vg0 - d, Vp0)) / (2 * d), gp = (I(Vg0, Vp0 + dv) - I(Vg0, Vp0 - dv)) / (2 * dv);
  return { gm, rp: 1 / gp, mu: gm / gp, I: I(Vg0, Vp0) };
}
function fitReadout() {
  const el = $('#fRead'); if (!el) return;
  const F = fitState(), cur = S.tube.model, fit = F.fitted, keys = ['mu', 'ex', 'kg1', ...(F.type === 'pent' ? ['kg2'] : []), 'kp', 'kvb'];
  const nm = { mu: 'μ', ex: 'exponent', kg1: 'k_G1', kg2: 'k_G2', kp: 'k_P', kvb: 'k_VB' };
  const ds = dataSmallSignal(), vg2 = ds ? ds.vg2 : F.vg2, ms = modelSmallSignal(fit || cur, vg2);
  el.innerHTML = `<h3>Model parameters</h3>` + tbl(['', 'Tube stage now', 'Fitted'], keys.map(k => [nm[k], +(+cur[k]).toPrecision(4), fit ? +fit[k].toPrecision(4) : '—'])) +
    (fitRes && !fitRes.err ? `<p class="note">RMS error ${fx(fitRes.rms * 1e3, 2)} mA, worst point ${fx(fitRes.max * 1e3, 2)} mA, over ${fitRes.n} points.</p>` : fitRes && fitRes.err ? `<p class="fatal">${esc(fitRes.err)}</p>` : '') +
    (fit ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><button class="btn pri" id="fUse">Use the fitted model in the tube stage</button></div>` : '') +
    `<h3>Small signal at a point: your curves against the model</h3><div class="fields" style="padding:0 0 8px"><label>V_p (V)<input data-fs="Vp0" inputmode="decimal" value="${F.Vp0}"></label><label>V_g1k (V)<input data-fs="Vg0" inputmode="decimal" value="${F.Vg0}"></label></div>` +
    tbl(['', 'From traces', 'Model'], [['I_p', ds ? SI(ds.I, 'A') : '—', SI(ms.I, 'A')], ['g_m', ds ? fx(ds.gm * 1e3, 2) + ' mA/V' : '—', fx(ms.gm * 1e3, 2) + ' mA/V'], ['r_p', ds ? SI(ds.rp, 'Ω') : '—', SI(ms.rp, 'Ω')], ['μ = g_m r_p', ds ? fx(ds.mu, 1) : '—', fx(ms.mu, 1)]]) +
    (ds && ds.ext ? '<p class="note">The point lies outside the traced range, so the trace values are extrapolated.</p>' : '') + (!ds ? '<p class="note">Needs at least two plate-current traces (same screen voltage) for g_m.</p>' : '') +
    `<h3>Transfer curves</h3><div class="fig" style="height:240px"><canvas id="cTr" role="img" aria-label="Transfer characteristic: traces against model"></canvas></div>` +
    `<div class="legend" style="margin-top:4px"><span><i style="background:var(--acc)"></i>${F.kind === 'plate' ? 'Read from your traces at V_p' : 'Your traces'}</span><span><i style="background:var(--c2);opacity:.6"></i>Model</span></div>`;
  const ct = $('#cTr'); if (ct) fro.observe(ct);
  fitTransferDraw();
}
function fitTransferDraw() {
  const cv = $('#cTr'); if (!cv) return;
  const F = fitState(), M = fitModelNow(), plate = F.kind === 'plate', series = [], pts = [];
  const ds = plate ? dataSmallSignal() : null, vg2 = ds ? ds.vg2 : F.vg2;
  const gmin = plate ? Math.min(-10, ...F.traces.map(t => +t.vg1)) * 1.15 : fitExt().x0, gs = []; for (let k = 0; k <= 100; k++) gs.push(gmin * (1 - k / 100));
  const s2 = (v) => vg2 === 'P' ? v : +vg2;
  if (plate) {
    [0.6, 1, 1.4].forEach((m, i) => { const vp = F.Vp0 * m; series.push({ x: gs, y: gs.map(g => TUBE.currents(M, g, s2(vp), vp)[0] * 1e3), c: '--c2', w: i === 1 ? 2 : 1, dash: 1 }); });
    if (ds) { series.push({ x: ds.pts.map(r => r.vg), y: ds.pts.map(r => r.I * 1e3), c: '--acc', w: 2 }); ds.pts.forEach(r => pts.push({ x: r.vg, y: r.I * 1e3, c: '--acc' })); }
  } else {
    F.traces.filter(t => t.q === 'ip').forEach(t => {
      const p = t.pts.slice().sort((a, b) => a[0] - b[0]); series.push({ x: p.map(q => q[0]), y: p.map(q => q[1]), c: '--acc', w: 2 });
      series.push({ x: gs, y: gs.map(g => TUBE.currents(M, g, t.vg2 === 'P' ? +t.vp : +t.vg2, +t.vp)[0] * 1e3), c: '--c2', w: 1.4, dash: 1 });
    });
  }
  pts.push({ x: +F.Vg0, y: (ds ? ds.I : modelSmallSignal(M, vg2).I) * 1e3, c: '--ink', label: 'V_g1k ' + F.Vg0 + ' V' });
  plot(cv, { x: { min: gmin, max: 0, label: 'V_g1k (V)' + (plate ? `, at V_p = ${F.Vp0} V (dashed ×0.6, ×1.4)` : '') }, y: { min: 0, label: 'I_p (mA)' }, series, pts });
}
function fitRun() {
  const F = fitState(), pts = fitPoints();
  const start = { ...(F.fitted || S.tube.model) }; if (F.type !== start.type) Object.assign(start, F.type === 'tri' ? { kvb: 300 } : { kvb: 20 });
  const r = TUBE.fitModel(F.type, pts, start);
  fitRes = r.err ? r : { ...r, n: pts.length };
  if (!r.err) F.fitted = { ...r.M, type: F.type };
  save(); renderTube();
}
// events
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (!S.tube || S.tube.tab !== 'fit') return; const F = fitState();
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : null; };
  if (tg.dataset.fc) { const n = num(tg.value); if (n == null || !F.cal) return; F.cal[tg.dataset.fc] = n; fitDraw(); fitTransferDraw(); save(); }
  else if (tg.dataset.fv) { const n = num(tg.value); if (n == null || n === 0) return; F.view[tg.dataset.fv] = Math.abs(n); fitDraw(); save(); }
  else if (tg.dataset.fa) { const n = num(tg.value); if (n == null) return; F.fam[tg.dataset.fa] = n; save(); }
  else if (tg.dataset.fs) { const v = tg.dataset.fs === 'vg2' && /^p$/i.test(tg.value.trim()) ? 'P' : num(tg.value); if (v == null) return; F[tg.dataset.fs] = v; if (tg.dataset.fs !== 'vg2') { fitReadoutSoft(); } save(); }
  else if (tg.id === 'fOp') { F.op = +tg.value; fitDraw(); save(); }
  else if (tg.dataset.ft != null && tg.tagName === 'INPUT') {
    const tr = F.traces[+tg.dataset.ft], f = tg.dataset.ff;
    if (f === 'vg2' && /^p$/i.test(tg.value.trim())) tr.vg2 = 'P';
    else { const n = num(tg.value); if (n == null) return; if (f === 'N') { if (n >= 3 && n <= 30) resample(tr, Math.round(n)); else return; } else tr[f] = n; }
    fitDraw(); fitReadoutSoft(); save();
  }
});
function fitReadoutSoft() { const a = document.activeElement, id = a && a.dataset ? a.dataset.fs : null; fitReadout(); if (id) { const n = document.querySelector(`[data-fs="${id}"]`); if (n) { n.focus(); const v = n.value; n.value = ''; n.value = v; } } }
tubeBand.addEventListener('change', e => {
  const tg = e.target; if (!S.tube || S.tube.tab !== 'fit') return; const F = fitState();
  if (tg.id === 'fKind') { F.kind = tg.value; F.traces = []; F.cal = null; fitRes = null; renderTube(); save(); }
  else if (tg.id === 'fType') { F.type = tg.value; F.fitted = null; fitRes = null; renderTube(); save(); }
  else if (tg.dataset.ft != null && tg.tagName === 'SELECT') { F.traces[+tg.dataset.ft].q = tg.value; fitDraw(); save(); }
  else if (tg.id === 'fImg' && tg.files && tg.files[0]) {
    const fr = new FileReader();
    fr.onload = () => { const im = new Image(); im.onload = () => {
      const sc = Math.min(1, 1800 / im.naturalWidth), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const d = c.toDataURL('image/jpeg', 0.88);
      const im2 = new Image(); im2.onload = () => { fitImg = im2; fitImgKey = FIMGK + key; F.cal = null; try { localStorage.setItem(FIMGK + key, d); } catch (err) {} renderTube(); fitStartCal(); save(); }; im2.src = d; };
      im.src = fr.result; };
    fr.readAsDataURL(tg.files[0]);
  }
});
function fitStartCal() { fitCal = 1; fitCalPts = []; const m = $('#fMsg'); if (m) m.textContent = 'Calibration: click a grid point whose voltage and current you know, near the lower left (the origin is ideal).'; }
tubeBand.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !S.tube || S.tube.tab !== 'fit') return; const F = fitState();
  if (b.id === 'fCal') { if (!fitImg) { $('#fMsg').textContent = 'Load an image first.'; return; } F.cal = null; renderTube(); fitStartCal(); }
  else if (b.id === 'fImgClr') { fitImg = null; F.cal = null; try { localStorage.removeItem(FIMGK + key); } catch (err) {} renderTube(); save(); }
  else if (b.id === 'fFam') { const fm = F.fam, n = Math.max(1, Math.min(16, Math.round(fm.count))); for (let i = 0; i < n; i++) { const v = +(fm.from + i * fm.step).toFixed(3); F.traces.push(newTrace(F, F.kind === 'plate' ? { vg1: v, vg2: F.vg2 } : { vp: v, vg2: F.vg2 })); } F.active = F.traces.length - n; renderTube(); save(); }
  else if (b.id === 'fOne') { const last = F.traces.at(-1), v = last ? (F.kind === 'plate' ? +last.vg1 + F.fam.step : +last.vp + F.fam.step) : F.fam.from; F.traces.push(newTrace(F, F.kind === 'plate' ? { vg1: v, vg2: F.vg2 } : { vp: v, vg2: F.vg2 })); F.active = F.traces.length - 1; renderTube(); save(); }
  else if (b.id === 'fClear') { F.traces = []; fitRes = null; renderTube(); save(); }
  else if (b.dataset.fsel) { F.active = +b.dataset.fsel; renderTube(); }
  else if (b.dataset.fdel) { F.traces.splice(+b.dataset.fdel, 1); F.active = 0; fitRes = null; renderTube(); save(); }
  else if (b.id === 'fRun') { const m = $('#fMsg'); if (m) m.textContent = 'Fitting…'; setTimeout(fitRun, 20); }
  else if (b.id === 'fUse') { const t = S.tube, f = F.fitted; t.model = { ...t.model, ...f, type: F.type, name: 'Fitted' }; t.key = 'custom'; t.tab = 'op'; renderTube(); quickTube(); }
});
function fitXY(e) { const rc = $('#cFit').getBoundingClientRect(); return [e.clientX - rc.left, e.clientY - rc.top]; }
tubeBand.addEventListener('pointerdown', e => {
  if (e.target.id !== 'cFit' || !fitMap) return; const F = fitState(), [px, py] = fitXY(e), m = fitMap;
  if (fitCal && fitImg) {
    const ix = (px - m.x0) / (m.x1 - m.x0) * fitImg.naturalWidth, iy = (py - m.y1) / (m.y0 - m.y1) * fitImg.naturalHeight;
    fitCalPts.push({ px, py, ix, iy });
    if (fitCal === 1) { fitCal = 2; fitDraw(); $('#fMsg').textContent = 'Now click a second known grid point, near the upper right.'; }
    else { fitCal = 0; const plate = F.kind === 'plate'; F.cal = { p1: [fitCalPts[0].ix, fitCalPts[0].iy], p2: [fitCalPts[1].ix, fitCalPts[1].iy], V1: plate ? 0 : -50, I1: 0, V2: plate ? 500 : 0, I2: 400 }; renderTube(); save(); $('#fMsg').textContent = 'Type the true values of both clicked points at left; the image then lines up with the axes.'; }
    return;
  }
  let best = null;
  F.traces.forEach((tr, i) => tr.pts.forEach((p, j) => { const d = Math.hypot(m.X(p[0]) - px, m.Y(p[1]) - py) - (i === F.active ? 3 : 0); if (d < 14 && (!best || d < best.d)) best = { i, j, d }; }));
  if (best) { fitDrag = best; F.active = best.i; e.target.setPointerCapture(e.pointerId); e.preventDefault(); fitDraw(); }
});
tubeBand.addEventListener('pointermove', e => {
  if (e.target.id !== 'cFit' || !fitMap) return; const [px, py] = fitXY(e), m = fitMap, F = fitState();
  if (!fitDrag) { e.target.style.cursor = fitCal ? 'crosshair' : F.traces.some(tr => tr.pts.some(p => Math.hypot(m.X(p[0]) - px, m.Y(p[1]) - py) < 14)) ? 'grab' : 'default'; return; }
  const x = m.xl + (px - m.x0) / (m.x1 - m.x0) * (m.xh - m.xl), y = m.yl + (py - m.y0) / (m.y1 - m.y0) * (m.yh - m.yl);
  F.traces[fitDrag.i].pts[fitDrag.j] = [Math.min(m.xh, Math.max(m.xl, x)), Math.min(m.yh, Math.max(m.yl, y))];
  fitDraw();
});
const fitEnd = () => { if (fitDrag) { fitDrag = null; save(); fitReadout(); } };
tubeBand.addEventListener('pointerup', fitEnd); tubeBand.addEventListener('pointercancel', fitEnd);
