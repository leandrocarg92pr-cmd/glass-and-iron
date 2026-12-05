// ---------- driver stage and voltage gain: the stage before the output tubes ----------
// The driver's outputs must match what the output stage takes: one grid signal (single-ended) or two antiphase signals
// (push-pull). Coupling is capacitive for now; 'dc' and 'xfmr' (an interstage transformer, whose split secondary lets a
// common-cathode stage drive a push-pull pair) are part of the data so the layout already has room for them.
const DRV_TOPOS = [
  { k: 'cc', out: 'se', name: 'Common cathode' },
  { k: 'kdrv', out: 'se', name: 'Cathode drive (interstage transformer)' },
  { k: 'ltp', out: 'diff', name: 'Long-tailed pair' },
  { k: 'cath', out: 'diff', name: 'Cathodyne (split load)' },
  { k: 'xfmr', out: 'diff', name: 'Common cathode into an interstage transformer, split secondary', later: true },
  { k: 'para', out: 'diff', name: 'Floating paraphase', later: true }
];
const DRV_DEF = {
  cc: { key: '12AX7', Vb: 300, Ra: 100, Rk: 1500, Ck: 22 },
  ltp: { key: '12AT7', Vb: 400, Ra: 82, Ra2: 100, Rk: 1000, Rt: 10 },
  cath: { key: '12AU7', Vb: 350, Rl: 47, Rb: 1500 },
  kdrv: { key: 'ECC99', Vb: 250, kmode: 'cc', Iqd: 10, ni: 2, Rip: 400, Ris: 50, kfb: 0 }
};
const DRV_COUPLING = [['cap', 'Capacitive'], ['dc', 'DC (direct)'], ['xfmr', 'Interstage transformer']];
const opsIn = () => S.topo === 'PP' ? 'diff' : 'se';
function ensureDrv() {
  const t = S.tube; if (!t) return null;
  if (!t.drv) t.drv = { on: true, coupling: 'cap', inMode: 'se', Rs: 1, sens: 1, Cgk: '', Cga: '', Vhk: '' };
  const d = t.drv, ok = DRV_TOPOS.find(x => x.k === d.topo && !x.later && x.out === opsIn());
  if (!ok) { d.topo = opsIn() === 'diff' ? 'ltp' : 'cc'; Object.assign(d, DRV_DEF[d.topo]); }
  ['Ra2', 'Rt', 'Rl', 'Rb', 'Ck', 'kmode', 'Iqd', 'ni', 'Rip', 'Ris', 'kfb'].forEach(k => { if (d[k] == null) { const src = Object.values(DRV_DEF).find(o => o[k] != null); d[k] = src[k]; } });
  return d;
}
function drvModel(d) {
  if (TUBE.DRV_PRESETS[d.key]) return TUBE.DRV_PRESETS[d.key];
  const e = d.key && d.key.startsWith('lib:') ? libAll().find(x => 'lib:' + x.id === d.key) : null;
  return e && TUBE.isTri(e.model) ? { ...e.model, name: e.name, Cgk: 2, Cga: 2, Vhk: 200 } : TUBE.DRV_PRESETS['12AX7'];
}
function drvParams() {
  const d = ensureDrv(), M0 = drvModel(d), num = (v, x) => v !== '' && v != null && isFinite(+v) && +v >= 0 ? +v : x;
  const model = { ...M0, Cgk: num(d.Cgk, M0.Cgk), Cga: num(d.Cga, M0.Cga), Vhk: num(d.Vhk, M0.Vhk) };
  return { topo: d.topo, model, Vb: +d.Vb, Ra: d.Ra * 1e3, Ra2: d.Ra2 * 1e3, Rk: +d.Rk, Ck: d.Ck * 1e-6, Rt: d.Rt * 1e3, Rl: d.Rl * 1e3, Rb: +d.Rb,
    Rgn: Math.max(1e3, numOr(S.tube.Rg, 100) * 1e3), Rs: num(d.Rs, 0) * 1e3, inMode: d.topo === 'ltp' && !(S.tube.pre && S.tube.pre.on) ? d.inMode : 'se', coupling: d.coupling };
}
// ---------- preamp: a common-cathode triode ahead of the driver, capacitively coupled into its grid ----------
const PRE_TUBES = ['12AX7', '12AT7'];
const PRE_DEF = { '12AX7': { Ra: 100, Rk: 1500 }, '12AT7': { Ra: 47, Rk: 1000 } };
function ensurePre() {
  const t = S.tube; if (!t) return null;
  const d0 = { on: false, key: '12AX7', Vb: 300, Ra: 100, Rk: 1500, Ck: 22, Cc: 0.047, Rg: 1000, Rs: 10, Cgk: '', Cga: '', Vhk: '' };
  if (!t.pre || typeof t.pre !== 'object') t.pre = {};
  Object.keys(d0).forEach(k => { if (t.pre[k] == null) t.pre[k] = d0[k]; });
  return t.pre;
}
const preOn = () => drvOn() && !kdOn() && !!(S.tube.pre && S.tube.pre.on);
function preParams(drvD, drvB) {
  const p = ensurePre(), M0 = drvModel(p), num = (v, x) => v !== '' && v != null && isFinite(+v) && +v >= 0 ? +v : x;
  const model = { ...M0, Cgk: num(p.Cgk, M0.Cgk), Cga: num(p.Cga, M0.Cga), Vhk: num(p.Vhk, M0.Vhk) }, Rg = p.Rg * 1e3;
  return { topo: 'cc', model, Vb: +p.Vb, Ra: p.Ra * 1e3, Rk: +p.Rk, Ck: p.Ck * 1e-6, Cc: p.Cc * 1e-6, Rg, Rgn: TUBE.drvInputR(drvD, drvB.Q, Rg), Rs: num(p.Rs, 0) * 1e3 };
}
let preMemo = { k: '', r: null }, preBaseMemo = { k: '', b: null };
// the preamp has to deliver the driver's input signal; its output resistance, with the driver's input resistance, is what
// then drives the driver's input capacitance
function preSolve(drvD, drvB, drvNeed) {
  try {
    const D = preParams(drvD, drvB), kb = JSON.stringify(D);
    if (preBaseMemo.k !== kb) preBaseMemo = { k: kb, b: TUBE.driverBase(D) };
    const B = preBaseMemo.b, h = TUBE.coupH(D.Cc, B.ss.Zout[0], D.Rgn, 1000), need = drvNeed / Math.max(Math.hypot(h.r, h.i), 1e-6);
    const k = JSON.stringify([D, Math.round(need * 50) / 50]);
    if (preMemo.k !== k) preMemo = { k, at: TUBE.driverAt(D, B, need) };
    const Zo = B.ss.Zout[0];
    return { ...B, ...preMemo.at, D, need, Zsrc: Zo * D.Rgn / (Zo + D.Rgn), fc: 1 / (2 * Math.PI * D.Cc * (Zo + D.Rgn)) };
  } catch (e) { console.error(e); return null; }
}
let drvMemo = { k: '', r: null }, drvBaseMemo = { k: '', b: null };
function drvOn() { return tubeOn() && S.tube.drv && S.tube.drv.on; }
function drvRun() {
  if (!drvOn() || !tubeRes || kdOn()) return null;   // cathode drive has its own solver (kdRun): it does not drive the output grid
  // the operating point and headroom are cached per driver; the distortion at the required level is refreshed when that level
  // moves by more than ½ V
  const D = drvParams(), need = tubeRes.Vf, kb = JSON.stringify(D), k = JSON.stringify([D, Math.round(need * 2) / 2]);
  try {
    if (drvBaseMemo.k !== kb) drvBaseMemo = { k: kb, b: TUBE.driverBase(D) };
    if (drvMemo.k !== k) drvMemo = { k, at: TUBE.driverAt(D, drvBaseMemo.b, need) };
    const r = { ...drvBaseMemo.b, ...drvMemo.at, D, need, pre: null };
    if (preOn()) { r.pre = preSolve(D, drvBaseMemo.b, r.vinNeed); if (r.pre) r.D = { ...D, Rs: r.pre.Zsrc }; }
    return r;
  } catch (e) { console.error(e); return null; }
}
// the driver feeds the output stage's input network: its output resistance replaces the typed driver resistance
function drvZout() { const r = drvRun(); return r ? Math.max(...r.ss.Zout) : null; }

