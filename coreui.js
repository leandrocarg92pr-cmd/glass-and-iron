// ---------- core, bobbin and winding drawing ----------
const coreBand = $('#coreBand');
let coreRes = null, coreHits = [];
const EI_SIZES = [['EI-48', 16], ['EI-57', 19], ['EI-66', 22], ['EI-76', 25.4], ['EI-84', 28], ['EI-96', 32], ['EI-105', 35], ['EI-114', 38], ['EI-120', 40], ['EI-133', 44.45], ['EI-150', 50], ['EI-168', 56], ['EI-192', 64]];
function coreSliders() {
  if (S.core === 'EI') return [
    ['ei.a', 'Centre leg a (mm)', 8, 80, 0.1], ['ei.S', 'Stack S (mm)', 8, 160, 0.5], ['ei.kst', 'Stacking factor', 0.8, 1, 0.01],
    ...(S.ei.custom ? [['ei.w', 'Window width w (mm)', 3, 80, 0.1], ['ei.h', 'Window height h (mm)', 8, 200, 0.5]] : []),
    ['ins.tb', 'Bobbin wall (mm)', 0, 4, 0.05], ['ins.marg', 'End margin each side (mm)', 0, 8, 0.1],
    ['ins.tl', 'Between layers (mm)', 0, 0.6, 0.01], ['ins.ts', 'Between sections (mm)', 0, 3, 0.01], ['ins.to', 'Outer wrap (mm)', 0, 3, 0.05]];
  return [['tor.OD', 'Outer diameter OD (mm)', 20, 300, 0.5], ['tor.ID', 'Inner diameter ID (mm)', 8, 250, 0.5], ['tor.HT', 'Height (mm)', 5, 150, 0.5], ['tor.kst', 'Stacking factor', 0.8, 1, 0.01],
    ['ins.tb', 'Core wrap (mm)', 0, 4, 0.05], ['ins.tl', 'Between layers (mm)', 0, 0.6, 0.01], ['ins.ts', 'Between sections (mm)', 0, 3, 0.01], ['ins.to', 'Outer wrap (mm)', 0, 3, 0.05]];
}
function renderCore() {
  const ei = S.core === 'EI', a = S.ei.a;
  const sz = ei ? `<label class="blk">Standard scrapless lamination<select id="cSize"><option value="">Custom size</option>${EI_SIZES.map(([n, v]) => `<option value="${v}" ${!S.ei.custom && Math.abs(v - a) < 0.01 ? 'selected' : ''}>${n} (a = ${v} mm)</option>`).join('')}</select></label>
    <label class="chk" style="margin:0 0 8px"><input type="checkbox" id="cCustom" ${S.ei.custom ? 'checked' : ''}> Custom window (otherwise w = a/2, h = 1.5a)</label>` : '';
  const sl = coreSliders().map(([p, l, mn, mx, st]) => { const v = getP(p); return `<div class="sl"><label for="cs_${p}">${l}</label><div class="slr"><input type="range" id="cs_${p.replace('.', '_')}" data-cp="${p}" min="${mn}" max="${mx}" step="${st}" value="${v}"><input class="sv" id="cn_${p.replace('.', '_')}" data-cp="${p}" inputmode="decimal" autocomplete="off" value="${v}" aria-label="${l}"></div></div>`; }).join('');
  coreBand.innerHTML = `<div class="thead"><h2>Core, bobbin and windings to scale</h2><span class="note">Hover a winding section for its details. Sliders here and the Core / Wire boxes below are the same settings.</span></div>
  <div class="tgrid"><div class="tctl">${sz}${sl}</div>
  <div class="tplot"><div class="fig" id="cFigCore" style="height:430px;background:var(--panel);border:1px solid var(--rule);border-radius:10px"><canvas id="cCore" role="img" aria-label="Core, bobbin and winding sections drawn to scale"></canvas></div>
    <div class="legend" id="cLegend"></div><p class="note" id="cHover">Hover a section.</p></div>
  <div class="tread" id="cRead"></div></div>`;
  const cv = $('#cCore'); if (cv) cro.observe(cv);
  if (coreRes) drawCore(coreRes);
}
const cro = new ResizeObserver(() => { if (coreRes) drawCore(coreRes); });
function syncCoreInputs(p) {
  const v = getP(p), id = p.replace('.', '_');
  [document.getElementById('cs_' + id), document.getElementById('cn_' + id), document.getElementById('f_' + id)].forEach(n => { if (n && n !== document.activeElement) n.value = v; });
}
coreBand.addEventListener('input', e => {
  const tg = e.target; if (!tg.dataset.cp) return;
  const p = tg.dataset.cp, def = coreSliders().find(q => q[0] === p); let n = parseFloat(tg.value); if (!isFinite(n) || !def) return;
  n = Math.min(def[3] * 1.5, Math.max(def[2], n));
  if (p === 'tor.ID') n = Math.min(n, S.tor.OD - 2); if (p === 'tor.OD') n = Math.max(n, S.tor.ID + 2);
  setP(p, n); syncCoreInputs(p); schedule();
});
coreBand.addEventListener('change', e => {
  const tg = e.target;
  if (tg.id === 'cSize' && tg.value) { S.ei.a = +tg.value; S.ei.custom = false; renderInputs(); compute(); }
  else if (tg.id === 'cCustom') { S.ei.custom = tg.checked; if (tg.checked) { S.ei.w = +(S.ei.a / 2).toFixed(2); S.ei.h = +(1.5 * S.ei.a).toFixed(2); } renderInputs(); compute(); }
  else if (tg.dataset.cp) syncCoreInputs(tg.dataset.cp);
});
function dimLine(g, x1, y1, x2, y2, label, side = 1) {
  g.save(); g.strokeStyle = css('--mute'); g.fillStyle = css('--ink'); g.lineWidth = 1;
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  const ang = Math.atan2(y2 - y1, x2 - x1), tk = 4;
  [[x1, y1], [x2, y2]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x - tk * Math.sin(ang), y + tk * Math.cos(ang)); g.lineTo(x + tk * Math.sin(ang), y - tk * Math.cos(ang)); g.stroke(); });
  g.font = '12px Geist, sans-serif'; const tw = g.measureText(label).width, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  if (Math.abs(y2 - y1) < 1) { g.textAlign = 'center'; g.fillStyle = css('--panel'); g.fillRect(mx - tw / 2 - 2, my - 7 + side * 0, tw + 4, 14); g.fillStyle = css('--ink'); g.fillText(label, mx, my + 4); }
  else { g.textAlign = side > 0 ? 'left' : 'right'; g.fillStyle = css('--ink'); g.fillText(label, mx + side * 6, my + 4); }
  g.restore();
}
function roundRect(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawCore(r) {
  coreRes = r; const cv = $('#cCore'); if (!cv || !r || !r.b || !r.b.sections) return;
  const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  const dpr = window.devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr; const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const mm = 1e3, geo = r.geo, b = r.b, secs = b.sections, build = b.build * mm, tb = S.ins.tb, ink = css('--ink');
  const steel = css('--c6'), bob = css('--c4'), bg = css('--panel');
  coreHits = [];
  const narrow = W < 640, pad = 46;
  const colOf = k => css(WCOL[k % 6]);
  g.font = '12px Geist, sans-serif';
  if (geo.type === 'EI') {
    const a = geo.a * mm, w = geo.w * mm, h = geo.h * mm, Sd = geo.S * mm, marg = S.ins.marg;
    const fw = 2 * a + 2 * w, fh = h + a, pw = fw, ph = Sd + 2 * build;
    const availW = narrow ? W - 2 * pad : (W - 3 * pad) / 2, availH = narrow ? (H - 3 * pad) / 2 : H - 2 * pad;
    const sc = Math.min(availW / fw, (narrow ? availH : availH) / Math.max(fh, ph), narrow ? availH / ph : 1e9);
    const fx0 = narrow ? (W - fw * sc) / 2 : pad, fy0 = pad / 2 + 14, px0 = narrow ? fx0 : 2 * pad + availW + (availW - pw * sc) / 2, py0 = narrow ? fy0 + fh * sc + pad : fy0;
    // front view: x from centre of the centre leg, y downwards from top of the lamination
    const FX = x => fx0 + (x + a + w) * sc, FY = y => fy0 + (fh - y) * sc;
    g.fillStyle = ink; g.textAlign = 'left'; g.fillText('Front view (lamination)', fx0, fy0 - 8);
    g.globalAlpha = 0.35; g.fillStyle = steel; g.fillRect(FX(-a - w), FY(fh), fw * sc, fh * sc); g.globalAlpha = 1;
    [[-a / 2 - w, -a / 2], [a / 2, a / 2 + w]].forEach(([x1, x2]) => { g.fillStyle = bg; g.fillRect(FX(x1), FY(a / 2 + h), (x2 - x1) * sc, h * sc); });
    g.strokeStyle = ink; g.lineWidth = 1.2; g.strokeRect(FX(-a - w), FY(fh), fw * sc, fh * sc);
    [[-a / 2 - w, -a / 2], [a / 2, a / 2 + w]].forEach(([x1, x2]) => g.strokeRect(FX(x1), FY(a / 2 + h), (x2 - x1) * sc, h * sc));
    g.setLineDash([4, 3]); g.beginPath(); g.moveTo(FX(-a - w), FY(a / 2)); g.lineTo(FX(a + w), FY(a / 2)); g.stroke(); g.setLineDash([]);
    // bobbin and sections in both windows
    [1, -1].forEach(sd => {
      const X = d => FX(sd * (a / 2 + d));
      g.globalAlpha = 0.45; g.fillStyle = bob;
      g.fillRect(Math.min(X(0), X(tb)), FY(a / 2 + h), Math.abs(X(tb) - X(0)), h * sc);
      const fl = Math.min(marg, 1.5);
      g.fillRect(Math.min(X(0), X(Math.min(w, build + 0.5))), FY(a / 2 + h), Math.abs(X(Math.min(w, build + 0.5)) - X(0)), fl * sc);
      g.fillRect(Math.min(X(0), X(Math.min(w, build + 0.5))), FY(a / 2 + fl), Math.abs(X(Math.min(w, build + 0.5)) - X(0)), fl * sc);
      g.globalAlpha = 1;
      secs.forEach((s, i) => {
        const x0 = s.x0 * mm, x1 = s.x1 * mm, y0 = a / 2 + marg, y1 = a / 2 + h - marg;
        g.fillStyle = colOf(s.k); g.globalAlpha = 0.8; g.fillRect(Math.min(X(x0), X(x1)), FY(y1), Math.abs(X(x1) - X(x0)), (y1 - y0) * sc); g.globalAlpha = 1;
        s.layers.forEach(L => {
          const lx0 = L.x0 * mm, lx1 = L.x1 * mm, fillH = Math.min(1, L.n / L.cap) * (y1 - y0);
          if (Math.abs(X(lx1) - X(lx0)) >= 3) { g.strokeStyle = bg; g.lineWidth = 0.8; g.strokeRect(Math.min(X(lx0), X(lx1)), FY(y0 + fillH), Math.abs(X(lx1) - X(lx0)), fillH * sc); }
        });
        if (sd === 1) coreHits.push({ s, i, x: Math.min(X(x0), X(x1)), y: FY(y1), w: Math.abs(X(x1) - X(x0)), h: (y1 - y0) * sc });
      });
      if (build > w) { g.strokeStyle = css('--acc'); g.lineWidth = 2; g.beginPath(); g.moveTo(X(w), FY(a / 2)); g.lineTo(X(w), FY(a / 2 + h)); g.stroke(); }
    });
    // dimensions
    dimLine(g, FX(-a / 2), FY(fh) - 10, FX(a / 2), FY(fh) - 10, 'a ' + fx(a, 1));
    dimLine(g, FX(a / 2), FY(0) + 14, FX(a / 2 + w), FY(0) + 14, 'w ' + fx(w, 1));
    dimLine(g, FX(-a - w), FY(0) + 30, FX(a + w), FY(0) + 30, fx(fw, 1) + ' mm');
    dimLine(g, FX(a + w) + 10, FY(a / 2), FX(a + w) + 10, FY(a / 2 + h), 'h ' + fx(h, 1), 1);
    dimLine(g, FX(-a - w) - 10, FY(0), FX(-a - w) - 10, FY(fh), fx(fh, 1), -1);
    // plan section through the window
    const PX = x => px0 + (x + a + w) * sc, PY = y => py0 + (ph / 2 - y) * sc;
    g.fillStyle = ink; g.textAlign = 'left'; g.fillText('Plan section through the window', px0, py0 - 8);
    [[-a - w, -a / 2 - w], [-a / 2, a / 2], [a / 2 + w, a + w]].forEach(([x1, x2]) => { g.globalAlpha = 0.35; g.fillStyle = steel; g.fillRect(PX(x1), PY(Sd / 2), (x2 - x1) * sc, Sd * sc); g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = 1.2; g.strokeRect(PX(x1), PY(Sd / 2), (x2 - x1) * sc, Sd * sc); });
    const ring = (d, fill) => { roundRect(g, PX(-a / 2 - d), PY(Sd / 2 + d), (a + 2 * d) * sc, (Sd + 2 * d) * sc, d * sc); g.fillStyle = fill; g.fill(); };
    for (let i = secs.length - 1; i >= 0; i--) { const s = secs[i]; g.globalAlpha = 0.8; ring(s.x1 * mm, colOf(s.k)); g.globalAlpha = 1; ring(s.x0 * mm, bg); }
    g.globalAlpha = 0.45; ring(tb, bob); g.globalAlpha = 1; ring(0, bg);
    g.globalAlpha = 0.35; g.fillStyle = steel; g.fillRect(PX(-a / 2), PY(Sd / 2), a * sc, Sd * sc); g.globalAlpha = 1; g.strokeStyle = ink; g.strokeRect(PX(-a / 2), PY(Sd / 2), a * sc, Sd * sc);
    dimLine(g, PX(a + w) + 10, PY(Sd / 2), PX(a + w) + 10, PY(-Sd / 2), 'S ' + fx(Sd, 1), 1);
    dimLine(g, PX(-a - w) - 10, PY(ph / 2), PX(-a - w) - 10, PY(-ph / 2), fx(ph, 1), -1);
    dimLine(g, PX(a / 2), PY(-ph / 2) + 14, PX(a / 2 + build), PY(-ph / 2) + 14, 'build ' + fx(build, 1));
  } else {
    const OD = geo.OD * mm, ID = geo.ID * mm, HT = geo.HT * mm, ro = OD / 2, ri = ID / 2;
    const tw = OD + 2 * build, availW = narrow ? W - 2 * pad : (W - 3 * pad) / 2, availH = narrow ? (H - 3 * pad) / 2 : H - 2 * pad;
    const cw = ro + build, chh = HT + 2 * build;
    const sc = Math.min(availW / tw, availH / tw, (narrow ? availW : availW) / cw, availH / chh);
    const cx = (narrow ? W / 2 : pad + availW / 2), cy = pad / 2 + 14 + tw * sc / 2;
    g.fillStyle = ink; g.textAlign = 'left'; g.fillText('Top view', cx - tw * sc / 2, pad / 2 + 6);
    const disc = (rad, fill) => { g.beginPath(); g.arc(cx, cy, Math.max(0, rad) * sc, 0, 7); g.fillStyle = fill; g.fill(); };
    for (let i = secs.length - 1; i >= 0; i--) { const s = secs[i]; g.globalAlpha = 0.8; disc(ro + s.x1 * mm, colOf(s.k)); g.globalAlpha = 1; disc(ro + s.x0 * mm, bg); }
    g.globalAlpha = 0.35; disc(ro, steel); g.globalAlpha = 1; disc(ri, bg);
    for (let i = 0; i < secs.length; i++) { const s = secs[i]; g.globalAlpha = 0.8; disc(ri - s.x0 * mm, colOf(s.k)); g.globalAlpha = 1; disc(ri - s.x1 * mm, bg); }
    g.strokeStyle = ink; g.lineWidth = 1.2; [ro, ri].forEach(rad => { g.beginPath(); g.arc(cx, cy, rad * sc, 0, 7); g.stroke(); });
    dimLine(g, cx - ro * sc, cy + tw * sc / 2 + 14, cx + ro * sc, cy + tw * sc / 2 + 14, 'OD ' + fx(OD, 1));
    dimLine(g, cx - ri * sc, cy, cx + ri * sc, cy, 'ID ' + fx(ID, 1));
    dimLine(g, cx - Math.max(0, ri - build) * sc, cy + 18, cx + Math.max(0, ri - build) * sc, cy + 18, 'hole ' + fx(Math.max(0, ID - 2 * build), 1));
    // radial cross-section: x = distance from the axis
    const x0 = narrow ? (W - cw * sc) / 2 : 2 * pad + availW + (availW - cw * sc) / 2, y0 = narrow ? cy + tw * sc / 2 + pad + chh * sc / 2 : pad / 2 + 14 + chh * sc / 2 + Math.max(0, (availH - chh * sc) / 2);
    const X = rr => x0 + rr * sc, Y = z => y0 - z * sc;
    g.fillStyle = ink; g.textAlign = 'left'; g.fillText('Cross-section (axis at left)', x0, Y(chh / 2) - 8);
    g.strokeStyle = css('--mute'); g.setLineDash([6, 4]); g.beginPath(); g.moveTo(X(0), Y(chh / 2 + 4)); g.lineTo(X(0), Y(-chh / 2 - 4)); g.stroke(); g.setLineDash([]);
    const ring = (d, fill) => { roundRect(g, X(ri - d), Y(HT / 2 + d), (ro - ri + 2 * d) * sc, (HT + 2 * d) * sc, d * sc); g.fillStyle = fill; g.fill(); };
    for (let i = secs.length - 1; i >= 0; i--) { const s = secs[i]; g.globalAlpha = 0.8; ring(s.x1 * mm, colOf(s.k)); g.globalAlpha = 1; ring(s.x0 * mm, bg);
      coreHits.push({ s, i, ring: true, cx0: X(ri), cy0: Y(HT / 2), cw: (ro - ri) * sc, ch: HT * sc, d0: s.x0 * mm * sc, d1: s.x1 * mm * sc }); }
    g.globalAlpha = 0.45; ring(tb, bob); g.globalAlpha = 1; ring(0, bg);
    g.globalAlpha = 0.35; g.fillStyle = steel; g.fillRect(X(ri), Y(HT / 2), (ro - ri) * sc, HT * sc); g.globalAlpha = 1; g.strokeStyle = ink; g.strokeRect(X(ri), Y(HT / 2), (ro - ri) * sc, HT * sc);
    dimLine(g, X(ri), Y(-chh / 2) + 14, X(ro), Y(-chh / 2) + 14, fx(ro - ri, 1));
    dimLine(g, X(ro + build) + 10, Y(HT / 2), X(ro + build) + 10, Y(-HT / 2), 'HT ' + fx(HT, 1), 1);
  }
  const used = [...new Set(secs.map(s => s.k))];
  $('#cLegend').innerHTML = legend([...used.map(k => [WCOL[k % 6], esc(r.W[k].id)]), ['--c4', 'Bobbin / wrap'], ['--c6', 'Core steel']]).replace('class="legend"', 'style="display:contents"');
  coreRead(r);
}
function secInfo(r, s, i) {
  const w = r.W[s.k], mm = 1e3, rho = 1.724e-8 * (1 + 0.00393 * (S.ins.T - 20));
  const R = s.layers.reduce((a, L) => a + rho * L.n * r.geo.MLT(0.5 * (L.x0 + L.x1)) / (L.st * Math.PI * L.d * L.d / 4), 0);
  const mlt = r.geo.MLT(0.5 * (s.x0 + s.x1)) * mm, L0 = s.layers[0];
  return `Section ${i + 1}: <b>${esc(w.id)}</b> (${w.role}${w.par ? ', parallel sections' : ''}) · ${fx(s.n, 0)} turns in ${s.layers.length} layer${s.layers.length > 1 ? 's' : ''} · up to ${L0.cap} turns per layer · wire ${w.d} mm, ${fx(L0.dins * mm, 3)} mm over enamel${L0.st > 1 ? ' × ' + L0.st + ' strands' : ''} · ${fx((s.x1 - s.x0) * mm, 2)} mm thick, at ${fx(s.x0 * mm, 2)}–${fx(s.x1 * mm, 2)} mm from the core · mean turn ${fx(mlt, 1)} mm · R ${SI(R, 'Ω')}`;
}
function coreRead(r) {
  const el = $('#cRead'); if (!el) return;
  const geo = r.geo, mm = 1e3, ei = geo.type === 'EI', b = r.b;
  const winA = ei ? geo.w * geo.h : Math.PI * (geo.ID / 2) ** 2;
  const cuA = b.layers.reduce((a, L) => a + L.n * L.st * Math.PI * L.d * L.d / 4 * (ei ? 1 : 1), 0);
  const rows = [['Core area A_c (with stacking)', fx(geo.Ac * 1e6, 0) + ' mm²'], ['Magnetic path l_c', fx(geo.lc * mm, 1) + ' mm'],
    [ei ? 'Window w × h' : 'Window (hole) area', ei ? `${fx(geo.w * mm, 1)} × ${fx(geo.h * mm, 1)} mm = ${fx(winA * 1e6, 0)} mm²` : fx(winA * 1e6, 0) + ' mm²'],
    ['Area product A_c·A_w', fx(geo.Ac * winA * 1e12 / 1e4, 1) + ' cm⁴'],
    [ei ? 'Build / window width' : 'Build / hole left', ei ? `${fx(b.build * mm, 2)} / ${fx(geo.w * mm, 1)} mm (${fx(100 * b.build / geo.w, 0)} %)` : `${fx(b.build * mm, 2)} mm / ${fx((geo.ID - 2 * b.build) * mm, 1)} mm`],
    ['Copper fill of the window', fx(100 * cuA / winA, 1) + ' %'], ['Iron / copper mass', `${fx(r.massFe, 2)} / ${fx(r.massCu, 3)} kg`]];
  el.innerHTML = `<h3>Core</h3>` + tbl(null, rows) + `<h3>Sections, core outward</h3>` +
    tbl(['#', 'Winding', 'Turns', 'Layers', 'mm', 'MLT mm'], b.sections.map((s, i) => [String(i + 1), esc(r.W[s.k].id), fx(s.n, 0), s.layers.length, fx((s.x1 - s.x0) * mm, 2), fx(r.geo.MLT(0.5 * (s.x0 + s.x1)) * mm, 1)]));
}
coreBand.addEventListener('pointermove', e => {
  if (e.target.id !== 'cCore' || !coreRes) return;
  const rc = e.target.getBoundingClientRect(), px = e.clientX - rc.left, py = e.clientY - rc.top;
  let hit = null;
  for (const h of coreHits) {
    if (h.ring) { const dx = Math.max(h.cx0 - px, 0, px - (h.cx0 + h.cw)), dy = Math.max(h.cy0 - py, 0, py - (h.cy0 + h.ch)), d = Math.hypot(dx, dy); if ((dx > 0 || dy > 0) && d >= h.d0 && d <= h.d1) { hit = h; break; } }
    else if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) { hit = h; break; }
  }
  $('#cHover').innerHTML = hit ? secInfo(coreRes, hit.s, hit.i) : 'Hover a section.';
});
