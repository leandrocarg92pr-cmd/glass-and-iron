// ---------- tube stage UI ----------
const tubeBand = $('#tubeBand');
let tubeRes = null, tubeImg = null, imgKey = null, calMode = 0, calPts = [], plateMap = null, imgRect = null, dragQ = false;
const IMGK = 'txdesign-img-';
function tubeOn() { return S.app === 'OPT' && !!S.tube && S.tube.on; }
function ensureTube() { if (S.app === 'OPT' && !S.tube) S.tube = tubeDefault(S.topo); }
function loadImg() {
  if (imgKey === key) return; imgKey = key; tubeImg = null;
  try { const d = localStorage.getItem(IMGK + key); if (d) { const im = new Image(); im.onload = () => { tubeImg = im; drawPlate(); }; im.src = d; } } catch (e) {}
}
function tubeParams() {
  const t = S.tube, pp = S.topo === 'PP', tri = t.model.type === 'tri';
  const Raa = t.loadMode === 'Vpmax' ? Math.max(50, (pp ? 2 : 1) * (t.Vpmax - t.Vb) / Math.max(t.Iq, 1e-4)) : t.Raa;
  return { model: t.model, topo: S.topo, Vb: t.Vb, Vs: tri ? 0 : (t.sameVs ? t.Vb : t.Vs), Iq: t.Iq, Raa, x: tri ? 0 : t.x, c: t.c, drive: t.drive };
}
function runTube() {
  if (!tubeOn()) { tubeRes = null; return null; }
  const P = tubeParams();
  try { tubeRes = { ...TUBE.run(P), P }; } catch (e) { console.error(e); tubeRes = null; }
  return tubeRes;
}
function linkTube() {
  if (!tubeRes || !S.tube.link) return;
  const r = tubeRes, el = S.el;
  el.Raa = Math.round(r.P.Raa); el.P = +r.P1.toPrecision(4); el.Rsrc = Math.round(r.ss.Rsrc); el.cuK = r.ss.phi != null ? +r.ss.phi.toFixed(4) : 1; el.Idc = +r.P.Iq.toFixed(4); el.ppClass = r.tA.cond < 300 ? 'B' : 'A';
  ['P', 'Raa', 'Rsrc', 'Idc', 'ppClass'].forEach(k => { const n = document.getElementById('f_el_' + k); if (n) n.value = el[k]; });
}
function sliders() {
  const t = S.tube, pp = S.topo === 'PP', tri = t.model.type === 'tri';
  return [['Vb', pp ? 'B+ at centre tap = V_q (V)' : 'B+ = V_q (V)', 100, 900, 5, 1],
    ['Iq', 'Idle plate current I_q per tube (mA)', 1, 300, 1, 1e-3],
    t.loadMode === 'Vpmax' ? ['Vpmax', 'Class-A cutoff V_p,max (V)', 100, 2000, 5, 1] : ['Raa', pp ? 'Plate-to-plate load Z_aa (Ω)' : 'Plate load Z_a (Ω)', 300, 20000, 25, 1],
    ['drive', 'Drive, % of grid-current onset', 0, 100, 1, 0.01],
    ...(tri ? [] : [['x', 'Screen tap x, % of ' + (pp ? 'half ' : '') + 'primary from B+', 0, 100, 1, 0.01]]),
    ['c', 'Cathode winding c, % of ' + (pp ? 'half ' : '') + 'primary', 0, 60, 1, 0.01]];
}
function renderTube() {
  ensureTube();
  if (S.app !== 'OPT') { tubeBand.hidden = true; return; }
  tubeBand.hidden = false; loadImg();
  const t = S.tube, pp = S.topo === 'PP', tri = t.model.type === 'tri';
  const head = `<div class="thead"><h2>Tube stage: operating point and load line</h2><label class="chk"><input type="checkbox" id="tOn" ${t.on ? 'checked' : ''}> Use a tube stage</label>${t.on ? `<label class="chk"><input type="checkbox" id="tLink" ${t.link ? 'checked' : ''}> Feed the transformer (load, power, DC, source R)</label>` : ''}</div>`;
  if (!t.on) { tubeBand.innerHTML = head; return; }
  const pOpts = Object.entries(TUBE.PRESETS).map(([k, m]) => `<option value="${k}" ${t.key === k ? 'selected' : ''}>${m.name}</option>`).join('') + `<option value="custom" ${t.key === 'custom' ? 'selected' : ''}>Custom (edited)</option>`;
  const sl = sliders().map(([k, l, mn, mx, st, sc]) => { const v = t[k] / sc; return `<div class="sl"><label for="ts_${k}">${l}</label><div class="slr"><input type="range" id="ts_${k}" data-tk="${k}" data-sc="${sc}" min="${mn}" max="${mx}" step="${st}" value="${v}"><input class="sv" id="tn_${k}" data-tk="${k}" data-sc="${sc}" inputmode="decimal" autocomplete="off" value="${+v.toPrecision(5)}" aria-label="${l}"></div></div>`; }).join('');
  const mp = (k, l) => `<label>${l}<input data-tm="${k}" inputmode="decimal" autocomplete="off" value="${t.model[k]}"></label>`;
  const tt = (k, l, sc = 1) => `<label>${l}<input data-tt="${k}" data-sc="${sc}" inputmode="decimal" autocomplete="off" value="${+(t[k] / sc).toPrecision(6)}"></label>`;
  const cal = t.img && t.img.cal;
  tubeBand.innerHTML = head + `<div class="tgrid"><div class="tctl">
    <label class="blk">Tube<select id="tPreset">${pOpts}</select></label>
    <label class="blk">Load set by<select id="tLoad"><option value="Raa" ${t.loadMode === 'Raa' ? 'selected' : ''}>${pp ? 'Z_aa' : 'Z_a'} directly</option><option value="Vpmax" ${t.loadMode === 'Vpmax' ? 'selected' : ''}>V_p,max (class-A cutoff point)</option></select></label>
    ${sl}
    <details><summary>Model, ratings, screen supply, axes</summary><div class="fields">
      ${mp('mu', 'μ')}${mp('ex', 'Exponent')}${mp('kg1', 'k_G1')}${tri ? '' : mp('kg2', 'k_G2')}${mp('kp', 'k_P')}${mp('kvb', 'k_VB')}${mp('Pa', 'Plate rating (W)')}${tri ? '' : mp('Pg2', 'Screen rating (W)')}
      ${tri ? '' : `<label class="chk full"><input type="checkbox" id="tSameVs" ${t.sameVs ? 'checked' : ''}> Screen supply = B+</label>${t.sameVs ? '' : tt('Vs', 'Screen supply (V)')}`}
      ${tt('axV', 'Axis V max (0 = auto)')}${tt('axI', 'Axis I max, mA (0 = auto)', 1e-3)}
    </div></details>
    <details ${t.img ? 'open' : ''}><summary>Datasheet curves underneath</summary><div class="fields">
      <label class="full">Image of the plate curves<input type="file" id="tImg" accept="image/*"></label>
      <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="tCal">Calibrate: click 2 points</button><button class="btn" id="tImgClr">Remove</button></div>
      ${cal ? `<label>Point 1 voltage (V)<input data-tc="V1" inputmode="decimal" value="${cal.V1}"></label><label>Point 1 current (mA)<input data-tc="I1" inputmode="decimal" value="${cal.I1}"></label><label>Point 2 voltage (V)<input data-tc="V2" inputmode="decimal" value="${cal.V2}"></label><label>Point 2 current (mA)<input data-tc="I2" inputmode="decimal" value="${cal.I2}"></label>` : ''}
      ${t.img ? `<label class="full">Image opacity<input type="range" id="tOp" min="0.1" max="1" step="0.05" value="${t.img.op}"></label>` : ''}
    </div></details>
    <div style="padding-top:12px"><button class="btn pri" id="tApply">Apply windings to the transformer</button></div>
    <p class="note" id="tApplyMsg">Rebuilds the primaries (split at the screen tap), adds cathode windings, and sets every winding's AC and DC current from this stage.</p>
  </div>
  <div class="tplot"><div class="fig plate"><canvas id="cPlate" role="img" aria-label="Plate characteristics with load line; drag Q to move the operating point"></canvas></div>
    <div class="legend" id="tLegend"></div><p class="note" id="tMsg">Drag Q to move the operating point.</p></div>
  <div class="tread" id="tRead"></div></div>`;
  const cv = $('#cPlate'); charts.delete(cv);
  const draw = () => drawPlate(); charts.set(cv, draw); tro.observe(cv);
}
const tro = new ResizeObserver(() => drawPlate());
function niceStep(b) { return [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100].find(s => b * 1.6 / s <= 9) || 100; }
function drawPlate() {
  const cv = $('#cPlate'); if (!cv || !tubeRes) return;
  const r = tubeRes, P = r.P, t = S.tube, pp = P.topo === 'PP', M = P.model;
  const VpA = pp ? P.Vb + P.Iq * P.Raa / 2 : P.Vb + P.Iq * P.Raa;
  const vEnd = Math.max(0, Math.min(r.tA.vmin, pp ? P.Vb - P.Iq * P.Raa / 2 : P.Vb));
  const ideal = pp ? [[VpA, 0], [P.Vb - P.Iq * P.Raa / 2, 2 * P.Iq], [vEnd, 4 * (P.Vb - vEnd) / P.Raa]] : [[VpA, 0], [vEnd, P.Iq + (P.Vb - vEnd) / P.Raa]];
  if (pp && P.Vb - P.Iq * P.Raa / 2 < vEnd) ideal.splice(1, 2, [vEnd, P.Iq + 2 * (P.Vb - vEnd) / P.Raa]);
  const Vmax = t.axV > 0 ? t.axV : Math.max(VpA, P.Vb * 1.25) * 1.08;
  const Imax = (t.axI > 0 ? t.axI : Math.max(r.tA.ipk, ...ideal.map(p => p[1]), P.Iq * 2) * 1.2) * 1e3;
  const step = niceStep(Math.abs(r.bias)), grids = [];
  for (let g = 0; g >= r.bias * 1.6 - 1e-9 && grids.length < 14; g -= step) grids.push(+g.toFixed(3));
  const Vs = [], n = 140; for (let i = 0; i <= n; i++) Vs.push(Vmax * i / n);
  const fam = grids.map(g => ({ g, y: Vs.map(v => TUBE.state(P, P.Vb - v, g).ip * 1e3) }));
  const fb = P.x > 0 || P.c > 0, ref = { ...P, x: 0, c: 0 };
  const series = [];
  if (fb && M.type !== 'tri') grids.forEach(g => series.push({ x: Vs, y: Vs.map(v => TUBE.state(ref, P.Vb - v, g).ip * 1e3), c: '--rule', w: 1 }));
  fam.forEach(f => series.push({ x: Vs, y: f.y, c: Math.abs(f.g - r.bias) < step / 2 ? '--ink' : '--mute', w: Math.abs(f.g - r.bias) < step / 2 ? 1.8 : 1.1 }));
  const hyp = Vs.map(v => { const vpk = (1 + P.c) * v - P.c * P.Vb; return vpk > 1 ? M.Pa / vpk * 1e3 : NaN; });
  series.push({ x: Vs, y: hyp, c: '--c5', w: 2 });
  series.push({ x: ideal.map(p => p[0]), y: ideal.map(p => p[1] * 1e3), c: '--c2', w: 2.5 });
  const A = r.sim.A; series.push({ x: [...A.map(a => a.vp), A[0].vp], y: [...A.map(a => a.ip * 1e3), A[0].ip * 1e3], c: '--acc', w: 3 });
  const imin = A.reduce((a, b) => b.vp < a.vp ? b : a);
  plateMap = plot(cv, {
    x: { min: 0, max: Vmax, label: 'plate voltage to ground (V)' }, y: { min: 0, max: Imax, label: 'plate current (mA)' }, series,
    pts: [{ x: P.Vb, y: P.Iq * 1e3, c: '--acc', label: 'Q ' + fx(P.Vb, 0) + ' V, ' + fx(P.Iq * 1e3, 0) + ' mA' }, { x: imin.vp, y: imin.ip * 1e3, c: '--c2', label: fx(imin.vp, 0) + ' V, ' + fx(imin.ip * 1e3, 0) + ' mA' }],
    under: (g, X, Y, Y2, b) => {
      imgRect = null; if (!tubeImg) return;
      const c = t.img && t.img.cal, w = tubeImg.naturalWidth, h = tubeImg.naturalHeight;
      let rect;
      if (c && c.p2 && c.p2[0] !== c.p1[0] && c.p2[1] !== c.p1[1]) {
        const V = px => c.V1 + (px - c.p1[0]) * (c.V2 - c.V1) / (c.p2[0] - c.p1[0]), I = py => c.I1 + (py - c.p1[1]) * (c.I2 - c.I1) / (c.p2[1] - c.p1[1]);
        rect = [X(V(0)), Y(I(0)), X(V(w)) - X(V(0)), Y(I(h)) - Y(I(0))];
      } else rect = [b.x0, b.y1, b.x1 - b.x0, b.y0 - b.y1];
      imgRect = rect; g.globalAlpha = (t.img && t.img.op) || 0.5; g.drawImage(tubeImg, ...rect); g.globalAlpha = 1;
    },
    over: (g, X, Y, Y2, b) => {
      g.font = '11px Geist, sans-serif'; g.textAlign = 'right';
      fam.forEach(f => { let i = f.y.length - 1; while (i > 0 && !(f.y[i] < Imax * 0.97)) i--; const xx = Math.min(X(Vs[i]), b.x1 - 2), yy = Y(f.y[i]) - 4; if (yy > b.y1 + 8 && yy < b.y0 - 2 && f.y[i] > Imax * 0.02) { g.fillStyle = css('--mute'); g.fillText(f.g + ' V', xx, yy); } });
    }
  });
  $('#tLegend').innerHTML = legend([['--mute', fb ? `Curves with this connection (V_g1 to ground, step ${step} V)` : `Plate curves (V_g1 step ${step} V)`], ...(fb && M.type !== 'tri' ? [['--rule', 'Plain pentode, V_g2 fixed']] : []), ['--c5', `P_a = ${M.Pa} W`], ['--c2', pp ? 'Ideal class A → class B load line' : 'Ideal load line'], ['--acc', 'Actual locus, one tube, full cycle']]).replace('class="legend"', 'style="display:contents"');
}
function updateTubeView() {
  if (!tubeOn()) return;
  const el = $('#tRead'); if (!el) return;
  const r = tubeRes; if (!r) { el.innerHTML = '<p class="fatal">The tube stage could not be solved with these values.</p>'; return; }
  drawPlate();
  const P = r.P, pp = P.topo === 'PP', M = P.model, tri = M.type === 'tri';
  const out = S.W.find(w => w.role === 'out'), Z = out && out.spec === 'Z' ? +out.val : 8;
  const hs = r.hs, h = k => fx(100 * hs[k - 1] / hs[0], 2);
  const cls = r.tA.cond >= 359 ? 'class A' : r.tA.cond > 181 ? 'class AB' : 'class B';
  const T = (title, rows) => `<h3>${title}</h3>` + tbl(null, rows);
  const VpA = pp ? P.Vb + P.Iq * P.Raa / 2 : P.Vb + P.Iq * P.Raa;
  el.innerHTML = (r.warn.length ? `<ul class="warns">${r.warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : '') +
    T('Large signal', [['Output power (fundamental)', SI(r.P1, 'W')], ['THD, no global feedback', fx(r.thd, 2) + ' %'], ['H2 / H3 / H5', `${h(2)} / ${h(3)} / ${h(5)} %`],
      ['Grid bias, to ground', fx(r.bias, 1) + ' V'], ['Drive peak per grid', `${fx(r.Vd, 1)} of ${fx(r.Vmax, 1)} V`],
      ['Plate dissipation idle / driven', `${fx(r.q.ip * r.q.vpk, 1)} / ${fx(r.tA.Pa, 1)} W`], ...(tri ? [] : [['Screen dissipation driven', fx(r.tA.Pg2, 2) + ' W']]),
      ['Peak plate current / lowest plate V', `${fx(r.tA.ipk * 1e3, 0)} mA / ${fx(r.tA.vmin, 0)} V`], ['Conduction per tube', `${fx(r.tA.cond, 0)}° (${cls})`], ['Efficiency, plate + screen supply', fx(r.eff, 0) + ' %'],
      [(pp ? 'Z_aa' : 'Z_a') + ' / V_p,max', `${SI(P.Raa, 'Ω')} / ${fx(VpA, 0)} V`], ['Turns ratio for ' + Z + ' Ω', fx(Math.sqrt(P.Raa / Z), 2) + ' : 1']]) +
    T('What the transformer sees (small signal at Q)', [['g_m / r_p / μ of the tube', `${fx(r.ss.gm * 1e3, 2)} mA/V / ${SI(r.ss.rp, 'Ω')} / ${fx(r.ss.mu, 1)}`],
      ['Source R ' + (pp ? 'plate to plate' : 'at the plate') + ', this connection', SI(r.ss.Rsrc, 'Ω')], [tri ? 'Same without cathode winding' : 'Same tube as a plain pentode', SI(r.ssP.Rsrc, 'Ω')],
      ['Gain, grid to ' + (pp ? 'plate-to-plate' : 'plate'), fx(r.ss.gain, 2) + ' ×'], ['Local feedback from the windings', fx(20 * Math.log10(r.ssP.gain / r.ss.gain), 1) + ' dB'],
      ['Low −3 dB, this source / ' + (tri ? 'no cathode winding' : 'pentode source'), S.tube.link ? `${r.fL ? SI(r.fL, 'Hz') : '< 1 Hz'} / ${r.fLP ? SI(r.fLP, 'Hz') : '< 1 Hz'}` : 'turn on "Feed the transformer"']]) +
    T('Straight-line model, same swing', [['Output power / plate dissipation per tube', `${SI(r.id.Pout, 'W')} / ${fx(r.id.Pd, 1)} W`], ...(pp ? [['Class-A share of the swing', fx(100 * r.id.classA, 0) + ' %'], ['α = v̂/V_q,  α* = I_q Z_aa / (2 V_q)', `${fx(r.id.alpha, 3)},  ${fx(r.id.lambda, 3)}`]] : [])]);
}
function setTube(k, v) {
  const t = S.tube; t[k] = v;
  if (k === 'Vb' && t.sameVs) t.Vs = v;
}
function syncSlider(k) {
  const sc = sliders().find(s => s[0] === k); if (!sc) return; const v = S.tube[k] / sc[5];
  const a = document.getElementById('ts_' + k), b = document.getElementById('tn_' + k);
  if (a && document.activeElement !== a) a.value = v; if (b && document.activeElement !== b) b.value = +v.toPrecision(5);
}
function quickTube() { runTube(); linkTube(); updateTubeView(); schedule(); }
tubeBand.addEventListener('input', e => {
  const tg = e.target, t = S.tube;
  if (tg.dataset.tk) { const n = parseFloat(tg.value); if (!isFinite(n)) return; setTube(tg.dataset.tk, n * +tg.dataset.sc); syncSlider(tg.dataset.tk); quickTube(); }
  else if (tg.dataset.tm) { const n = parseFloat(tg.value); if (!isFinite(n) || n <= 0) return; t.model[tg.dataset.tm] = n; t.key = 'custom'; const ps = $('#tPreset'); if (ps) ps.value = 'custom'; quickTube(); }
  else if (tg.dataset.tt) { const n = parseFloat(tg.value); if (!isFinite(n)) return; t[tg.dataset.tt] = n * +tg.dataset.sc; quickTube(); }
  else if (tg.dataset.tc) { const n = parseFloat(tg.value); if (!isFinite(n) || !t.img || !t.img.cal) return; t.img.cal[tg.dataset.tc] = n; drawPlate(); save(); }
  else if (tg.id === 'tOp') { t.img.op = +tg.value; drawPlate(); save(); }
});
tubeBand.addEventListener('change', e => {
  const tg = e.target, t = S.tube;
  if (tg.id === 'tOn') { t.on = tg.checked; renderInputs(); compute(); }
  else if (tg.id === 'tLink') { t.link = tg.checked; renderInputs(); compute(); }
  else if (tg.id === 'tSameVs') { t.sameVs = tg.checked; if (t.sameVs) t.Vs = t.Vb; renderTube(); quickTube(); }
  else if (tg.id === 'tPreset') { if (TUBE.PRESETS[tg.value]) { t.model = { ...TUBE.PRESETS[tg.value] }; t.key = tg.value; } renderTube(); quickTube(); }
  else if (tg.id === 'tLoad') { const pp = S.topo === 'PP'; const Raa = tubeParams().Raa; t.loadMode = tg.value; if (t.loadMode === 'Vpmax') t.Vpmax = Math.round(t.Vb + Raa * t.Iq / (pp ? 2 : 1)); else t.Raa = Math.round(Raa); renderTube(); quickTube(); }
  else if (tg.id === 'tImg' && tg.files && tg.files[0]) {
    const fr = new FileReader();
    fr.onload = () => { const im = new Image(); im.onload = () => {
      const sc = Math.min(1, 1600 / im.naturalWidth), cvs = document.createElement('canvas'); cvs.width = Math.round(im.naturalWidth * sc); cvs.height = Math.round(im.naturalHeight * sc);
      cvs.getContext('2d').drawImage(im, 0, 0, cvs.width, cvs.height); const d = cvs.toDataURL('image/jpeg', 0.85);
      const im2 = new Image(); im2.onload = () => { tubeImg = im2; t.img = { op: 0.5, cal: null }; try { localStorage.setItem(IMGK + key, d); } catch (err) { $('#tMsg').textContent = 'Image too large to remember after reload.'; } renderTube(); drawPlate(); startCal(); }; im2.src = d; };
      im.src = fr.result; };
    fr.readAsDataURL(tg.files[0]);
  }
});
function startCal() { calMode = 1; calPts = []; const m = $('#tMsg'); if (m) m.textContent = 'Calibration: click a point on the image whose voltage and current you know (for example the origin).'; }
tubeBand.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const t = S.tube;
  if (b.id === 'tCal') { if (!tubeImg) { $('#tMsg').textContent = 'Load an image first.'; return; } if (t.img) t.img.cal = null; drawPlate(); startCal(); }
  else if (b.id === 'tImgClr') { tubeImg = null; t.img = null; try { localStorage.removeItem(IMGK + key); } catch (err) {} renderTube(); drawPlate(); save(); }
  else if (b.id === 'tApply') applyWindings();
});
function canvasXY(e) { const cv = $('#cPlate'), rc = cv.getBoundingClientRect(); return [e.clientX - rc.left, e.clientY - rc.top]; }
function toData(px, py) { const m = plateMap; return [m.xl + (px - m.x0) / (m.x1 - m.x0) * (m.xh - m.xl), m.yl + (py - m.y0) / (m.y1 - m.y0) * (m.yh - m.yl)]; }
tubeBand.addEventListener('pointerdown', e => {
  if (e.target.id !== 'cPlate' || !plateMap || !tubeRes) return;
  const [px, py] = canvasXY(e), t = S.tube;
  if (calMode && imgRect && tubeImg) {
    const ix = (px - imgRect[0]) / imgRect[2] * tubeImg.naturalWidth, iy = (py - imgRect[1]) / imgRect[3] * tubeImg.naturalHeight;
    calPts.push([ix, iy]);
    if (calMode === 1) { calMode = 2; $('#tMsg').textContent = 'Now click a second known point, far from the first (for example the top-right grid corner).'; }
    else { calMode = 0; t.img.cal = { p1: calPts[0], p2: calPts[1], V1: 0, I1: 0, V2: 500, I2: 500 }; renderTube(); drawPlate(); save(); $('#tMsg').textContent = 'Type the true voltage and current of both points in the fields at left.'; }
    return;
  }
  const qx = plateMap.X(tubeRes.P.Vb), qy = plateMap.Y(tubeRes.P.Iq * 1e3);
  if (Math.hypot(px - qx, py - qy) < 16) { dragQ = true; e.target.setPointerCapture(e.pointerId); e.preventDefault(); }
});
tubeBand.addEventListener('pointermove', e => {
  if (e.target.id !== 'cPlate' || !plateMap || !tubeRes) return;
  const [px, py] = canvasXY(e);
  if (!dragQ) { e.target.style.cursor = calMode ? 'crosshair' : Math.hypot(px - plateMap.X(tubeRes.P.Vb), py - plateMap.Y(tubeRes.P.Iq * 1e3)) < 16 ? 'grab' : 'default'; return; }
  const [V, I] = toData(px, py);
  setTube('Vb', Math.max(50, Math.round(V))); S.tube.Iq = Math.max(0.001, Math.round(I) / 1e3);
  ['Vb', 'Iq'].forEach(syncSlider); quickTube();
});
const endDrag = () => { if (dragQ) { dragQ = false; schedule(); } };
tubeBand.addEventListener('pointerup', endDrag); tubeBand.addEventListener('pointercancel', endDrag);
function applyWindings() {
  const r = tubeRes; if (!r) return;
  const pp = S.topo === 'PP', x = r.P.x, c = r.P.c, wd = r.wind, f4 = v => +v.toFixed(4);
  const oldP = S.W.find(w => w.role === 'pri') || { d: 0.3 }, d = oldP.d;
  const outs = S.W.filter(w => w.role !== 'pri' && !/^K[ab]?$/.test(w.id));
  const split = x > 0.005 && x < 0.995, plate = split ? wd.plate : wd.screenPart;
  const pri = (id, share, src, sg) => ({ id, role: 'pri', spec: 'share', share: +share.toFixed(3), val: '', d, st: 1, par: false, pol: 1, I: f4(src.ac), Idc: f4(sg * src.dc) });
  const W = [];
  if (pp) {
    if (split) W.push(pri('Pa', 1 - x, wd.plate, 1), pri('Sa', x, wd.screenPart, 1), pri('Sb', x, wd.screenPart, -1), pri('Pb', 1 - x, wd.plate, -1));
    else W.push(pri('Pa', 1, plate, 1), pri('Pb', 1, plate, -1));
  } else {
    if (split) W.push(pri('P', 1 - x, wd.plate, 1), pri('Sg', x, wd.screenPart, 1)); else W.push(pri('P', 1, plate, 1));
  }
  const K = (id, sg) => ({ id, role: 'aux', spec: 'ratio', val: +(pp ? c / 2 : c).toFixed(4), d, st: 1, par: false, pol: 1, I: f4(wd.cath.ac), Idc: f4(sg * wd.cath.dc) });
  if (c > 0.001) { if (pp) W.push(K('Ka', 1), K('Kb', -1)); else W.push(K('K', 1)); }
  W.push(...outs);
  const S0 = (outs.find(w => w.role === 'out') || outs[0] || {}).id || 'S';
  const A = (split ? 'Pa, Sa' : 'Pa') + (c > 0.001 ? ', Ka' : ''), B = (split ? 'Sb, Pb' : 'Pb') + (c > 0.001 ? ', Kb' : '');
  const G = (split ? 'P, Sg' : 'P') + (c > 0.001 ? ', K' : '');
  let build = pp ? [A, S0, B, S0, A, S0, B].join(', ') : [G, S0, G, S0, G].join(', ');
  outs.filter(w => w.id !== S0).forEach(w => build += ', ' + w.id);
  S.W = W; S.build = build;
  renderInputs(); compute();
  $('#tApplyMsg').textContent = 'Applied: ' + W.map(w => w.id).join(', ') + '. Build order: ' + build + '. Edit freely below.';
}