// ---------- single-ended cathode drive (TUBE.kdrvQ): small signal and operating points only ----------
function kdOn() { return drvOn() && S.tube.drv.topo === 'kdrv' && S.topo !== 'PP'; }
// the output tube must act as a triode: a triode, or a pentode with its screen on the plate
const kdOutOk = () => !!tubeRes && (TUBE.isTri(tubeRes.P.model) || g2Mode(S.tube) === 'tri');
function kdParams() {
  const d = ensureDrv(), r = tubeRes, num = (v, x) => isFinite(+v) && v !== '' && v != null ? +v : x;
  return { mode: d.kmode === 'cf' ? 'cf' : 'cc', model: drvModel(d), Vb: +d.Vb, Iq: num(d.Iqd, 10) / 1e3, ni: num(d.ni, 2), Rip: num(d.Rip, 0), Ris: num(d.Ris, 0), kfb: Math.min(1, num(d.kfb, 0)),
    out: { model: r.P.model, Vb: r.P.Vb, Iq: r.Iq ?? r.P.Iq, RL: r.P.Raa } };
}
let kdMemo = { k: '', r: null };
function kdRun() {
  if (!kdOn() || !tubeRes || !kdOutOk()) return null;
  try { const D = kdParams(), k = JSON.stringify(D); if (kdMemo.k !== k) kdMemo = { k, r: { ...TUBE.kdrvQ(D), D } }; return kdMemo.r; }
  catch (e) { console.error(e); return null; }
}
const KD_MODES = [['cc', 'Common cathode: plate feeds the primary'], ['cf', 'Cathode follower: cathode feeds the primary']];
function kdCtlHTML(d, f, tubes) {
  return `<p class="note" style="margin:0 0 8px">${TR('Cathode drive: the driver works into an interstage transformer whose secondary, the drive winding, sits in the output tube’s cathode. The output grid stays at a fixed DC bias.')}</p>
    <label class="blk">${TR('Driver topology')}<select id="dTopo">${DRV_TOPOS.map(x => `<option value="${x.k}" ${d.topo === x.k ? 'selected' : ''} ${x.later || x.out !== opsIn() ? 'disabled' : ''}>${TR(x.name)}${x.later ? ' · ' + TR('later') : x.out !== opsIn() ? ' · ' + TR('needs a push-pull output stage') : ''}</option>`).join('')}</select></label>
    <div class="blk">${TR('Driver connection')}<div class="seg" role="group" style="flex-wrap:wrap">${KD_MODES.map(([k, l]) => `<button type="button" data-dkm="${k}" aria-pressed="${(d.kmode === 'cf' ? 'cf' : 'cc') === k}">${TR(l)}</button>`).join('')}</div></div>
    <label class="blk">${TR('Tube')}<select id="dTube">${tubes}</select></label>
    <div class="fields">${f('Vb', 'Driver supply B+ (V)')}${f('Iqd', 'Driver idle current I_q (mA)')}${f('ni', 'Interstage ratio n_i, primary : secondary')}${f('Rip', 'Primary copper R_ip (Ω)')}${f('Ris', 'Secondary copper R_is (Ω)')}${f('kfb', 'Plate-to-grid feedback k_fb (0 to 1)')}</div>
    <p class="note" style="margin:0 0 6px">${TR(d.kmode === 'cf' ? 'Bias: the plate sits on B+ and the cathode feeds the primary, whose other end is grounded; the grid returns through its leak to V_G, the voltage that gives the typed idle current (a divider from B+ when positive, a negative supply when negative).' : 'Bias: the primary feeds the plate from B+; a cathode resistor R_k, fully bypassed, gives the typed idle current with the grid returned to ground.')} ${TR('The interstage transformer is ideal: ratio and copper only, no inductances and no frequency response. k_fb is an ideal feedback of the output plate signal into the output grid.')}</p>`;
}
function kdTable(r) {
  if (!r) return '';
  const D = r.D, d = r.d, o = r.o, ss = r.ss, Ld = TUBE.limitsFor(D.model), Lo = TUBE.limitsFor(D.out.model), mA = I => fx(I * 1e3, 2) + ' mA';
  const rows = [
    [TR('Driver idle current'), mA(d.I)],
    [TR('Driver plate / cathode voltage'), `${fx(d.Vp, 1)} V / ${fx(d.Vk, 2)} V`],
    [TR('Driver bias'), D.mode === 'cf' ? `V_G = ${fx(d.VG, 2)} V` : `R_k = ${SI(d.Rk, 'Ω')} ${TR('(bypassed)')}`],
    ['μ_d / r_pd ' + TR('at Q'), `${fx(r.sd.mu, 2)} / ${SI(r.sd.rp, 'Ω')}`],
    [TR('Driver plate dissipation'), fx(r.Pd, 2) + ' W ' + TR('of') + ' ' + (Ld.Pa || D.model.Pa) + ' W'],
    [TR('Output idle current'), mA(o.I)],
    [TR('Output plate / cathode voltage'), `${fx(o.Vp, 1)} V / ${fx(o.Vk, 2)} V`],
    [TR('Output grid bias V_G,o, to ground'), fx(o.VG, 2) + ' V'],
    ['μ_o / r_po ' + TR('at Q'), `${fx(r.so.mu, 2)} / ${SI(r.so.rp, 'Ω')}`],
    [TR('Output plate dissipation'), fx(r.Po, 1) + ' W ' + TR('of') + ' ' + (Lo.Pa || D.out.model.Pa) + ' W'],
    [TR('Driver Thevenin at the output cathode, v_th / v_i'), fx(ss.vth, 3) + ' ×'],
    ['R_th', SI(ss.Rth, 'Ω')],
    [TR('Gain A, driver grid to output plate'), `${fx(ss.A, 3)} × (${fx(20 * Math.log10(ss.A), 1)} dB)`],
    [TR('Output resistance Z_o at the plate'), SI(ss.Zo, 'Ω')],
    [TR('Input resistance at the output cathode Z_in,k'), SI(ss.Zk, 'Ω')],
    [TR('Load on the driver, R_ip + n_i²(R_is + Z_in,k)'), SI(ss.Ld, 'Ω')]];
  const bad = !r.ok ? `<p class="warns">${TR('A tube cannot reach its idle current at these voltages: the values shown are at the limit.')}</p>` : '';
  return `<div class="tblk kv stg"><h3>${TR('Cathode drive')}</h3>${tbl(null, rows)}${bad}<p class="note">${TR('Small signal and operating points only, with R′_L = n_o² R_L the plate load. Power, distortion, drive levels and grid current with cathode drive are not computed yet: the power and distortion figures elsewhere are for the same output stage driven at its grid.')}</p></div>`;
}
function kdFigHTML() {
  if (!kdOutOk()) return `<p class="note">${TR('Cathode drive needs a triode or a triode-connected output tube: choose one, or triode connection, in the Connection tab.')}</p>`;
  const r = kdRun(); if (!r) return '<p class="fatal">' + TR('The driver could not be solved with these values.') + '</p>';
  const D = r.D, svg = SCHEM.kdrive({ mode: D.mode, label: esc(D.model.name.split(' /')[0]), out: esc((D.out.model.name || S.tube.key || '').split(' (')[0]), Vb: Math.round(D.Vb), Rk: fmtR(r.d.Rk) + 'Ω', VG: fx(r.d.VG, 1) + ' V', VGo: fx(r.o.VG, 1) + ' V', ni: fx(D.ni, 2), Rip: fmtR(D.Rip) + 'Ω', Ris: fmtR(D.Ris) + 'Ω', kfb: D.kfb });
  return `<div class="schembox">${svg}</div>${kdTable(r)}`;
}

