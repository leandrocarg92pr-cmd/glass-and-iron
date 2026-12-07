// ---------- connection schematics: output stage, electrodes, windings, supplies, in/out ----------
// Draws the current selection (SE/PP × pentode / ultralinear / separate screen winding / triode, with optional cathode winding).
const SCHEM = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  // a tube envelope with its electrodes; returns the terminal points (in svg coords) to wire to
  function tube(cx, cy, r, o) {
    const g = [], T = {};
    const E = (y, dash, w) => `<line x1="${cx - w}" y1="${y}" x2="${cx + w}" y2="${y}" ${dash ? 'stroke-dasharray="4 4"' : ''}/>`;
    g.push(`<circle cx="${cx}" cy="${cy}" r="${r}" class="env"/>`);
    // plate (anode): solid bar near the top; lead exits straight up
    const yp = cy - r * 0.52; g.push(E(yp, 0, r * 0.5)); g.push(`<line x1="${cx}" y1="${yp}" x2="${cx}" y2="${cy - r - 14}"/>`); T.p = [cx, cy - r - 14];
    // screen grid g2 (pentode only): dashed, lead exits right
    if (o.screen) { const y2 = cy - r * 0.12; g.push(E(y2, 1, r * 0.6)); g.push(`<line x1="${cx + r * 0.6}" y1="${y2}" x2="${cx + r + 14}" y2="${y2}"/>`); T.g2 = [cx + r + 14, y2]; }
    // control grid g1: dashed, lead exits left
    const y1 = cy + r * 0.2; g.push(E(y1, 1, r * 0.6)); g.push(`<line x1="${cx - r * 0.6}" y1="${y1}" x2="${cx - r - 14}" y2="${y1}"/>`); T.g1 = [cx - r - 14, y1];
    // cathode: short bar near the bottom; lead exits straight down
    const yk = cy + r * 0.54; g.push(E(yk, 0, r * 0.32)); g.push(`<line x1="${cx}" y1="${yk}" x2="${cx}" y2="${cy + r + 14}"/>`); T.k = [cx, cy + r + 14];
    g.push(`<text x="${cx - 18}" y="${cy - r + 2}" class="tl" style="text-anchor:end">${o.label || ''}</text>`);   // above-left: clear of the plate and cathode leads
    return { svg: g.join(''), T };
  }
  const wire = (a, b, cls) => `<polyline points="${a.map(p => p.join(',')).join(' ')}" class="w ${cls || ''}" fill="none"/>`;
  const dot = (p) => `<circle cx="${p[0]}" cy="${p[1]}" r="3.2" class="jn"/>`;
  const lbl = (x, y, t, cls) => `<text x="${x}" y="${y}" class="sl ${cls || ''}"${/\bend\b/.test(cls || '') ? ' text-anchor="end"' : ''}>${t}</text>`;
  // a transformer winding drawn as a vertical coil of n bumps between y0 and y1 at x
  function coil(x, y0, y1, n, side) {
    const step = (y1 - y0) / n, r = Math.min(9, step / 2), d = side === 'left' ? -1 : 1;
    let d2 = `M ${x} ${y0}`;
    for (let i = 0; i < n; i++) { const ya = y0 + step * i, yb = y0 + step * (i + 1); d2 += ` Q ${x + d * r * 1.8} ${(ya + yb) / 2} ${x} ${yb}`; }
    return `<path d="${d2}" class="coil" fill="none"/>`;
  }
  const supply = (x, y, t, cls) => `<circle cx="${x}" cy="${y}" r="4.5" class="sup ${cls || ''}"/><text x="${x + 9}" y="${y + 4}" class="sl">${t}</text>`;
  const gnd = (x, y) => `<g class="gnd"><line x1="${x}" y1="${y}" x2="${x}" y2="${y + 8}"/><line x1="${x - 9}" y1="${y + 8}" x2="${x + 9}" y2="${y + 8}"/><line x1="${x - 5.5}" y1="${y + 12}" x2="${x + 5.5}" y2="${y + 12}"/><line x1="${x - 2}" y1="${y + 16}" x2="${x + 2}" y2="${y + 16}"/></g>`;
  const inArrow = (x, y, t) => `<g><line x1="${x}" y1="${y}" x2="${x + 26}" y2="${y}" class="w"/><polygon points="${x + 26},${y - 4} ${x + 34},${y} ${x + 26},${y + 4}" class="arr"/><text x="${x}" y="${y - 8}" class="sl">${t}</text></g>`;

  const resH = (x0, y, w) => `<rect x="${x0}" y="${y - 6}" width="${w}" height="12" class="res"/>`;
  const capH = (x, y) => `<line x1="${x}" y1="${y - 10}" x2="${x}" y2="${y + 10}" class="capp"/><line x1="${x + 6}" y1="${y - 10}" x2="${x + 6}" y2="${y + 10}" class="capp"/>`;
  const capV = (x, y) => `<line x1="${x - 10}" y1="${y}" x2="${x + 10}" y2="${y}" class="capp"/><line x1="${x - 10}" y1="${y + 6}" x2="${x + 10}" y2="${y + 6}" class="capp"/>`;
  // cathode part hanging from node (x, y): R_k or a zener, with its bypass capacitor beside it; returns the bottom y used
  function kNet(parts, x, y, o, labels) {
    const z = o.bm === 'zener', cap = z ? !!o.Cz : !!o.Ck, xc = x + 26, y1 = y + 8, y2 = y + 44;
    parts.push(dot([x, y]), wire([[x, y], [x, y1]]));
    if (z) parts.push(wire([[x, y1], [x, y1 + 6]]), `<polygon points="${x - 7},${y1 + 26} ${x + 7},${y1 + 26} ${x},${y1 + 12}" class="zen"/>`, `<polyline points="${x - 9},${y1 + 8} ${x - 7},${y1 + 12} ${x + 7},${y1 + 12} ${x + 9},${y1 + 16}" class="w" fill="none"/>`, wire([[x, y1 + 26], [x, y2]]));
    else parts.push(`<rect x="${x - 6}" y="${y1}" width="12" height="${y2 - y1 - 4}" class="res"/>`, wire([[x, y2 - 4], [x, y2]]));
    if (cap) parts.push(wire([[x, y], [xc, y], [xc, y + 21]]), capV(xc, y + 21), wire([[xc, y + 27], [xc, y2], [x, y2]]));
    parts.push(gnd(x, y2));
    if (labels) { const lx = (cap ? xc : x) + 14; parts.push(lbl(lx, y + 20, z ? `V_z ${o.Vz}` : `R_k ${o.Rk}`, 'sm')); if (cap) parts.push(lbl(lx, y + 34, `${z ? 'C' : 'C_k'} ${z ? o.Cz : o.Ck}`, 'sm')); }
    return y2 + 16;
  }
  function draw(o) {
    // o: { topo, triode, mode: 'pent'|'ul'|'wind'|'tri', x, c, Vb, Vs, bias, label, out }
    // layout: tubes left, primary left of the core, secondary right; supplies on rails above (V_s) and below (B+) the core, so no wire crosses the core
    const pp = o.topo === 'PP', pent = !o.triode, wind = o.mode === 'wind' && pent, W = pp && wind ? 840 : 800, kb = o.bm === 'cath' || o.bm === 'zener';
    const shared = pp && kb && o.share, cw = o.c > 0.001;
    const TBy = 360 + (pp && kb && !shared ? (cw ? 60 : 20) : 0);   // push-pull tube B moves down when tube A's cathode part hangs above it
    const yShB = Math.max(TBy + 60 + (cw ? 44 : 0) + 14, TBy + 9 + 84);   // shared bus under tube B's grid-leak ground
    const H = pp ? (kb ? Math.max(520, (shared ? yShB : TBy + 60 + (cw ? 44 : 0) + 12) + 80) : 520) : (kb ? 440 + (cw ? 20 : 0) : 400);
    const parts = [], TR_ = 30, BR = H - 24, xS = 700;
    const pTop = pp ? 84 : 96, pBot = pp ? 436 : 300, pMid = (pTop + pBot) / 2;
    const coreX1 = 560, coreX2 = 574, primX = coreX1 - 40, chB = primX + 26;
    parts.push(`<line x1="${coreX1}" y1="${pTop - 12}" x2="${coreX1}" y2="${pBot + 12}" class="core"/><line x1="${coreX2}" y1="${pTop - 12}" x2="${coreX2}" y2="${pBot + 12}" class="core"/>`);
    const bias = isFinite(o.bias) ? `${Math.round(o.bias * 10) / 10}` : '−';
    // input: driver → coupling C_c → grid leak R_g (to the bias supply, or to ground with cathode bias) → grid stopper R_gs → g1
    const biasEnds = [];
    const gridIn = (g, ax, lab, i) => {
      const y = g[1], ae = ax + 34; parts.push(inArrow(ax, y, lab));
      let x = ae;
      if (o.Cc) { parts.push(wire([[x, y], [x + 12, y]]), capH(x + 12, y)); if (!i) parts.push(lbl(x + 4, y - 24, `C_c ${o.Cc}`, 'sm')); x += 18; }
      const xN = x + 18; parts.push(wire([[x, y], [xN, y]]), dot([xN, y]), wire([[xN, y], [xN, y + 18]]), `<rect x="${xN - 6}" y="${y + 18}" width="12" height="32" class="res"/>`, wire([[xN, y + 50], [xN, y + 58]]));
      if (kb) parts.push(gnd(xN, y + 58));
      else if (pp && o.biasShared) { biasEnds.push([xN, y + 58]); if (i) { const [a0, a1] = biasEnds, yA = a0[1] + 10, yB = a1[1] + 10, xb = 12;
        parts.push(wire([a0, [a0[0], yA], [xb, yA], [xb, yB], [a1[0], yB], a1]), wire([[a1[0], yB], [a1[0], yB + 4]]), `<circle cx="${a1[0]}" cy="${yB + 8.5}" r="4.5" class="sup vg"/>`, lbl(a1[0] - 8, yB + 12, `${bias} V`, 'sm end'), lbl(a1[0] + 9, yB + 12, TR('one bias supply'), 'sm')); } }
      else parts.push(wire([[xN, y + 58], [xN, y + 62]]), `<circle cx="${xN}" cy="${y + 66.5}" r="4.5" class="sup vg"/>`, lbl(xN - 8, y + 70, `${bias} V`, 'sm end'), ...(pp && i ? [lbl(xN + 9, y + 84, TR('adjust each tube'), 'sm')] : []));
      if (!i) parts.push(lbl(xN + 9, y + 44, `R_g ${o.Rg || ''}`, 'sm'));
      if (o.Rgs) { const r0 = xN + 12, r1 = Math.min(g[0] - 8, r0 + 34); parts.push(wire([[xN, y], [r0, y]]), resH(r0, y, r1 - r0), wire([[r1, y], g])); if (!i) parts.push(lbl(r0, y + 20, `R_gs ${o.Rgs}`, 'sm')); }
      else parts.push(wire([[xN, y], g]));
    };
    // cathode: optional winding, then ground (fixed bias), its own R_k / zener (single-ended, or push-pull with one per tube),
    // or a lead to the shared push-pull network (returns the end point)
    const cathode = (T, nWind, label, labNet) => {
      let end = T.T.k;
      if (cw) {
        const cX = T.T.k[0], cTop = T.T.k[1] + 8, cBot = T.T.k[1] + (pp ? 44 : 64);
        parts.push(wire([T.T.k, [cX, cTop]]), coil(cX, cTop, cBot, nWind, 'left'));
        if (label) parts.push(lbl(cX + 12, (cTop + cBot) / 2 + 4, `${TR(pp ? 'cathode windings' : 'cathode winding')} ${Math.round(o.c * 100)} %`, 'sm'));
        end = [cX, cBot];
      }
      if (shared) return end;
      const yN = end[1] + 12; parts.push(wire([end, [end[0], yN]]));
      if (kb) kNet(parts, end[0], yN, o, labNet); else parts.push(gnd(end[0], yN));
      return end;
    };
    const strap = (T, lab) => { parts.push(wire([T.T.g2, [T.T.g2[0] + 14, T.T.g2[1]], [T.T.g2[0] + 14, T.T.p[1] + 10], [T.T.p[0], T.T.p[1] + 10]]), dot([T.T.p[0], T.T.p[1] + 10])); if (lab) parts.push(lbl(T.T.g2[0] + 18, T.T.g2[1] + 4, TR('screen → plate'), 'sm')); };
    const vsRail = (fromX, fromY) => { parts.push(wire([[fromX, fromY], [fromX, TR_], [xS, TR_]]), supply(xS, TR_, 'V_s ' + o.Vs + ' V', 'vs')); };
    let secTop = pTop + (pp ? 24 : 34), secBot = pBot - (pp ? 24 : 10), secX = coreX2 + 40;

    if (!pp) {
      const T = tube(290, pMid - 8, 52, { screen: pent, label: o.label });
      parts.push(T.svg); gridIn(T.T.g1, 40, TR('Input'), 0);
      parts.push(wire([T.T.p, [T.T.p[0], pTop], [primX, pTop]]), coil(primX, pTop, pBot, 6, 'right'));
      parts.push(wire([[primX, pBot], [primX, BR], [xS, BR]]), supply(xS, BR, 'B+ ' + o.Vb + ' V', 'bp'));
      if (pent && o.mode === 'ul') {   // at 0 % the tap is the B+ end of the primary: the screen sits on B+
        const at0 = o.x <= 0.005, ty = pTop + (pBot - pTop) * (at0 ? 1 : 1 - o.x), ch = T.T.g2[0] + 22;
        parts.push(dot([primX, ty]), wire([T.T.g2, [ch, T.T.g2[1]], [ch, ty], [primX, ty]]), lbl(ch + 4, ty - (at0 ? 22 : 8), `${TR('UL tap')} ${Math.round(o.x * 100)} %`, 'sm'));
        if (at0) parts.push(lbl(ch + 4, ty - 8, TR('screen → B+'), 'sm'));
      } else if (pent && o.mode === 'pent') vsRail(T.T.g2[0] + 24, T.T.g2[1]), parts.push(wire([T.T.g2, [T.T.g2[0] + 24, T.T.g2[1]]]));
      else if (wind) {
        const wX = coreX2 + 26, wTop = pTop, wBot = pTop + 60, ch = T.T.g2[0] + 24, yo = TR_ + 22;
        parts.push(coil(wX, wTop, wBot, 3, 'right'), wire([T.T.g2, [ch, T.T.g2[1]], [ch, yo], [wX, yo], [wX, wTop]]));
        vsRail(wX + 34, wBot); parts.push(wire([[wX, wBot], [wX + 34, wBot]]));
        parts.push(lbl(wX + 40, wTop + 30, `${TR('screen winding')} k ${Math.round(o.x * 100)} %`, 'sm'));
        secTop = wBot + 40;
      } else if (pent) strap(T, true);
      cathode(T, 3, true, true);
    } else {
      const TA = tube(230, 150, 46, { screen: pent, label: (o.label || '') + ' A' }), TB = tube(230, TBy, 46, { screen: pent, label: (o.label || '') + ' B' });
      parts.push(TA.svg, TB.svg);
      [[TA, TR('In +')], [TB, TR('In −')]].forEach(([T, l], i) => gridIn(T.T.g1, 26, l, i));
      const xRB = (TB.T.g2 ? TB.T.g2[0] : TB.T.p[0] + 60) + 36;   // tube B's plate lead goes round its screen lead (or where it would be)
      parts.push(wire([TA.T.p, [TA.T.p[0], pTop], [primX, pTop]]), wire([TB.T.p, [xRB, TB.T.p[1]], [xRB, pBot], [primX, pBot]]));
      parts.push(coil(primX, pTop, pMid, 3, 'right'), coil(primX, pMid, pBot, 3, 'right'), dot([primX, pMid]));
      parts.push(wire([[primX, pMid], [chB, pMid], [chB, BR], [xS, BR]]), supply(xS, BR, 'B+ ' + o.Vb + ' V', 'bp'));
      if (pent && o.mode === 'ul') {   // at 0 % both screens meet on the centre tap, which is B+
        const at0 = o.x <= 0.005, x = at0 ? 0 : o.x, tyA = pMid - (pMid - pTop) * x, tyB = pMid + (pBot - pMid) * x, ch = TA.T.g2[0] + 20;
        const chA = at0 && kb && !shared ? ch + 64 : ch;   // at 0 % tube A's screen lead comes down past its own cathode part
        parts.push(dot([primX, tyA]), dot([primX, tyB]), wire([TA.T.g2, [chA, TA.T.g2[1]], [chA, tyA], [primX, tyA]]), wire([TB.T.g2, [ch, TB.T.g2[1]], [ch, tyB], [primX, tyB]]));
        if (at0) parts.push(dot([chA, pMid]), lbl(chA + 4, pMid - 8, `${TR('UL taps')} ${Math.round(o.x * 100)} %`, 'sm'), lbl(chA + 4, pMid + 18, TR('screens → B+'), 'sm'));
        else parts.push(lbl(ch + 4, pMid + (kb && !shared ? 26 : 4), `${TR('UL taps')} ${Math.round(o.x * 100)} %`, 'sm'));
      } else if (pent && o.mode === 'pent') {
        const ch = TA.T.g2[0] + 24;
        parts.push(wire([TA.T.g2, [ch, TA.T.g2[1]]]), wire([TB.T.g2, [ch, TB.T.g2[1]], [ch, TA.T.g2[1]]]), dot([ch, TA.T.g2[1]]));
        vsRail(ch, TA.T.g2[1]);
      } else if (wind) {
        const wX = coreX2 + 26, wT = pMid - 56, wB = pMid + 56, ch = TA.T.g2[0] + 20, yTop = TR_ + 22, yBot = BR - 22;
        parts.push(coil(wX, wT, pMid - 4, 2, 'right'), coil(wX, pMid + 4, wB, 2, 'right'), wire([[wX, pMid - 4], [wX, pMid + 4]]), dot([wX, pMid]));
        parts.push(wire([TA.T.g2, [ch, TA.T.g2[1]], [ch, yTop], [wX, yTop], [wX, wT]]));     // over the top of the core
        parts.push(wire([TB.T.g2, [ch, TB.T.g2[1]], [ch, yBot], [wX, yBot], [wX, wB]]));     // under the bottom
        parts.push(wire([[wX, pMid], [wX + 30, pMid]])); vsRail(wX + 30, pMid);
        parts.push(lbl(wX + 22, wB + 20, `${TR('screen winding')}`, 'sm'), lbl(wX + 22, wB + 34, `k ${Math.round(o.x * 100)} %`, 'sm'));
        secX = coreX2 + 140;
      } else if (pent) { strap(TA, true); strap(TB, false); }
      const eA = cathode(TA, 2, true, true), eB = cathode(TB, 2, false, false);
      if (shared) {   // one R_k / zener for both: A's lead runs below its grid parts to a bus on the far left, B's along the bottom
        const yA = Math.max(252, eA[1] + 14), yB = yShB, xb = 12, xn = 64;
        parts.push(wire([eA, [eA[0], yA], [xb, yA], [xb, yB], [eB[0], yB], eB]));
        kNet(parts, xn, yB, o, true); parts.push(lbl(xn + 54, yB + 48, TR('shared by both tubes'), 'sm'));
      }
    }
    parts.push(coil(secX, secTop, secBot, 4, 'left')); secondary(parts, secX, secTop, secBot, o.out);
    return `<svg viewBox="0 0 ${W} ${H}" class="schem" role="img" aria-label="${TR('Connection schematic')}">${parts.join('')}</svg>`;
  }
  function secondary(parts, x, y0, y1, out) {
    const sx = x + 70, my = (y0 + y1) / 2;
    parts.push(wire([[x, y0], [sx, y0], [sx, my - 14]]));
    parts.push(wire([[x, y1], [sx, y1], [sx, my + 14]]));
    // speaker symbol
    parts.push(`<rect x="${sx - 7}" y="${my - 14}" width="14" height="28" class="spk"/><polygon points="${sx + 7},${my - 14} ${sx + 24},${my - 24} ${sx + 24},${my + 24} ${sx + 7},${my + 14}" class="spk"/>`);
    parts.push(lbl(sx - 4, y1 + 22, out || TR('Speaker'), 'sm'));
  }
  // ---------- driver stage: common cathode, long-tailed pair, cathodyne ----------
  function driver(o) {
    const parts = [], W = 560, BR = 28, H = o.topo === 'ltp' ? 340 : o.topo === 'cath' ? 330 : 300;
    const vR = (x, y0, y1, lab, left) => { parts.push(wire([[x, y0], [x, y0 + 8]]), `<rect x="${x - 6}" y="${y0 + 8}" width="12" height="${y1 - y0 - 16}" class="res"/>`, wire([[x, y1 - 8], [x, y1]])); if (lab) parts.push(lbl(left ? x - 10 : x + 10, (y0 + y1) / 2 + 4, lab, left ? 'sm end' : 'sm')); };
    const plate = (T, lab, left) => { vR(T.T.p[0], BR, T.T.p[1] - 14, lab, left); parts.push(wire([[T.T.p[0], T.T.p[1] - 14], T.T.p])); return [T.T.p[0], T.T.p[1] - 7]; };
    const capOut = (p, lab) => { const x = p[0], y = p[1]; parts.push(dot(p), wire([p, [x + 20, y]]), capH(x + 20, y), wire([[x + 26, y], [x + 60, y]]), `<polygon points="${x + 60},${y - 4} ${x + 68},${y} ${x + 60},${y + 4}" class="arr"/>`, lbl(x + 72, y + 4, lab, 'sm')); };
    const rail = (x0, x1) => parts.push(wire([[x0, BR], [x1, BR]]), supply(x1, BR, 'B+ ' + o.Vb + ' V', 'bp'));
    if (o.topo === 'cc') {
      const T = tube(250, 150, 40, { label: o.label });
      if (o.fromPre) parts.push(T.svg, inArrow(10, T.T.g1[1], ''), lbl(8, T.T.g1[1] - 20, TR('from preamp'), 'sm'), wire([[44, T.T.g1[1]], [84, T.T.g1[1]]]), capH(84, T.T.g1[1]), wire([[90, T.T.g1[1]], T.T.g1]), lbl(104, T.T.g1[1] + 24, `C_c ${o.fromPre.Cc}`, 'sm end'), lbl(110, T.T.g1[1] + 48, `R_g ${o.fromPre.Rg}`, 'sm end'));
      else parts.push(T.svg, inArrow(40, T.T.g1[1], TR('Input')), wire([[74, T.T.g1[1]], T.T.g1]));
      const xg = 120; parts.push(dot([xg, T.T.g1[1]])); vR(xg, T.T.g1[1], T.T.g1[1] + 60, ''); parts.push(gnd(xg, T.T.g1[1] + 60));
      const po = plate(T, `R_a ${o.Ra}`, true); rail(T.T.p[0], 440);
      if (o.next) { const x = po[0], y = po[1], xr = x + 90; parts.push(dot(po), wire([po, [x + 40, y]]), capH(x + 40, y), wire([[x + 46, y], [x + 124, y]]), `<polygon points="${x + 124},${y - 4} ${x + 132},${y} ${x + 124},${y + 4}" class="arr"/>`, lbl(x + 18, y - 18, `C_c ${o.next.Cc}`, 'sm'), lbl(x + 138, y + 4, TR('to the driver input'), 'sm'), dot([xr, y])); vR(xr, y, y + 58, `R_g ${o.next.Rg}`); parts.push(gnd(xr, y + 58)); }
      else capOut(po, TR('to the output grid'));
      const ky = T.T.k[1]; parts.push(dot([T.T.k[0], ky])); vR(T.T.k[0], ky, ky + 52, `R_k ${o.Rk}`, true); parts.push(gnd(T.T.k[0], ky + 52));
      if (o.Ck) { const xc = T.T.k[0] + 40; parts.push(wire([[T.T.k[0], ky], [xc, ky], [xc, ky + 23]]), capV(xc, ky + 23), wire([[xc, ky + 29], [xc, ky + 52], [T.T.k[0], ky + 52]]), lbl(xc + 14, ky + 30, `C_k ${o.Ck}`, 'sm')); }
    } else if (o.topo === 'cath') {
      const T = tube(230, 140, 40, { label: o.label });
      if (o.fromPre) parts.push(lbl(8, T.T.g1[1] - 20, TR('from preamp'), 'sm'), lbl(8, T.T.g1[1] + 26, `C_c ${o.fromPre.Cc}`, 'sm'));
      parts.push(T.svg, inArrow(30, T.T.g1[1], o.fromPre ? '' : TR('Input')), wire([[64, T.T.g1[1]], [84, T.T.g1[1]]]), capH(84, T.T.g1[1]), wire([[90, T.T.g1[1]], T.T.g1]));
      const po = plate(T, `R_L ${o.Rl}`, true); rail(T.T.p[0], 440);
      capOut(po, TR('to grid A'));
      const ky = T.T.k[1]; capOut([T.T.k[0], ky + 4], TR('to grid B'));
      parts.push(wire([T.T.k, [T.T.k[0], ky + 4]])); vR(T.T.k[0], ky + 4, ky + 40, `R_b ${o.Rb}`); const tap = [T.T.k[0], ky + 40]; parts.push(dot(tap));
      vR(T.T.k[0], ky + 40, ky + 100, `R_L ${o.Rl}`); parts.push(gnd(T.T.k[0], ky + 100));
      const xg = 120; parts.push(dot([xg, T.T.g1[1]])); vR(xg, T.T.g1[1], tap[1], o.fromPre ? `R_g ${o.fromPre.Rg}` : 'R_g'); parts.push(wire([[xg, tap[1]], tap]));
    } else {
      const A = tube(190, 150, 36, { label: o.label + ' 1' }), B = tube(370, 150, 36, { label: o.label + ' 2' }), ky = A.T.k[1] + 16;
      if (o.fromPre) parts.push(lbl(8, A.T.g1[1] - 20, TR('from preamp'), 'sm'), lbl(8, A.T.g1[1] + 24, `C_c ${o.fromPre.Cc}`, 'sm'), lbl(92, A.T.g1[1] + 56, `R_g ${o.fromPre.Rg}`, 'sm end'));
      parts.push(A.svg, B.svg, inArrow(20, A.T.g1[1], o.fromPre ? '' : TR('Input')), wire([[54, A.T.g1[1]], [70, A.T.g1[1]]]), capH(70, A.T.g1[1]), wire([[76, A.T.g1[1]], A.T.g1]));
      const pA = plate(A, `R_a1 ${o.Ra}`, true), pB = plate(B, `R_a2 ${o.Ra2}`, true); rail(A.T.p[0], 470); parts.push(dot([B.T.p[0], BR]));
      capOut(pA, ''); capOut(pB, '');
      parts.push(lbl(pA[0] + 30, pA[1] - 12, TR('to grid A'), 'sm'), lbl(pB[0] + 30, pB[1] - 12, TR('to grid B'), 'sm'));
      // joined cathodes → R_k → tap (grid returns) → R_t → ground
      const xm = (A.T.k[0] + B.T.k[0]) / 2; parts.push(wire([A.T.k, [A.T.k[0], ky], [B.T.k[0], ky], B.T.k]), dot([xm, ky]));
      vR(xm, ky, ky + 44, `R_k ${o.Rk}`, true); const tap = [xm, ky + 44]; parts.push(dot(tap)); vR(xm, ky + 44, ky + 104, `R_t ${o.Rt}`, true); parts.push(gnd(xm, ky + 104));
      const xg1 = 100, xg2 = B.T.g1[0] - 20; parts.push(dot([xg1, A.T.g1[1]]), wire([[xg1, A.T.g1[1]], [xg1, A.T.g1[1] + 12]]), `<rect x="${xg1 - 6}" y="${A.T.g1[1] + 12}" width="12" height="40" class="res"/>`, wire([[xg1, A.T.g1[1] + 52], [xg1, tap[1]], tap]));
      parts.push(wire([B.T.g1, [xg2, B.T.g1[1]]]), dot([xg2, B.T.g1[1]]), wire([[xg2, B.T.g1[1]], [xg2, B.T.g1[1] + 12]]), `<rect x="${xg2 - 6}" y="${B.T.g1[1] + 12}" width="12" height="40" class="res"/>`, wire([[xg2, B.T.g1[1] + 52], [xg2, tap[1] - 0], [xm, tap[1]]]));
      if (o.inMode === 'diff') parts.push(wire([[xg2, B.T.g1[1]], [xg2 - 30, B.T.g1[1]]]), `<polygon points="${xg2 - 30},${B.T.g1[1] - 4} ${xg2 - 22},${B.T.g1[1]} ${xg2 - 30},${B.T.g1[1] + 4}" class="arr"/>`, lbl(xg2 - 52, B.T.g1[1] - 8, TR('Input −'), 'sm'));
      else { const xc = xg2 - 30; parts.push(wire([[xg2, B.T.g1[1]], [xc, B.T.g1[1]], [xc, B.T.g1[1] + 22]]), capV(xc, B.T.g1[1] + 22), wire([[xc, B.T.g1[1] + 28], [xc, B.T.g1[1] + 40]]), gnd(xc, B.T.g1[1] + 40)); }
    }
    return `<svg viewBox="0 0 ${W} ${H}" class="schem" role="img" aria-label="${o.title || TR('Driver stage')}">${parts.join('')}</svg>`;
  }
  // ---------- single-ended cathode drive: driver → interstage transformer → drive winding in the output cathode ----------
  // o: { mode: 'cc'|'cf', s (drive-winding sense, ±1), label, out, Vb, Rk, VG, VGo, ni, Rip, Ris, kfb }
  function kdrive(o) {
    const parts = [], sc = o.screen, W = !sc ? 640 : sc.feed === 'ul' ? 770 : 830, H = 316, cf = o.mode === 'cf', xP = 284, xS = 320, yT = 60, yB = 150;
    const vR = (x, y0, y1, lab, left) => { parts.push(wire([[x, y0], [x, y0 + 8]]), `<rect x="${x - 6}" y="${y0 + 8}" width="12" height="${y1 - y0 - 16}" class="res"/>`, wire([[x, y1 - 8], [x, y1]])); if (lab) parts.push(lbl(left ? x - 10 : x + 10, (y0 + y1) / 2 + 4, lab, left ? 'sm end' : 'sm')); };
    // X_ab in a label is set as a subscript (dy, not baseline-shift, which Firefox ignores)
    const sub = t => t.replace(/\b([nRVk])_(ip|is|i|k|G,o|G|fb|z|s)(?![A-Za-z0-9_])/g, '$1<tspan dy="0.25em" font-size="75%">$2</tspan><tspan dy="-0.1875em">&#8203;</tspan>');
    // interstage transformer: primary left, drive winding right
    parts.push(`<line x1="${xP + 15}" y1="${yT - 8}" x2="${xP + 15}" y2="${yB + 8}" class="core"/><line x1="${xP + 21}" y1="${yT - 8}" x2="${xP + 21}" y2="${yB + 8}" class="core"/>`);
    parts.push(coil(xP, yT, yB, 4, 'left'), coil(xS, yT, yB, 4, 'right'));
    parts.push(lbl(xP - 4, 32, `n_i ${o.ni} : 1`, 'sm'), lbl(xP - 12, yT + 50, `R_ip ${o.Rip}`, 'sm end'), lbl(xS + 22, yT + 50, `R_is ${o.Ris}`, 'sm'));
    parts.push(lbl(xP - 12, yT - 14, TR('interstage'), 'sm end'), lbl(xS + 14, yT - 14, TR('drive winding'), 'sm'));
    // polarity dots: the driver current enters the dotted end of the primary (B+ end for CC, cathode end for CF); the output
    // cathode current enters the dotted end of the drive winding when the DC adds (s = +1), the other end when it cancels
    const pd = (x, y) => `<circle cx="${x}" cy="${y}" r="3.2" class="pdot" style="fill:var(--ink)"/>`;
    parts.push(pd(xP - 12, cf ? yT + 10 : yB - 10), pd(xS + 12, o.s === 1 ? yB - 10 : yT + 10));
    // driver
    const T = tube(150, 170, 36, { label: o.label }), g1 = T.T.g1, ky = T.T.k[1];
    parts.push(T.svg, inArrow(8, g1[1], TR('Input')), wire([[42, g1[1]], g1]), dot([70, g1[1]]));
    if (cf) {
      vR(70, g1[1], g1[1] + 58, ''); parts.push(supply(70, g1[1] + 64, `V_G ${o.VG}`));
      parts.push(wire([T.T.p, [T.T.p[0], 28], [200, 28]]), supply(200, 28, 'B+ ' + o.Vb + ' V', 'bp'));
      parts.push(wire([T.T.k, [T.T.k[0], ky + 22], [196, ky + 22], [196, yT], [xP, yT]]), wire([[xP, yB], [xP, yB + 40]]), gnd(xP, yB + 40));
    } else {
      vR(70, g1[1], g1[1] + 58, ''); parts.push(gnd(70, g1[1] + 58));
      // the plate feeds the top of the primary; its bottom goes to B+
      parts.push(wire([T.T.p, [T.T.p[0], yT], [xP, yT]]), wire([[xP, yB], [xP, yB + 40]]), `<circle cx="${xP}" cy="${yB + 44.5}" r="4.5" class="sup bp"/>`, lbl(xP - 10, yB + 49, 'B+ ' + o.Vb + ' V', 'sm end'));
      parts.push(dot([T.T.k[0], ky]));
      if (o.Vz) {
        // bias split (task 005): a zener (cathode up, in breakdown) over R_s, both bypassed by C_k
        const xk = T.T.k[0], yz = ky + 13;
        parts.push(wire([[xk, ky], [xk, yz - 5]]), `<polygon points="${xk - 6},${yz + 6} ${xk + 6},${yz + 6} ${xk},${yz - 5}" class="zen"/><polyline points="${xk - 8},${yz - 8} ${xk - 6},${yz - 5} ${xk + 6},${yz - 5} ${xk + 8},${yz - 2}" class="w" fill="none"/>`, wire([[xk, yz + 6], [xk, ky + 24]]));
        parts.push(lbl(xk - 12, yz + 4, `V_z ${o.Vz}`, 'sm end'));
        vR(xk, ky + 24, ky + 52, `R_s ${o.Rs}`, true);
      } else vR(T.T.k[0], ky, ky + 52, `R_k ${o.Rk}`, true);
      parts.push(gnd(T.T.k[0], ky + 52));
      const xc = T.T.k[0] + 40; parts.push(wire([[T.T.k[0], ky], [xc, ky], [xc, ky + 23]]), capV(xc, ky + 23), wire([[xc, ky + 29], [xc, ky + 52], [T.T.k[0], ky + 52]]));
    }
    // output tube: cathode on the drive winding, grid at a fixed DC bias, plate to the output transformer
    const O = tube(560, 170, 38, { label: o.out, screen: !!sc });
    parts.push(O.svg, wire([[xS, yT], [350, yT]]), gnd(350, yT));
    parts.push(wire([[xS, yB], [xS, 292], [560, 292], O.T.k]));
    parts.push(wire([O.T.p, [560, 40]]), `<polygon points="${556},${48} ${560},${40} ${564},${48}" class="arr"/>`, lbl(552, 80, TR('to the output transformer'), 'sm end'));
    parts.push(wire([O.T.g1, [420, O.T.g1[1]]]), dot([420, O.T.g1[1]])); vR(420, O.T.g1[1], O.T.g1[1] + 58, ''); parts.push(supply(420, O.T.g1[1] + 64, `V_G,o ${o.VGo}`));
    // screen (task 007): a UL tap goes to the output primary; otherwise supply, (choke), decoupling capacitor, (winding), screen
    if (sc) {
      const g2 = O.T.g2, x = 660, xc = 790;
      if (sc.feed === 'ul') parts.push(wire([g2, [x, g2[1]], [x, 60]]), `<polygon points="${x - 4},68 ${x},60 ${x + 4},68" class="arr"/>`, lbl(x + 10, 76, TR('to the UL tap'), 'sm'), lbl(x + 10, 92, `x ${sc.x}`, 'sm'));
      else {
        const wound = sc.feed === 'wind', yN = 96;
        parts.push(supply(x, 28, `V_s ${sc.Vs}`));
        if (sc.cath) parts.push(wire([[x, 32], [x, 40]]), coil(x, 40, 84, 4, 'left'), wire([[x, 84], [x, yN]]), lbl(x + 10, 66, TR('choke'), 'sm'));
        else parts.push(wire([[x, 32], [x, yN]]));
        parts.push(dot([x, yN]));
        if (wound) parts.push(wire([[x, yN], [x, 106]]), coil(x, 106, 154, 4, 'left'), wire([[x, 154], [x, g2[1]], g2]), lbl(x + 10, 128, TR('screen winding'), 'sm'), lbl(x + 10, 144, `x ${sc.x}`, 'sm'));
        else parts.push(wire([[x, yN], [x, g2[1]], g2]));
        parts.push(wire([[x, yN], [xc, yN], [xc, 112]]), capV(xc, 112));
        if (sc.cath) parts.push(wire([[xc, 118], [xc, 252], [560, 252]]), dot([560, 252]));
        else parts.push(wire([[xc, 118], [xc, 130]]), gnd(xc, 130));
      }
    }
    // ends left of the output tube's envelope, in the free space between the drive winding and the tube
    if (o.kfb > 0) parts.push(lbl(505, O.T.g1[1] - 10, `+ k_fb ${o.kfb} × ${TR('plate signal')}`, 'sm end'));
    return `<svg viewBox="0 0 ${W} ${H}" class="schem" role="img" aria-label="${TR('Cathode drive')}">${sub(parts.join(''))}</svg>`;
  }
  return { draw, driver, kdrive };
})();