// ---------- Driver tab ----------
function drvCtlHTML() {
  const d = ensureDrv(), r = drvRun(), M = drvModel(d), wantDiff = opsIn() === 'diff';
  const f = (k, l, ph) => `<label>${l}<input data-dv="${k}" inputmode="decimal" autocomplete="off" value="${d[k] ?? ''}"${ph != null ? ` placeholder="${ph}"` : ''}></label>`;
  const pre = preOn() && r && r.pre;
  const opt = x => { const bad = x.later || x.out !== opsIn(); return `<option value="${x.k}" ${d.topo === x.k ? 'selected' : ''} ${bad ? 'disabled' : ''}>${TR(x.name)}${x.later ? ' · ' + TR('later') : x.out !== opsIn() ? ' · ' + TR(x.out === 'diff' ? 'needs a push-pull output stage' : 'needs a single-ended output stage') : ''}</option>`; };
  const lib = libAll().filter(e => TUBE.isTri(e.model));
  const tubes = `<optgroup label="${TR('Presets')}">${Object.entries(TUBE.DRV_PRESETS).map(([k, m]) => `<option value="${k}" ${d.key === k ? 'selected' : ''}>${m.name}</option>`).join('')}</optgroup>` + (lib.length ? `<optgroup label="${TR('Your library')}">${lib.map(e => `<option value="lib:${e.id}" ${d.key === 'lib:' + e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</optgroup>` : '');
  const on = `<label class="chk" style="margin:0 0 8px"><input type="checkbox" id="dOn" ${d.on ? 'checked' : ''}> ${TR('Use a driver stage')}</label>`;
  if (d.topo === 'kdrv') return `<div class="tctl">${on}${kdCtlHTML(d, f, tubes)}</div>`;
  const parts = d.topo === 'cc' ? `${f('Ra', 'Plate load R_a (kΩ)')}${f('Rk', 'Cathode resistor R_k (Ω)')}${f('Ck', 'Bypass C_k (µF, 0 = unbypassed)')}`
    : d.topo === 'ltp' ? `${f('Ra', 'Plate load R_a1, driven side (kΩ)')}${f('Ra2', 'Plate load R_a2, other side (kΩ)')}${f('Rk', 'Bias resistor R_k (Ω)')}${f('Rt', 'Tail resistor R_t (kΩ)')}`
    : `${f('Rl', 'Load R_L, plate and cathode (kΩ)')}${f('Rb', 'Bias resistor R_b (Ω)')}`;
  return `<div class="tctl">
    ${on}
    <p class="note" style="margin:0 0 8px">${TR(wantDiff ? 'The push-pull output stage takes two antiphase grid signals: the driver needs two outputs.' : 'The single-ended output stage takes one grid signal: the driver needs one output.')}</p>
    <label class="blk">${TR('Driver topology')}<select id="dTopo">${DRV_TOPOS.map(opt).join('')}</select></label>
    <div class="blk">${TR('Coupling to the output grids')}<div class="seg" role="group">${DRV_COUPLING.map(([k, l]) => `<button type="button" data-dcp="${k}" aria-pressed="${d.coupling === k}" ${k !== 'cap' ? 'disabled title="' + TR('later') + '"' : ''}>${TR(l)}</button>`).join('')}</div></div>
    ${d.topo === 'ltp' ? `<div class="blk">${TR('Input')}<div class="seg" role="group"><button type="button" data-din="se" aria-pressed="${d.inMode !== 'diff' || preOn()}">${TR('One grid (single-ended input)')}</button><button type="button" data-din="diff" aria-pressed="${d.inMode === 'diff' && !preOn()}" ${preOn() ? 'disabled title="' + TR('the preamp drives one grid') + '"' : ''}>${TR('Both grids (differential input)')}</button></div></div>` : ''}
    <label class="blk">${TR('Tube')}<select id="dTube">${tubes}</select></label>
    <div class="fields">${f('Vb', 'Driver supply B+ (V)')}${parts}${pre ? `<label>${TR('Source resistance into the driver (kΩ)')}<input disabled value="${fx(r.pre.Zsrc / 1e3, 1)}" title="${TR('from the Preamp tab')}"></label>` : f('Rs', 'Source resistance into the driver (kΩ)')}
      ${f('Cgk', 'C_gk (pF)', M.Cgk)}${f('Cga', 'C_ga (pF)', M.Cga)}${f('Vhk', 'Heater–cathode max (V)', M.Vhk)}</div>
    <p class="note" style="margin:0 0 6px">${TR('Each output is loaded by the output stage’s grid leak R_g, set in the Connection tab')} (${SI(numOr(S.tube.Rg, 100) * 1e3, 'Ω')}). ${TR('Blank capacitances and the heater–cathode limit use typical datasheet values.')}</p>
  </div>`;
}
function drvTable(r) {
  if (!r) return '';
  const D = r.D, two = r.nOut === 2, n = r.Q.I.length, side = j => two ? [TR('output 1'), TR('output 2')][j] : '';
  const rows = [
    [TR('Idle current'), r.Q.I.map(I => fx(I * 1e3, 2) + ' mA').join(' / ')],
    [TR('Plate / cathode voltage'), `${r.Q.Vp.map(v => fx(v, 0)).join(' / ')} V / ${fx(r.Q.Vk, 1)} V`],
    ['μ / r_p at Q', r.ss.s.map(s => `${fx(s.mu, 1)} / ${SI(s.rp, 'Ω')}`).join(' · ')],
    [TR('Gain to each output'), r.gains.map((g, j) => `${fx(g, 2)} ×${two ? ' (' + side(j) + ')' : ''}`).join(' · ')],
    ...(two ? [[TR('Balance, output 2 ÷ output 1'), fx(r.balance, 3)]] : []),
    [TR('Output resistance'), r.ss.Zout.map(z => SI(z, 'Ω')).join(' / ')],
    [TR('Drive the output stage needs, per grid'), fx(r.need, 1) + ' V pk'],
    [TR('Largest clean output (grid current or cutoff)'), fx(r.outMax, 1) + ' V pk' + (r.need > 0 ? ` (${fx(20 * Math.log10(r.outMax / r.need), 1)} dB ${r.outMax >= r.need ? TR('above the need') : TR('short')})` : '')],
    [TR('Input for full drive'), fx(r.vinNeed, 3) + ' V pk (' + fx(r.vinNeed / Math.SQRT2, 3) + ' V rms)'],
    [TR('THD at full drive'), r.thd.map(x => fx(x, 2) + ' %').join(' / ')],
    [TR('Plate dissipation'), r.Pa.map(p => fx(p, 2) + ' W').join(' / ') + ' ' + TR('of') + ' ' + D.model.Pa + ' W']];
  return `<div class="tblk kv stg"><h3>${TR('Driver stage')}</h3>${tbl(null, rows)}</div>`;
}
function drvFigHTML() {
  const d = ensureDrv(), r = drvRun(); if (!d.on) return `<p class="note">${TR('No driver stage: the output stage is driven directly; set the driver resistance in the Connection tab.')}</p>`;
  if (kdOn()) return kdFigHTML();
  if (!r) return '<p class="fatal">' + TR('The driver could not be solved with these values.') + '</p>';
  const D = r.D, svg = SCHEM.driver({ topo: D.topo, label: esc(D.model.name.split(' /')[0]), Vb: Math.round(D.Vb), Ra: fmtR(D.Ra) + 'Ω', Ra2: fmtR(D.Ra2) + 'Ω', Rk: fmtR(D.Rk) + 'Ω', Ck: D.Ck > 0 ? fmtC(D.Ck) + 'F' : 0, Rt: fmtR(D.Rt) + 'Ω', Rl: fmtR(D.Rl) + 'Ω', Rb: fmtR(D.Rb) + 'Ω', inMode: D.inMode, fromPre: r.pre ? { Cc: fmtC(r.pre.D.Cc) + 'F', Rg: fmtR(r.pre.D.Rg) + 'Ω' } : null });
  return `<div class="schembox">${svg}</div><div class="fig"><canvas id="cDrv" role="img" aria-label="${TR('Driver load line')}"></canvas></div><div class="legend" id="dLegend"></div>`;
}
function drawDrv() { drawStage($('#cDrv'), drvRun(), '#dLegend'); }
function drawStage(cv, r, lgSel) {
  if (!cv || !r) return;
  const D = r.D, M = D.model, Vmax = Math.ceil(Math.max(D.Vb, Math.min(TUBE.limitsFor(M).Va, 2 * D.Vb)) * 1.05 / 50) * 50, Q = r.Q;
  const Rdc = D.topo === 'cc' ? D.Ra + D.Rk : D.topo === 'cath' ? 2 * D.Rl + D.Rb : D.Ra + 2 * (D.Rk + D.Rt);
  const L = TUBE.limitsFor(M); let Imax = Math.max(...Q.I) * 1e3 * 3;
  if (L.Ik > Imax / 1.1 && L.Ik <= 3 * Imax) Imax = L.Ik * 1.15;   // stretch to show the DC rating when it is not far off
  const cut = D.Vb / Math.max(M.mu, 1), step = niceStep(cut / 1.6), grids = [];
  for (let g = 0; g >= -cut * 1.05 && grids.length < 14; g -= step) grids.push(+g.toFixed(3));
  const vs = Array.from({ length: 121 }, (_, i) => Vmax * i / 120), series = grids.map(g => ({ x: vs, y: vs.map(v => TUBE.currents(M, g, 0, v)[0] * 1e3), c: '--mute', w: 1.1 }));
  // DC load line (plate-to-cathode) and the swing at full drive, first triode
  series.push({ x: [0, D.Vb], y: [D.Vb / Rdc * 1e3, 0], c: '--c2', w: 1.6, dash: 1 });
  const loc = TUBE.drvLocus(D, Q, r.vinNeed, 48);
  if (loc) series.push({ x: loc.v, y: loc.i.map(i => i * 1e3), c: '--acc', w: 2.6 });
  const Vq = Q.Vp[0] - Q.Vk, ymax = Math.max(1, Math.ceil(Imax)), lim = limitLines(M, Vmax, ymax); series.push(...lim.series);
  plot(cv, { x: { min: 0, max: Vmax, label: 'plate-to-cathode voltage (V)' }, y: { min: 0, max: ymax, label: 'plate current (mA)' }, series,
    pts: [{ x: Vq, y: Q.I[0] * 1e3, c: '--acc', label: 'Q ' + fx(Vq, 0) + ' V, ' + fx(Q.I[0] * 1e3, 2) + ' mA' }],
    over: (g, X, Y, Y2, b) => { g.font = '11px Geist, sans-serif'; g.textAlign = 'right'; series.slice(0, grids.length).forEach((s, j) => { let i = s.y.length - 1; while (i > 0 && !(s.y[i] < Imax * 0.97)) i--; const yy = Y(s.y[i]) - 4; if (yy > b.y1 + 8 && yy < b.y0 - 2 && s.y[i] > Imax * 0.03) { g.fillStyle = css('--mute'); g.fillText(grids[j] + ' V', Math.min(X(vs[i]), b.x1 - 2), yy); } }); lim.over(g, X, Y, b); } });
  const lg = $(lgSel); if (lg) lg.innerHTML = legend([['--mute', TR('Plate curves, V_gk step') + ' ' + step + ' V'], ['--c2', TR('DC load line'), 1], ['--acc', TR(lgSel === '#pLegend' ? 'Swing at full drive' : 'Swing at full drive, first triode')], ...lim.legendItems]).replace('class="legend"', 'style="display:contents"');
}

// ---------- Preamp tab ----------
function preCtlHTML() {
  const p = ensurePre(), M = drvModel(p);
  const f = (k, l, ph) => `<label>${TR(l)}<input data-pv="${k}" inputmode="decimal" autocomplete="off" value="${p[k] ?? ''}"${ph != null ? ` placeholder="${ph}"` : ''}></label>`;
  const lib = libAll().filter(e => TUBE.isTri(e.model));
  const tubes = `<optgroup label="${TR('Presets')}">${PRE_TUBES.map(k => `<option value="${k}" ${p.key === k ? 'selected' : ''}>${TUBE.DRV_PRESETS[k].name}</option>`).join('')}</optgroup>` + (lib.length ? `<optgroup label="${TR('Your library')}">${lib.map(e => `<option value="lib:${e.id}" ${p.key === 'lib:' + e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</optgroup>` : '');
  return `<div class="tctl">
    <label class="chk" style="margin:0 0 8px"><input type="checkbox" id="pOn" ${p.on ? 'checked' : ''}> ${TR('Use a preamp stage')}</label>
    <p class="note" style="margin:0 0 8px">${TR('An optional common-cathode triode ahead of the driver, coupled into the driver grid through C_c.')}${drvOn() ? '' : ' <b>' + TR('It needs the driver stage: switch that on in the Driver tab.') + '</b>'}</p>
    <label class="blk">${TR('Preamp tube')}<select id="pTube">${tubes}</select></label>
    <div class="fields">${f('Vb', 'Preamp supply B+ (V)')}${f('Ra', 'Plate load R_a (kΩ)')}${f('Rk', 'Cathode resistor R_k (Ω)')}${f('Ck', 'Bypass C_k (µF, 0 = unbypassed)')}
      ${f('Cc', 'Coupling into the driver C_c (µF)')}${f('Rg', 'Driver grid leak R_g (kΩ)')}${f('Rs', 'Source resistance into the preamp (kΩ)')}
      ${f('Cgk', 'C_gk (pF)', M.Cgk)}${f('Cga', 'C_ga (pF)', M.Cga)}${f('Vhk', 'Heater–cathode max (V)', M.Vhk)}</div>
    <p class="note" style="margin:0 0 6px">${TR('Cathode bias: the idle current through R_k sets the grid voltage. Leaving C_k at 0 trades gain for lower distortion. Blank capacitances and the heater–cathode limit use typical datasheet values.')}</p>
  </div>`;
}
function preTable(r) {
  if (!r) return '';
  const D = r.D, db = x => 20 * Math.log10(x);
  const rows = [
    [TR('Idle current'), fx(r.Q.I[0] * 1e3, 2) + ' mA'],
    [TR('Plate / cathode voltage'), `${fx(r.Q.Vp[0], 0)} V / ${fx(r.Q.Vk, 1)} V`],
    ['μ / r_p at Q', `${fx(r.ss.s[0].mu, 1)} / ${SI(r.ss.s[0].rp, 'Ω')}`],
    [TR('Gain into the driver'), `${fx(r.gains[0], 2)} × (${fx(db(r.gains[0]), 1)} dB)`],
    [TR('Output resistance'), SI(r.ss.Zout[0], 'Ω')],
    [TR('Driver input resistance it drives'), SI(D.Rgn, 'Ω')],
    [TR('Coupling corner into the driver'), SI(r.fc, 'Hz')],
    [TR('Drive the driver needs'), fx(r.need, 2) + ' V pk'],
    [TR('Largest clean output (grid current or cutoff)'), fx(r.outMax, 1) + ' V pk' + (r.need > 0 ? ` (${fx(db(r.outMax / r.need), 1)} dB ${r.outMax >= r.need ? TR('above the need') : TR('short')})` : '')],
    [TR('Input for full drive'), fx(r.vinNeed * 1e3, 1) + ' mV pk (' + fx(r.vinNeed / Math.SQRT2 * 1e3, 1) + ' mV rms)'],
    [TR('Largest clean input'), fx(r.vinMax, 2) + ' V pk (' + fx(r.vinMax / Math.SQRT2, 2) + ' V rms)'],
    [TR('THD at full drive'), fx(r.thd[0] || 0, 3) + ' %'],
    [TR('Plate dissipation'), fx(r.Pa[0], 2) + ' W ' + TR('of') + ' ' + D.model.Pa + ' W']];
  return `<div class="tblk kv stg"><h3>${TR('Preamp stage')}</h3>${tbl(null, rows)}</div>`;
}
function preFigHTML() {
  const p = ensurePre();
  if (!p.on) return `<p class="note">${TR('No preamp stage: the signal goes straight into the driver.')}</p>`;
  if (!drvOn()) return `<p class="note">${TR('It needs the driver stage: switch that on in the Driver tab.')}</p>`;
  if (kdOn()) return `<p class="note">${TR('The preamp is not available with cathode drive yet.')}</p>`;
  const dr = drvRun(), r = dr && dr.pre; if (!r) return '<p class="fatal">' + TR('The preamp could not be solved with these values.') + '</p>';
  const D = r.D, svg = SCHEM.driver({ topo: 'cc', title: TR('Preamp stage'), label: esc(D.model.name.split(' /')[0]), Vb: Math.round(D.Vb), Ra: fmtR(D.Ra) + 'Ω', Rk: fmtR(D.Rk) + 'Ω', Ck: D.Ck > 0 ? fmtC(D.Ck) + 'F' : 0, next: { Cc: fmtC(D.Cc) + 'F', Rg: fmtR(D.Rg) + 'Ω' } });
  return `<div class="schembox">${svg}</div><div class="fig"><canvas id="cPre" role="img" aria-label="${TR('Preamp load line')}"></canvas></div><div class="legend" id="pLegend"></div>${preTable(r)}`;
}
function drawPre() { const dr = drvOn() ? drvRun() : null; drawStage($('#cPre'), dr && dr.pre, '#pLegend'); }
function preTabHTML() { return `<div class="tgrid sgrid"><div id="preCtl">${preCtlHTML()}</div><div id="preFig">${preFigHTML()}</div></div>`; }
function preRefresh(full) {
  const ctl = $('#preCtl'), fig = $('#preFig');
  if (ctl && full) ctl.innerHTML = preCtlHTML();
  if (fig) { fig.innerHTML = preFigHTML(); const cv = $('#cPre'); if (cv) { charts.delete(cv); drawPre(); } }
}
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (!tg.dataset.pv) return; const p = ensurePre(), k = tg.dataset.pv, raw = tg.value.trim(), n = parseFloat(raw), opt = ['Cgk', 'Cga', 'Vhk'].includes(k);
  if (raw === '' ? !opt : !(isFinite(n) && n >= 0)) return;
  if (['Vb', 'Ra', 'Rk', 'Cc', 'Rg'].includes(k) && !(n > 0)) return;
  p[k] = raw === '' ? '' : n; quickTube(); preRefresh(false);
});
tubeBand.addEventListener('change', e => {
  const tg = e.target; if (tg.id !== 'pOn' && tg.id !== 'pTube') return; const p = ensurePre();
  if (tg.id === 'pOn') p.on = tg.checked; else { p.key = tg.value; Object.assign(p, PRE_DEF[p.key] || {}); }
  quickTube(); preRefresh(true);
});

// ---------- Voltage gain tab ----------
function gainChain() {
  const r = tubeRes; if (!r || kdOn()) return null; const dr = drvOn() ? drvRun() : null;
  const out = S.W.find(w => w.role === 'out'), Z = out && out.spec === 'Z' ? +out.val : 8, P = r.P1max, pp = r.P.topo === 'PP';
  const Vg = r.Vf, Vpri = Math.sqrt(2 * P * r.P.Raa), Vspk = Math.sqrt(2 * P * Z);
  const st = [];
  const pre = dr && dr.pre;
  if (pre) st.push({ name: TR('Preamp') + ' (' + esc(pre.D.model.name.split(' /')[0]) + ')', vin: pre.vinNeed, vout: dr.vinNeed });
  if (dr) st.push({ name: TR('Driver') + ' (' + TR(DRV_TOPOS.find(x => x.k === dr.D.topo).name) + ')', vin: dr.vinNeed, vout: Vg });
  st.push({ name: TR('Output stage, grid to ' + (pp ? 'plate to plate' : 'plate')), vin: Vg, vout: Vpri });
  st.push({ name: TR('Output transformer'), vin: Vpri, vout: Vspk });
  const vin = pre ? pre.vinNeed : dr ? dr.vinNeed : Vg;
  return { st, vin, Vspk, P, Z, dr };
}
function kdGainHTML() {
  const r = kdRun(); if (!r) return `<p class="note">${kdOutOk() ? TR('The driver could not be solved with these values.') : TR('Cathode drive needs a triode or a triode-connected output tube: choose one, or triode connection, in the Connection tab.')}</p>`;
  const out = S.W.find(w => w.role === 'out'), Z = out && out.spec === 'Z' ? +out.val : 8, no = Math.sqrt(r.D.out.RL / Z), A = r.ss.A, db = x => 20 * Math.log10(x);
  return `<div class="tgrid sgrid"><div class="tctl"><p class="note">${TR('Cathode drive: only the small-signal gain is computed for now. The levels at full power, the input sensitivity and the margin against the target come with the large-signal model for this connection.')}</p></div>
    <div>${tbl([TR('Stage'), TR('Gain'), 'dB'], [[TR('Driver and output stage, driver grid to output plate'), fx(A, 3) + ' ×', fx(db(A), 1)], [TR('Output transformer'), fx(1 / no, 4) + ' ×', fx(db(1 / no), 1)], [TR('Driver grid to speaker'), fx(A / no, 3) + ' ×', fx(db(A / no), 1)]])}</div></div>`;
}
function gainHTML() {
  if (kdOn()) return kdGainHTML();
  const c = gainChain(); if (!c) return '<p class="fatal">The tube stage could not be solved with these values.</p>';
  const d = ensureDrv(), rms = v => v / Math.SQRT2, db = x => 20 * Math.log10(x), sens = rms(c.vin), tgt = +d.sens > 0 ? +d.sens : 1;
  const tot = c.Vspk / c.vin, margin = db(tgt / sens);
  const blocks = [[TR('Input'), sens], ...c.st.map(s => [s.name, rms(s.vout)])];
  const flow = `<div class="gflow">${blocks.map(([n, v], i) => `${i ? `<div class="garr"><span>×${fx(c.st[i - 1].vout / c.st[i - 1].vin, c.st[i - 1].vout / c.st[i - 1].vin < 10 ? 2 : 1)}</span><span>${fx(db(c.st[i - 1].vout / c.st[i - 1].vin), 1)} dB</span></div>` : ''}<div class="gblk"><b>${fx(v, v < 1 ? 3 : 1)} V rms</b><span>${n}</span></div>`).join('')}</div>`;
  const rows = c.st.map(s => [s.name, `${fx(rms(s.vin), 3)} → ${fx(rms(s.vout), 2)} V rms`, `${fx(s.vout / s.vin, 2)} ×`, `${fx(db(s.vout / s.vin), 1)} dB`]);
  rows.push([TR('Whole chain, input to speaker'), `${fx(sens, 3)} → ${fx(rms(c.Vspk), 2)} V rms`, `${fx(tot, 1)} ×`, `${fx(db(tot), 1)} dB`]);
  const verdict = margin >= 0 ? TR(`${fx(margin, 1)} dB more gain than the target needs: available as global negative feedback (feedback factor ${fx(Math.pow(10, margin / 20), 1)}), or to be taken up by a volume control.`)
    : TR(`${fx(-margin, 1)} dB short of the target: add a preamp stage (or a higher-μ driver) with at least ${fx(Math.pow(10, -margin / 20), 1)} × more gain.`);
  const clip = c.dr && c.dr.outMax < c.dr.need ? `<p class="warns">${TR(`The driver clips before the output stage reaches full drive: about ${fx(c.P * Math.pow(c.dr.outMax / c.dr.need, 2), 1)} W of ${fx(c.P, 1)} W.`)}</p>` : '';
  const p = c.dr && c.dr.pre, pclip = p && p.outMax < p.need ? `<p class="warns">${TR('The preamp clips before the output stage reaches full drive.')}</p>` : '';
  return `<div class="tgrid sgrid"><div class="tctl"><div class="fields"><label>${TR('Target input sensitivity for full power (V rms)')}<input data-dv="sens" inputmode="decimal" autocomplete="off" value="${d.sens ?? 1}"></label></div>
    <p class="note">${TR('Full power here is the output stage at its maximum drive')}: ${fx(c.P, 1)} W ${TR('into')} ${c.Z} Ω.${c.dr ? '' : ' ' + TR('No driver stage: the input is the output-stage grid.')}</p></div>
    <div>${flow}${tbl([TR('Stage'), TR('Level at full power'), TR('Gain'), 'dB'], rows)}<p class="note">${TR('Sensitivity')} ${TR(fx(sens, 3) + ' V rms')} ${TR('against a target of')} ${TR(fx(tgt, 2) + ' V rms')}. ${verdict}</p>${clip}${pclip}</div></div>`;
}

// ---------- hooks: tabs, events, readouts, diagnostics, response ----------
function drvTabHTML() { return `<div class="tgrid sgrid"><div id="drvCtl">${drvCtlHTML()}</div><div id="drvFig">${drvFigHTML()}</div></div>`; }
function drvRefresh(full) {
  const ctl = $('#drvCtl'), fig = $('#drvFig'), g = $('#gainBox');
  if (ctl && full) ctl.innerHTML = drvCtlHTML();
  if (fig) { fig.innerHTML = drvFigHTML(); const cv = $('#cDrv'); if (cv) { charts.delete(cv); drawDrv(); } }
  if (g) g.innerHTML = gainHTML();
}
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (!tg.dataset.dv) return; const d = ensureDrv(), k = tg.dataset.dv, raw = tg.value.trim(), n = parseFloat(raw);
  if (raw === '' ? !['Cgk', 'Cga', 'Vhk'].includes(k) : !(isFinite(n) && n >= 0)) return;
  if (['Vb', 'Iqd', 'ni'].includes(k) && !(n > 0) || k === 'kfb' && n > 1) return;
  d[k] = raw === '' ? '' : n; quickTube(); drvRefresh(false);
});
tubeBand.addEventListener('change', e => {
  const tg = e.target, d = S.tube && S.tube.drv; if (!d) return;
  if (tg.id === 'dOn') d.on = tg.checked;
  else if (tg.id === 'dTopo') { d.topo = tg.value; Object.assign(d, DRV_DEF[d.topo] || {}); }
  else if (tg.id === 'dTube') d.key = tg.value;
  else return;
  quickTube(); drvRefresh(true);
});
tubeBand.addEventListener('click', e => {
  const b = e.target.closest('[data-din],[data-dcp],[data-dkm]'); if (!b || b.disabled) return; const d = ensureDrv();
  if (b.dataset.din) d.inMode = b.dataset.din; else if (b.dataset.dkm) d.kmode = b.dataset.dkm; else d.coupling = b.dataset.dcp;
  quickTube(); drvRefresh(true);
});
{ const uT = updateTubeView; updateTubeView = function () { uT(); drvRefresh(false); preRefresh(false); }; }
