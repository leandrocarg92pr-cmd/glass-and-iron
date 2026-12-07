// ---------- driver stage and voltage gain: the stage before the output tubes ----------
// The driver's outputs must match what the output stage takes: one grid signal (single-ended) or two antiphase signals
// (push-pull). Coupling is capacitive for now; 'dc' and 'xfmr' (an interstage transformer, whose split secondary lets a
// common-cathode stage drive a push-pull pair) are part of the data so the layout already has room for them.
// The cathode-driven output stage (task 006) is a topology of the Connection card (S.tube.conn = 'cd', its fields in
// S.tube.cd); the old Driver-tab entry 'kdrv' is retired and moved on load (migrateKd in ui.js).
const DRV_TOPOS = [
  { k: 'cc', out: 'se', name: 'Common cathode' },
  { k: 'ltp', out: 'diff', name: 'Long-tailed pair' },
  { k: 'cath', out: 'diff', name: 'Cathodyne (split load)' },
  { k: 'xfmr', out: 'diff', name: 'Common cathode into an interstage transformer, split secondary', later: true },
  { k: 'para', out: 'diff', name: 'Floating paraphase', later: true }
];
const DRV_DEF = {
  cc: { key: '12AX7', Vb: 300, Ra: 100, Rk: 1500, Ck: 22 },
  ltp: { key: '12AT7', Vb: 400, Ra: 82, Ra2: 100, Rk: 1000, Rt: 10 },
  cath: { key: '12AU7', Vb: 350, Rl: 47, Rb: 1500 }
};
// the cathode-driven stage's drive part: an EL34 wired as a triode (task 005: 400 V, n_i 2, 200 / 40 Ω); I_dq follows the
// output stage (minimax) when the topology is chosen; kal = drive-stage bias split α (1 = bypassed R_k), kth = the last cancel
// point θ ('' = none); Rgd / RgdMax = the drive stage's grid leak and its datasheet maximum (kΩ, '' = typical); Iqov = I_dq typed
const CD_DEF = { key: 'EL34T', Vb: 400, kmode: 'cc', Iqd: 35, ni: 2, Rip: 200, Ris: 40, kfb: 0, ks: -1, ka2: false, kvmax: '', kvpk: '', kal: 1, kth: '', Rgd: 100, RgdMax: '', Iqov: false, keepBal: false, g2ref: 'gnd' };
function ensureCd() {
  const t = S.tube; if (!t) return null; if (!isObj(t.cd)) t.cd = {};
  Object.keys(CD_DEF).forEach(k => { if (t.cd[k] == null) t.cd[k] = CD_DEF[k]; });
  if (t.conn !== 'cd') t.conn = 'ge';
  return t.cd;
}
const DRV_COUPLING = [['cap', 'Capacitive'], ['dc', 'DC (direct)'], ['xfmr', 'Interstage transformer']];
const opsIn = () => S.topo === 'PP' ? 'diff' : 'se';
function ensureDrv() {
  const t = S.tube; if (!t) return null;
  if (!t.drv) t.drv = { on: true, coupling: 'cap', inMode: 'se', Rs: 1, sens: 1, Cgk: '', Cga: '', Vhk: '' };
  const d = t.drv, ok = DRV_TOPOS.find(x => x.k === d.topo && !x.later && x.out === opsIn());
  if (!ok) { d.topo = opsIn() === 'diff' ? 'ltp' : 'cc'; Object.assign(d, DRV_DEF[d.topo]); }
  ['Ra2', 'Rt', 'Rl', 'Rb', 'Ck'].forEach(k => { if (d[k] == null) { const src = Object.values(DRV_DEF).find(o => o[k] != null); d[k] = src[k]; } });
  return d;
}
function drvModel(d, kd = false) {
  if (TUBE.DRV_PRESETS[d.key]) return TUBE.DRV_PRESETS[d.key];
  // power drivers and library pentodes (triode-connected) are for the cathode-driven stage's drive tube only
  if (kd && TUBE.KD_POWER[d.key]) return TUBE.KD_POWER[d.key];
  const e = d.key && d.key.startsWith('lib:') ? libAll().find(x => 'lib:' + x.id === d.key) : null;
  return e && (TUBE.isTri(e.model) || kd) ? { ...e.model, name: e.name, Cgk: 2, Cga: 2, Vhk: 200 } : kd ? TUBE.KD_POWER.EL34T : TUBE.DRV_PRESETS['12AX7'];
}
function drvParams() {
  const d = ensureDrv(), M0 = drvModel(d), num = (v, x) => v !== '' && v != null && isFinite(+v) && +v >= 0 ? +v : x;
  const model = { ...M0, Cgk: num(d.Cgk, M0.Cgk), Cga: num(d.Cga, M0.Cga), Vhk: num(d.Vhk, M0.Vhk) };
  return { topo: d.topo, model, Vb: +d.Vb, Ra: d.Ra * 1e3, Ra2: d.Ra2 * 1e3, Rk: +d.Rk, Ck: d.Ck * 1e-6, Rt: d.Rt * 1e3, Rl: d.Rl * 1e3, Rb: +d.Rb,
    Rgn: kdOn() ? Math.max(1e3, numOr(ensureCd().Rgd, 100) * 1e3) : Math.max(1e3, numOr(S.tube.Rg, 100) * 1e3), Rs: num(d.Rs, 0) * 1e3, inMode: d.topo === 'ltp' && !(S.tube.pre && S.tube.pre.on) ? d.inMode : 'se', coupling: d.coupling };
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
const preOn = () => drvOn() && !!(S.tube.pre && S.tube.pre.on);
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
  if (!drvOn() || !tubeRes) return null;
  // the operating point and headroom are cached per driver; the distortion at the required level is refreshed when that level
  // moves by more than ½ V. Cathode-driven: the voltage driver feeds the drive stage's grid, to the stage's maximum drive
  const kL = kdOn() ? kdLarge() : null; if (kdOn() && !kL) return null;
  const D = drvParams(), need = kL ? kL.vmax : tubeRes.Vf, kb = JSON.stringify(D), k = JSON.stringify([D, Math.round(need * 2) / 2]);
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

// ---------- single-ended cathode drive (TUBE.kdrvQ small signal, TUBE.kdrvLarge quasi-static large signal) ----------
function kdOn() { return tubeOn() && S.tube.conn === 'cd' && S.topo !== 'PP'; }
// the output tube: a triode, or a pentode / beam tetrode with the screen feed of the Connection card (task 007). While a design
// loads, tubeRes can still be the previous design's: it must be of this design's tube, or a balance record would be keyed to it
const kdOutOk = () => !!tubeRes && !!S.tube && JSON.stringify(tubeRes.P.model) === JSON.stringify(effModel(S.tube));
// screen feed of a pentode output: '' for a triode or a triode strap, where the stage is the three-terminal one
const kdScrMd = () => !tubeRes || TUBE.isTri(tubeRes.P.model) || g2Mode(S.tube) === 'tri' ? '' : g2Mode(S.tube);
const KD_G2REF = [['gnd', 'ground'], ['cath', 'cathode']];
// where the screen supply is decoupled; a UL tap is a wire to the primary, so it has no such choice
function cdG2RefHTML(md) {
  if (md === 'tri') return '';
  const d = ensureCd(), ul = md === 'ul', ref = ul ? 'gnd' : d.g2ref === 'cath' ? 'cath' : 'gnd';
  return `<div class="blk">${TR('Screen decoupled to')}<div class="seg" role="group" aria-label="${TR('Screen decoupled to')}">${KD_G2REF.map(([k, l]) => `<button type="button" data-kg2="${k}" aria-pressed="${ref === k}" ${ul && k === 'cath' ? 'disabled' : ''}>${TR(l)}</button>`).join('')}</div>${ul ? `<span class="note">${TR('The ultralinear tap is a wire to the primary, so the screen is referred to ground.')}</span>` : ''}</div>`;
}
// drive-winding sense: −1 the two DC currents cancel in the interstage core, +1 they add
const kdSense = d => +d.ks === 1 ? 1 : -1;
function kdParams() {
  const d = ensureCd(), r = tubeRes, num = (v, x) => isFinite(+v) && v !== '' && v != null ? +v : x;
  const md = kdScrMd(), scr = md ? { g2feed: md, Vs: r.P.Vs, x: r.P.x, g2ref: md === 'ul' || d.g2ref !== 'cath' ? 'gnd' : 'cath' } : {};
  return { mode: d.kmode === 'cf' ? 'cf' : 'cc', model: drvModel(d, true), Vb: +d.Vb, Iq: num(d.Iqd, 10) / 1e3, ni: num(d.ni, 2), Rip: num(d.Rip, 0), Ris: num(d.Ris, 0), kfb: Math.min(1, num(d.kfb, 0)), s: kdSense(d),
    alpha: d.kmode === 'cf' ? 1 : Math.min(1, Math.max(0, num(d.kal, 1))), out: { model: r.P.model, Vb: r.P.Vb, Iq: r.Iq ?? r.P.Iq, RL: r.P.Raa, ...scr } };
}
let kdMemo = { k: '', r: null };
function kdRun() {
  if (!kdOn() || !tubeRes || !kdOutOk()) return null;
  try { const D = kdParams(), k = JSON.stringify(D); if (kdMemo.k !== k) kdMemo = { k, r: { ...TUBE.kdrvQ(D), D } }; return kdMemo.r; }
  catch (e) { console.error(e); return null; }
}
// large signal: the drive limit (memo per design), then the maximum and the level the sliders set
let kdLimMemo = { k: '', m: null }, kdAtMemo = new Map();
const kdA2 = (d, D) => !!d.ka2 && TUBE.kdA2able(D.out.model);
function kdLarge() {
  const r = kdRun(); if (!r || !r.ok) return null; const d = ensureCd(), D = r.D, a2 = kdA2(d, D);
  try {
    const k = JSON.stringify([D, a2]);
    if (kdLimMemo.k !== k) {
      const m = TUBE.kdrvMax(D, r, { a2, N: 64 }), a1 = a2 ? TUBE.kdrvA1(D, r, m.vmax, { N: 64 }) : null;
      kdLimMemo = { k, m: { ...m, a1v: a1 ? a1.v : null, cmp: TUBE.kdGridCompare(D, r) } }; kdAtMemo = new Map();
    }
    const m = kdLimMemo.m, vlim = m.vmax, num = v => v !== '' && v != null && isFinite(+v);
    const vmax = Math.min(vlim, num(d.kvmax) ? Math.max(0, +d.kvmax) : vlim), vlev = Math.min(vmax, num(d.kvpk) ? Math.max(0, +d.kvpk) : vmax);
    const at = v => { const key = k + '|' + v.toFixed(4); if (!kdAtMemo.has(key)) { if (kdAtMemo.size > 24) kdAtMemo.clear(); kdAtMemo.set(key, TUBE.kdrvLarge(D, r, v)); } return kdAtMemo.get(key); };
    return { r, D, a2, m, vlim, vmax, vlev, Lmax: at(vmax), Llev: at(vlev), La1: m.a1v != null ? at(m.a1v) : null };
  } catch (e) { console.error(e); return null; }
}
const KD_MODES = [['cc', 'Common cathode: plate feeds the primary'], ['cf', 'Cathode follower: cathode feeds the primary']];
const KD_SENSE = [[-1, 'Cancels DC'], [1, 'Adds DC']];
const KD_PWR = 8;   // W: a plate rating at or above this is a power tube in the driver list
function kdTubesHTML(d) {
  const sel = k => d.key === k ? 'selected' : '', lib = libAll().filter(e => e.model && (TUBE.isTri(e.model) || e.model.type)), pa = e => +(e.model.Pa || 0);
  const grp = (lab, items) => items.length ? `<optgroup label="${TR(lab)}">${items.join('')}</optgroup>` : '';
  const pre = Object.entries(TUBE.DRV_PRESETS).map(([k, m]) => `<option value="${k}" ${sel(k)}>${m.name}</option>`), pw = Object.entries(TUBE.KD_POWER).map(([k, m]) => `<option value="${k}" ${sel(k)}>${m.name}</option>`);
  const lo = (f) => lib.filter(f).map(e => `<option value="lib:${e.id}" ${sel('lib:' + e.id)}>${esc(e.name)}${TUBE.isTri(e.model) ? '' : ' · ' + TR('triode-connected')}</option>`);
  return grp('Small signal', pre) + grp('Power', pw) + grp('Your library, small signal', lo(e => pa(e) < KD_PWR)) + grp('Your library, power', lo(e => pa(e) >= KD_PWR));
}
function kdSliderHTML(k, l, max, v) {
  return `<div class="sl"><label for="ks_${k}">${TR(l)}</label><div class="slr"><input type="range" id="ks_${k}" data-kd="${k}" min="0" max="${+max.toFixed(2)}" step="0.05" value="${+v.toFixed(2)}"><input class="sv" id="kn_${k}" data-kd="${k}" inputmode="decimal" autocomplete="off" value="${+v.toFixed(2)}" aria-label="${TR(l)} (V pk)"><span class="svu">V pk</span></div></div>`;
}
// ---------- the cathode-driven stage in the Connection card (task 006) ----------
// output part: E_b, I_o, R'_L on the tube stage's own fields (Vb, Iq, Raa); drive part: S.tube.cd
function cdConnHTML(fsb) {
  const t = S.tube, d = ensureCd(), r = kdRun(), ay = !!tubeRes && TUBE.kdA2able(tubeRes.P.model), cf = d.kmode === 'cf', zr = !cf && +d.kal < 1;
  const fo = (k, l, sc) => `<label>${TR(l)}<input data-co="${k}" data-sc="${sc}" inputmode="decimal" autocomplete="off" value="${+((k === 'Raa' ? tubeParams().Raa : t[k]) / sc).toPrecision(6)}"></label>`;
  const fc = (k, l, ph) => `<label>${TR(l)}<input data-cv="${k}" inputmode="decimal" autocomplete="off" value="${d[k] ?? ''}"${ph != null ? ` placeholder="${ph}"` : ''}></label>`;
  const dsd = tubeData({ model: drvModel(d, true) }), rgdPh = dsd ? dsd.RgK : '?';
  const VGo = r ? `<label>${TR('Output grid supply V_G,o (V)')}<input id="cdVGo" disabled value="${fx(r.o.VG, 2)}" title="${TR('the voltage that gives the idle current I_o')}"></label>` : '';
  const ov = d.Iqov ? TR('typed: Minimax or Set I_dq returns it to the balance') : TR('from the DC balance; typing a value overrides it');
  return `<p class="note" style="margin:0 0 8px">${TR('Cathode-driven: a drive stage (a power tube and an interstage transformer) drives the output tube’s cathode through the drive winding; the output grid sits at a fixed DC bias V_G,o. One output stage, one load line card.')}</p>
    <h4 class="fgrp">${TR('Output tube')}</h4>
    <div class="fields">${fo('Vb', 'Output supply E_b (V)', 1)}${fo('Iq', 'Output idle current I_o (mA)', 1e-3)}${fo('Raa', 'Plate load R′_L (Ω)', 1)}${VGo}</div>
    <h4 class="fgrp">${TR('Drive stage')}</h4>
    <label class="blk">${TR('Drive tube')}<select id="cdTube">${kdTubesHTML(d)}</select></label>
    <div class="blk">${TR('Drive stage connection')}<div class="seg" role="group" aria-label="${TR('Drive stage connection')}" style="flex-wrap:wrap">${KD_MODES.map(([k, l]) => `<button type="button" data-dkm="${k}" aria-pressed="${(cf ? 'cf' : 'cc') === k}">${TR(l)}</button>`).join('')}</div></div>
    <div class="fields">${fc('Vb', 'Drive supply E_bd (V)')}${fc('ni', 'Interstage ratio n_i, primary : secondary')}${fc('Rip', 'Primary copper R_ip (Ω)')}${fc('Ris', 'Secondary copper R_is (Ω)')}${fc('kfb', 'Plate-to-grid feedback k_fb (0 to 1)')}${fc('Iqd', 'Drive idle current I_dq (mA)')}</div>
    <p class="note" style="margin:-2px 0 6px"><button type="button" class="btn" data-kdset="minimax" ${kdSense(d) === 1 ? 'disabled title="' + TR('needs the cancelling sense') + '"' : ''}>${TR('Set I_dq')}</button> <span>I_dq: ${ov}</span></p>
    <div class="blk">${TR('Drive winding sense')}<div class="seg" role="group" aria-label="${TR('Drive winding sense')}">${KD_SENSE.map(([k, l]) => `<button type="button" data-dks="${k}" aria-pressed="${kdSense(d) === k}">${TR(l)}</button>`).join('')}</div></div>
    <div class="blk">${TR('Drive stage bias')}<div class="seg" role="group" aria-label="${TR('Drive stage bias')}" style="flex-wrap:wrap"><button type="button" data-kbm="rk" aria-pressed="${!zr}">${TR('Self-bias, bypassed cathode resistor')}</button><button type="button" data-kbm="zr" aria-pressed="${zr}" ${cf ? 'disabled title="' + TR('common cathode only') + '"' : ''}>${TR('Zener plus resistor')}</button></div></div>
    <div class="fields">${zr ? fc('kal', 'Bias split α (0 to 1)') : ''}${fc('Rgd', 'Drive grid leak R_g,d (kΩ)')}${fc('RgdMax', 'Datasheet R_g,d max (kΩ)', rgdPh)}</div>
    <label class="chk" style="margin:6px 0"><input type="checkbox" id="kA2" ${d.ka2 && ay ? 'checked' : ''} ${ay ? '' : 'disabled'}> ${TR('Allow A2 (output grid current)')}${ay ? '' : ' · ' + TR('Ayumi output models only')}</label>
    <h4 class="fgrp">${TR('Output grid')}</h4>
    <div class="fields">${fsb('Rg', 'Grid leak R_g (kΩ)')}${fsb('RgMax', 'Datasheet R_g max (kΩ)', (stageVals(t).d || {}).RgF ?? '?')}</div>
    <p class="note" style="margin:0 0 6px">${TR(cf ? 'Bias: the plate sits on B+ and the cathode feeds the primary, whose other end is grounded; the grid returns through its leak to V_G, the voltage that gives the typed idle current (a divider from B+ when positive, a negative supply when negative).' : 'Bias: the primary feeds the plate from B+; a cathode resistor R_k, fully bypassed, gives the typed idle current with the grid returned to ground.')} ${TR('Two supplies: E_b for the output tube, E_bd for the drive tube; no power-supply analysis yet.')} ${TR('The interstage transformer is ideal: ratio and copper only, no inductances and no frequency response. k_fb is an ideal feedback of the output plate signal into the output grid.')}</p>`;
}
function cdSchemHTML() {
  const r = kdRun(); if (!r) return '<p class="fatal">' + TR('The driver could not be solved with these values.') + '</p>';
  const D = r.D, svg = SCHEM.kdrive({ mode: D.mode, s: D.s, label: esc(D.model.name.split(' /')[0]), out: esc((D.out.model.name || S.tube.key || '').split(' (')[0]), Vb: Math.round(D.Vb), Rk: fmtR(r.d.Rk) + 'Ω', VG: fx(r.d.VG, 1) + ' V', VGo: fx(r.o.VG, 1) + ' V', ni: fx(D.ni, 2), Rip: fmtR(D.Rip) + 'Ω', Ris: fmtR(D.Ris) + 'Ω', kfb: D.kfb,
    ...(D.out.g2feed ? { screen: { feed: D.out.g2feed, cath: D.out.g2feed !== 'ul' && D.out.g2ref === 'cath', Vs: fx(D.out.g2feed === 'ul' ? D.out.Vb : D.out.Vs, 0) + ' V', x: fx(100 * D.out.x, 0) + ' %' } } : {}),
    ...(D.mode !== 'cf' && D.alpha < 1 ? { Vz: fx((1 - D.alpha) * r.d.Vk, 1) + ' V', Rs: fmtR(D.alpha * r.d.Rk) + 'Ω' } : {}) });
  const so = stageOut();
  return `<div class="schembox">${svg}</div><p class="note">${TR('Single-ended, cathode-driven')}: E_b ${fx(D.out.Vb, 0)} V, E_bd ${fx(D.Vb, 0)} V, n_i ${fx(D.ni, 2)}. ${so ? TR('The output transformer is specified from this stage at its maximum drive') + `: P ${SI(so.P1max, 'W')}, R_src = Z_o ${SI(so.ss.Rsrc, 'Ω')}.` : ''}</p>`;
}
// keep the sliders' ranges in step with the limit after a typed change
function kdSyncSliders() {
  const L = kdLarge(); if (!L) return;
  [['kvmax', L.vlim, L.vmax], ['kvpk', L.vmax, L.vlev]].forEach(([k, mx, v]) => { const a = document.getElementById('ks_' + k), b = document.getElementById('kn_' + k); if (a) { a.max = +mx.toFixed(2); if (document.activeElement !== a) a.value = +v.toFixed(2); } if (b && document.activeElement !== b) b.value = +v.toFixed(2); });
}
const KD_WHY = { grid: 'driver grid at 0 V', cutoff: 'driver cutoff (5 % of I_dq)', a1: 'output grid at 0 V (A1 limit)' };
// idle and small-signal values, grouped as the diagnostics: drive stage, output stage, interstage, whole stage
function kdTables(r) {
  if (!r) return '';
  const D = r.D, d = r.d, o = r.o, ss = r.ss, mA = I => fx(I * 1e3, 2) + ' mA', s = D.s === 1 ? 1 : -1;
  const dc0 = D.ni * d.I + s * o.Ik, Ican = o.Ik / D.ni, scr = r.D.out.g2feed;
  const T = (h, rows, extra = '') => `<div class="tblk kv stg"><h3>${TR(h)}</h3>${tbl(null, rows)}${extra}</div>`;
  const bad = !r.ok ? `<p class="warns">${TR('A tube cannot reach its idle current at these voltages: the values shown are at the limit.')}</p>` : '';
  return T('Drive stage', [
    [TR('Driver idle current'), mA(d.I)],
    [TR('Driver plate / cathode voltage'), `${fx(d.Vp, 1)} V / ${fx(d.Vk, 2)} V`],
    [TR('Driver bias'), D.mode === 'cf' ? `V_G = ${fx(d.VG, 2)} V` : `R_k = ${SI(d.Rk, 'Ω')} ${TR('(bypassed)')}`],
    ['μ_d / r_pd ' + TR('at Q'), `${fx(r.sd.mu, 2)} / ${SI(r.sd.rp, 'Ω')}`],
    [TR('Driver plate dissipation, idle'), fx(r.Pd, 2) + ' W ' + TR('of') + ' ' + (D.model.Pa || '?') + ' W'],
    [TR('Load on the driver, R_ip + n_i²(R_is + Z_in,k)'), SI(ss.Ld, 'Ω')]], bad) +
  T('Output stage', [
    [TR('Output idle current'), mA(o.I)],
    [TR('Output plate / cathode voltage'), `${fx(o.Vp, 1)} V / ${fx(o.Vk, 2)} V`],
    [TR('Output grid bias V_G,o, to ground'), fx(o.VG, 2) + ' V'],
    ['μ_o / r_po ' + TR('at Q'), `${fx(r.so.mu, 2)} / ${SI(r.so.rp, 'Ω')}`],
    [TR('Output plate dissipation, idle'), fx(r.Po, 1) + ' W ' + TR('of') + ' ' + (D.out.model.Pa || '?') + ' W'],
    ...(scr ? kdScrIdle(r) : []),
    [TR('Input resistance at the output cathode Z_in,k'), SI(ss.Zk, 'Ω')]]) +
  T('Interstage', [
    [TR('Driver Thevenin at the output cathode, v_th / v_i'), fx(ss.vth, 3) + ' ×'],
    ['R_th', SI(ss.Rth, 'Ω')],
    [TR(s === 1 ? 'Interstage DC at idle, n_i I_dq + I_ok (adds)' : 'Interstage DC at idle, n_i I_dq − I_ok (cancels)'), mA(dc0) + ' ' + TR('per secondary turn')],
    [TR('I_dq that cancels at idle: I_ok / n_i'), mA(Ican)],
    [TR('I_dq from the output stage, least DC residual (minimax)'), `<button type="button" class="btn" data-kdset="minimax" ${s === 1 ? 'disabled title="' + TR('needs the cancelling sense') + '"' : ''}>${TR('Set I_dq')}</button>`]]) +
  T('Whole stage', [
    [TR('Gain A, driver grid to output plate'), `${fx(ss.A, 3)} × (${fx(20 * Math.log10(ss.A), 1)} dB)`],
    [TR('Output resistance Z_o at the plate'), SI(ss.Zo, 'Ω')],
    [TR('Same output tube, its own r_po'), SI(r.so.rp, 'Ω')]], `<p class="note">${TR('Operating points and small signal, with R′_L = n_o² R_L the plate load.')}</p>`);
}
// idle rows of a pentode output: screen current, screen-to-cathode voltage, screen dissipation
function kdScrIdle(r) {
  const o = r.o, M = r.D.out.model;
  return [[TR('Screen current I_g2, idle'), fx(o.I2 * 1e3, 2) + ' mA'], [TR('Screen supply / screen to cathode'), `${fx(o.Vg2, 0)} V / ${fx(o.Vg2k, 1)} V`],
    [TR('Screen dissipation, idle'), fx(r.Pg2, 2) + ' W' + (M.Pg2 > 0 ? ' ' + TR('of') + ' ' + M.Pg2 + ' W' : '')]];
}
// large-signal rows of a pentode output, as [label, value of one solution]
const kdScrRows = () => {
  const mA = I => fx(I * 1e3, 1);
  return [['Screen current, min / mean / max', Z => `${mA(Z.ig2_.min)} / ${mA(Z.ig2_.mean)} / ${mA(Z.ig2_.max)} mA`],
    ['Screen to cathode, min / max', Z => `${fx(Z.vg2k_.min, 0)} / ${fx(Z.vg2k_.max, 0)} V`], ['Screen dissipation', Z => fx(Z.Pg2, 2) + ' W']];
};
// mean power drawn from the output side's supplies: E_b alone, or with the screen's own supply
const kdPinO = (D, Z) => !Z.scr ? D.out.Vb * Z.ip_.mean : D.out.Vb * Z.ip_.mean + (D.out.g2feed === 'ul' ? D.out.Vb : +D.out.Vs) * Z.ig2_.mean;
function kdLargeTable(L) {
  if (!L) return '';
  const a = L.Llev, b = L.Lmax, mA = I => fx(I * 1e3, 1), D = L.D, s = D.s === 1 ? 1 : -1, two = Math.abs(L.vlev - L.vmax) > 1e-3;
  const c = (f) => two ? [f(a), f(b)] : [f(b)];
  const row = (n, f) => [TR(n), ...c(f)];
  const rows = [
    row('Drive at the driver grid', L2 => fx(L2.vi, 2) + ' V pk (' + fx(L2.vi / Math.SQRT2, 2) + ' V rms)'),
    row('Output power P_o', L2 => SI(L2.Po, 'W')),
    row('Fundamental at the output plate', L2 => fx(L2.fund, 1) + ' V pk'),
    row('THD / H2 / H3', L2 => `${fx(L2.thd, 2)} / ${fx(L2.h2, 2)} / ${fx(L2.h3, 2)} %`),
    row('Driver current, min / mean / max', L2 => `${mA(L2.id_.min)} / ${mA(L2.id_.mean)} / ${mA(L2.id_.max)} mA`),
    row('Output plate current, min / mean / max', L2 => `${mA(L2.ip_.min)} / ${mA(L2.ip_.mean)} / ${mA(L2.ip_.max)} mA`),
    ...(b.scr ? kdScrRows().map(([n, f]) => row(n, f)) : []),
    row('Highest V_g,o (output grid to cathode)', L2 => fx(Math.abs(L2.vgkoMax) < 0.05 ? 0 : L2.vgkoMax, 1) + ' V'),
    row('Class', L2 => L2.a2 ? 'A2' : 'A1'),
    ...(L.a2 ? [row('Peak grid current / power into the grid', L2 => L2.a2 ? `${mA(L2.igMax)} mA / ${SI(L2.Pgrid, 'W')}` : '—')] : []),
    row('Share of P_o: driver / output tube', L2 => `${fx(100 * L2.shD, 1)} / ${fx(100 * L2.shO, 1)} %`),
    row('Plate dissipation: driver / output tube', L2 => `${fx(L2.Pdd, 2)} / ${fx(L2.Pdo, 1)} W`),
    row('Driver plate-to-cathode, min / max', L2 => `${fx(L2.vpkd_.min, 0)} / ${fx(L2.vpkd_.max, 0)} V`),
    row('Output plate-to-cathode, min / max', L2 => `${fx(L2.vpko_.min, 0)} / ${fx(L2.vpko_.max, 0)} V`),
    row(s === 1 ? 'Interstage DC, n_i mean(i_d) + mean(i_k)' : 'Interstage DC, n_i mean(i_d) − mean(i_k)', L2 => mA(L2.dcAT) + ' mA')];
  const why = L.m.why.length ? L.m.why.map(w => TR(KD_WHY[w])).join(', ') : TR('no limit found below the search range');
  const head = `<p class="note"><b>${TR('Largest drive')}: ${fx(L.vlim, 2)} V pk</b>, ${TR('limited by')} ${why}.${!L.m.why.length || L.Lmax.ok ? '' : ' ' + TR('The solver did not converge at the maximum.')}</p>`;
  let a2 = '';
  if (L.a2 && L.La1) {
    const p = L.La1, q = L.Lmax, sw = X => fx(X.vpko_.max - X.vpko_.min, 0) + ' V';
    a2 = `<p class="note">${TR('With A2 allowed')}: ${TR('at the A1 limit')} (${fx(p.vi, 2)} V pk) P_o ${SI(p.Po, 'W')}, ${TR('peak plate current')} ${mA(p.ip_.max)} mA, ${TR('plate swing')} ${sw(p)}; ${TR('at the maximum')} (${fx(q.vi, 2)} V pk) P_o ${SI(q.Po, 'W')}, ${mA(q.ip_.max)} mA, ${sw(q)}: ${fx(100 * (q.Po / p.Po - 1), 0)} % ${TR('more power')}.</p>`;
  } else if (L.a2) a2 = `<p class="note">${TR('With A2 allowed: the output grid stays below 0 V up to the maximum, so the stage stays in A1.')}</p>`;
  const cmp = L.m.cmp ? `<p class="note">${TR('Compare: the same output tube, load and bias driven at its grid, to its own A1 onset')}: P_o ${SI(L.m.cmp.Po, 'W')} ${TR('at')} ${fx(L.m.cmp.vg, 1)} V pk ${TR('on the grid')}.</p>` : '';
  return `<div class="tblk kv stg"><h3>${TR('Cathode drive, large signal')}</h3>${head}${tbl(two ? ['', TR('At the level'), TR('At the maximum')] : null, rows)}${a2}${cmp}<p class="note">${TR('Quasi-static: resistive load, ideal interstage and output transformers (ratio and copper only), at 1 kHz with no inductances or capacitances. The driver grid draws no current: the drive stops at its onset.')} ${TR(L.D.out.model.type === 'ayumi' ? (L.D.out.model.Kg > 0 ? 'Output grid current from the model file.' : 'Output grid current assumed (K_g = C/2).') : 'This output model has no grid current: the drive stops at the output grid onset.')}</p></div>`;
}
// ---------- the Load line and quiescent point card of the cathode-driven stage (task 006): one drive, three panes ----------
const cdSwing = X => (Math.max(...X.vk) - Math.min(...X.vk)) / 2;   // output cathode swing, V pk
// the drive budget: which limit comes first, and how far the others are at the maximum
function cdBudget(L) {
  const X = L.Lmax, D = L.D, mA = I => fx(I * 1e3, 1) + ' mA';
  const why = L.m.why.length ? L.m.why.map(w => TR(KD_WHY[w])).join(', ') : TR('no limit found below the search range');
  const g = -X.vgkdMax, o = -X.vgkoMax;
  return `<b>${TR('Largest drive')}: ${fx(L.vlim, 2)} V pk</b>, ${TR('limited by')} ${why}. ${TR('At the maximum')}: ${TR('drive grid')} ${fx(Math.abs(g) < 0.05 ? 0 : g, 1)} V ${TR('below 0 V')}; ${TR('drive tube current down to')} ${mA(X.id_.min)} (${TR('cutoff mark')} ${mA(0.05 * D.Iq)}); ${TR('output grid')} ${o >= 0 ? fx(Math.abs(o) < 0.05 ? 0 : o, 1) + ' V ' + TR('below 0 V') : fx(-o, 1) + ' V ' + TR('above 0 V (A2)')}.`;
}
function cdSwingTxt(L) { return `${TR('Output cathode swing')}: ${fx(cdSwing(L.Llev), 1)} V pk ${TR('at this level')}, ${fx(cdSwing(L.Lmax), 1)} V pk ${TR('at the maximum')}.`; }
function cdOpHTML() {
  const L = kdLarge(); if (!L) return '<p class="fatal">' + TR('The driver could not be solved with these values.') + '</p>';
  const top = `<div class="tctl cdtop" id="cdTop"><h4 class="fgrp" style="margin-top:0">${TR('Drive, at the drive stage’s grid')}</h4>
    <div id="kdSl">${kdSliderHTML('kvmax', 'Maximum drive at the drive stage grid: the design point', L.vlim, L.vmax) + kdSliderHTML('kvpk', 'Drive level, 0 to the maximum', L.vmax, L.vlev)}</div>
    <p class="note" id="cdSwing" style="margin:2px 0">${cdSwingTxt(L)}</p><p class="note" id="cdBudget" style="margin:2px 0 8px">${cdBudget(L)}</p></div>`;
  return `<div class="cdop">${top}<div id="cdBody">${cdBodyHTML(L)}</div></div>`;
}
function cdBodyHTML(L) {
  const r = L.r, D = L.D, X = L.Llev, Y = L.Lmax, two = Math.abs(L.vlev - L.vmax) > 1e-3, mA = I => fx(I * 1e3, 1) + ' mA';
  const T = rows => tbl(two ? ['', TR('At the level'), TR('At the maximum')] : null, rows.map(([n, f]) => [TR(n), ...(two ? [f(X), f(Y)] : [f(Y)])]));
  const fig = (id, lab, lg) => `<div class="fig tall"><canvas id="${id}" role="img" aria-label="${TR(lab)}"></canvas></div><div class="legend" id="${lg}"></div>`;
  const pane = (h, left, right) => `<h3 class="cdpane">${TR(h)}</h3><div class="tgrid sgrid">${left}<div>${right}</div></div>`;
  const outT = `<div class="tblk kv stg">${T([['Output plate current, min / mean / max', Z => `${mA(Z.ip_.min)} / ${mA(Z.ip_.mean)} / ${mA(Z.ip_.max)}`],
    ['Output plate-to-cathode, min / max', Z => `${fx(Z.vpko_.min, 0)} / ${fx(Z.vpko_.max, 0)} V`], ['Highest V_g,o (output grid to cathode)', Z => fx(Math.abs(Z.vgkoMax) < 0.05 ? 0 : Z.vgkoMax, 1) + ' V'],
    ['Output plate dissipation', Z => fx(Z.Pdo, 1) + ' W'], ...(X.scr ? kdScrRows() : []), ['Class', Z => Z.a2 ? 'A2' : 'A1']])}${tbl(null, [[TR('Output idle current'), mA(r.o.I)], [TR('Output plate / cathode voltage'), `${fx(r.o.Vp, 1)} V / ${fx(r.o.Vk, 2)} V`], [TR('Output grid bias V_G,o, to ground'), fx(r.o.VG, 2) + ' V'], ['μ_o / r_po ' + TR('at Q'), `${fx(r.so.mu, 2)} / ${SI(r.so.rp, 'Ω')}`], ...(X.scr ? kdScrIdle(r) : [])])}</div>`;
  const drvT = `<div class="tblk kv stg">${T([['Driver current, min / mean / max', Z => `${mA(Z.id_.min)} / ${mA(Z.id_.mean)} / ${mA(Z.id_.max)}`],
    ['Driver plate-to-cathode, min / max', Z => `${fx(Z.vpkd_.min, 0)} / ${fx(Z.vpkd_.max, 0)} V`], ['Driver plate dissipation', Z => fx(Z.Pdd, 2) + ' W']])}${tbl(null, [[TR('Driver idle current'), fx(r.d.I * 1e3, 2) + ' mA'], [TR('Driver plate / cathode voltage'), `${fx(r.d.Vp, 1)} V / ${fx(r.d.Vk, 2)} V`], ['μ_d / r_pd ' + TR('at Q'), `${fx(r.sd.mu, 2)} / ${SI(r.sd.rp, 'Ω')}`], [TR('Load on the driver, R_ip + n_i²(R_is + Z_in,k)'), SI(r.ss.Ld, 'Ω')]])}</div>`;
  const io = Z => Z.ip_.mean, idd = Z => Z.id_.mean, Pin = Z => kdPinO(D, Z) + D.Vb * idd(Z), cmp = L.m.cmp, gr = tubeRes;
  const whole = `<div class="tblk kv stg"><h3>${TR('Whole stage')}</h3>${T([['Output power P_o', Z => SI(Z.Po, 'W')], ['THD / H2 / H3', Z => `${fx(Z.thd, 2)} / ${fx(Z.h2, 2)} / ${fx(Z.h3, 2)} %`],
    ['Output supply E_b: current / power', Z => `${mA(io(Z))} / ${fx(D.out.Vb * io(Z), 1)} W`], ...(X.scr ? [['Screen supply: current / power', Z => `${mA(Z.ig2_.mean)} / ${fx(kdPinO(D, Z) - D.out.Vb * io(Z), 2)} W`]] : []), ['Drive supply E_bd: current / power', Z => `${mA(idd(Z))} / ${fx(D.Vb * idd(Z), 1)} W`],
    [X.scr ? 'Efficiency P_o / (all supplies)' : 'Efficiency P_o / (E_b I_o + E_bd I_d)', Z => fx(100 * Z.Po / Math.max(Pin(Z), 1e-9), 1) + ' %'], ['Share of P_o: driver / output tube', Z => `${fx(100 * Z.shD, 1)} / ${fx(100 * Z.shO, 1)} %`]])}
    ${tbl(null, [[TR('Gain A, driver grid to output plate'), `${fx(r.ss.A, 3)} × (${fx(20 * Math.log10(r.ss.A), 1)} dB)`], [TR('Output resistance Z_o at the plate'), SI(r.ss.Zo, 'Ω')],
      [TR('Same output tube grid-driven, to its own A1 onset'), cmp ? `${SI(cmp.Po, 'W')} ${TR('at')} ${fx(cmp.vg, 1)} V pk` : '—'], ...(gr ? [[TR('Same output tube grid-driven, at the tube stage’s maximum drive'), SI(gr.P1max, 'W')]] : [])])}</div>`;
  const B = kdBalOk(D) ? kdBal() : null;
  // a pentode's screen may add windings (UL tap, separate winding): the same one-off rebuild as the grid-driven stage's button
  const wb = X.scr ? `<div class="tblk"><button type="button" class="btn pri" id="tApply">${TR('Rebuild the windings from this stage')}</button><p class="note" id="tApplyMsg">${TR('One-off: splits the primary at an ultralinear tap, or adds a separate screen winding, and copies each winding’s AC and DC current at the maximum drive. Edit freely below.')}</p></div>` : '';
  return pane('Output tube', outT, fig('cKdO', 'Plate plot of the output tube, cathode-driven', 'kdOLegend')) +
    pane('Drive tube', drvT, fig('cKdD', 'Plate plot of the drive tube', 'kdDLegend')) +
    pane('Interaction', whole + wb, `${fig('cKdW', 'Waveforms over one cycle, cathode drive', 'kdWLegend')}${B ? fig('cKdP', 'Output power and THD against drive', 'kdPLegend') : ''}`) + `<div class="cdbal">${kdBalHTML()}</div>`;
}
// plate curves of one tube (triode, or a pentode strapped as a triode), in its own plate-to-cathode frame
// scr: a pentode output ({ D, r }): the curves are at the idle screen-to-cathode voltage (a UL tap moves it with the plate), and
// the grid steps span its grid base, from 0 V (or above, for A2) down to cutoff
function cdCurves(M, Vmax, mu, scr, vgMax = 0) {
  const vs = Array.from({ length: 121 }, (_, i) => Vmax * i / 120);
  if (scr) {
    const r = scr.r, base = Math.max(5, -r.o.Vgk * 2.2), step = niceStep(base / 6), top = Math.max(0, Math.ceil(vgMax / step - 0.3) * step), grids = [];
    for (let g = top; g >= -base && grids.length < 14; g -= step) grids.push(+g.toFixed(3));
    return { step, grids, vs, series: grids.map(g => ({ x: vs, y: vs.map(v => TUBE.kdCurve(scr.D, r, g, v) * 1e3), c: '--mute', w: 1.1 })) };
  }
  const cut = Vmax / Math.max(mu || 5, 1), step = niceStep(cut / 1.6), grids = [];
  for (let g = 0; g >= -cut * 1.05 && grids.length < 14; g -= step) grids.push(+g.toFixed(3));
  return { step, grids, vs, series: grids.map(g => ({ x: vs, y: vs.map(v => TUBE.ipO(M, g, v) * 1e3), c: '--mute', w: 1.1 })) };
}
function cdPlate(cv, o) {
  const { M, Vmax, ymax, mu, loci, Q, lines, lg, strap, scr, vgMax } = o, cu = cdCurves(M, Vmax, mu, scr, vgMax), lim = limitLines(M, Vmax, ymax, strap);
  const hyp = { x: cu.vs, y: cu.vs.map(v => v > 1 ? (+M.Pa || 0) / v * 1e3 : NaN), c: '--c5', w: 2 };
  const series = [...cu.series, ...(M.Pa > 0 ? [hyp] : []), ...lines, ...loci, ...lim.series];
  plot(cv, { x: { min: 0, max: Vmax, label: 'plate-to-cathode voltage (V)' }, y: { min: 0, max: ymax, label: 'plate current (mA)' }, series, pts: [Q],
    over: (g, X, Y, Y2, b) => { g.font = '11px Geist, sans-serif'; g.textAlign = 'right'; cu.series.forEach((s, j) => { let i = s.y.length - 1; while (i > 0 && !(s.y[i] < ymax * 0.97)) i--; const yy = Y(s.y[i]) - 4; if (yy > b.y1 + 8 && yy < b.y0 - 2 && s.y[i] > ymax * 0.03) { g.fillStyle = css('--mute'); g.fillText(cu.grids[j] + ' V', Math.min(X(cu.vs[i]), b.x1 - 2), yy); } }); lim.over(g, X, Y, b); } });
  const el = $('#' + lg); if (el) el.innerHTML = legend([['--mute', TR('Plate curves, V_gk step') + ' ' + cu.step + ' V' + (scr ? ', ' + TR(scr.D.out.g2feed === 'ul' ? 'screen on the tap' : scr.D.out.g2feed === 'wind' && scr.D.out.x > 0 ? 'screen on its winding, following the plate' : 'at the idle screen voltage') : '')], ...(M.Pa > 0 ? [['--c5', `P_a = ${M.Pa} W`]] : []), ...o.items, ...lim.legendItems]).replace('class="legend"', 'style="display:contents"');
}
function cdDraw() {
  const L = kdLarge(); if (!L) return; const D = L.D, r = L.r, X = L.Llev, Y = L.Lmax, close = a => [...a, a[0]];
  chart('cKdO', cvO => {
    const Vmax = Math.ceil(Math.max(D.out.Vb, ...Y.vpko) * 1.08 / 50) * 50, ymax = Math.max(10, Math.ceil(Math.max(...Y.ip) * 1e3 * 1.15 / 10) * 10);
    const a2 = close(X.vgko.map(v => v > 0)), seg = (Z, on) => close(Z.ip.map(i => i * 1e3)).map((v, k, arr) => on(k) ? v : NaN);
    const scr = Y.scr ? { D, r } : null, strap = !scr && !TUBE.isTri(D.out.model);
    cdPlate(cvO, { M: D.out.model, Vmax, ymax, mu: r.so.mu, strap, scr, vgMax: Y.vgkoMax, lines: [],
      loci: [{ x: close(Y.vpko), y: close(Y.ip.map(i => i * 1e3)), c: '--acc', w: 1.5, dash: 1 }, { x: close(X.vpko), y: seg(X, k => !(a2[k] && !(a2[k - 1] === false && a2[k + 1] === false))), c: '--acc', w: 2.8 },
        ...(X.a2 ? [{ x: close(X.vpko), y: seg(X, k => a2[k] || a2[k - 1] || a2[k + 1]), c: '--c3', w: 3.2 }] : [])],
      Q: { x: r.o.Vp - r.o.Vk, y: r.o.I * 1e3, c: '--acc', label: 'Q ' + fx(r.o.Vp - r.o.Vk, 0) + ' V, ' + fx(r.o.I * 1e3, 0) + ' mA' }, lg: 'kdOLegend',
      items: [['--acc', TR('Locus at this level, plate-to-cathode: the cathode moves (dashed: at the maximum)')], ...(X.a2 ? [['--c3', TR('Output tube, A2 (grid current)')]] : [])] });
  });
  chart('cKdD', cvD => {
    const M = D.model, Vq = r.d.Vp - r.d.Vk, Iq = r.d.I, Vmax = Math.ceil(Math.max(D.Vb, ...Y.vpkd) * 1.08 / 50) * 50, ymax = Math.max(10, Math.ceil(Math.max(...Y.id, 2 * Iq) * 1e3 * 1.15 / 10) * 10);
    // DC load: R_ip plus the cathode part that moves with the current (α R_k, none for a cathode follower's bias); AC: the reflected load
    const Rdc = D.Rip + (D.mode === 'cf' ? 0 : D.alpha * r.d.Rk), Rac = r.ss.Ld, line = (R, c, dash) => { const i0 = Iq + Vq / R, v0 = Vq + Iq * R; return { x: [0, v0], y: [i0 * 1e3, 0], c, w: 1.6, dash }; };
    cdPlate(cvD, { M, Vmax, ymax, mu: r.sd.mu, strap: !TUBE.isTri(M), lines: [line(Rdc, '--c2', 1), line(Rac, '--c6', 0)],
      loci: [{ x: close(Y.vpkd), y: close(Y.id.map(i => i * 1e3)), c: '--acc', w: 1.5, dash: 1 }, { x: close(X.vpkd), y: close(X.id.map(i => i * 1e3)), c: '--acc', w: 2.8 }],
      Q: { x: Vq, y: Iq * 1e3, c: '--acc', label: 'Q ' + fx(Vq, 0) + ' V, ' + fx(Iq * 1e3, 1) + ' mA' }, lg: 'kdDLegend',
      items: [['--c2', TR('DC load line') + ` (${SI(Rdc, 'Ω')})`, 1], ['--c6', TR('AC load line, R_ip + n_i²(R_is + Z_in,k)') + ` (${SI(Rac, 'Ω')})`], ['--acc', TR('Locus at this level (dashed: at the maximum)')]] });
  });
  chart('cKdW', cw => {
    const deg = [...X.th.map(t => t * 180 / Math.PI), 360], cl = a => [...a, a[0]];
    plot(cw, { x: { min: 0, max: 360, label: 'phase (degrees)' }, y: { min: 0, label: 'current (mA)' }, y2: { label: 'output plate voltage (V)' }, cursor: true,
      series: [{ x: deg, y: cl(X.id.map(i => i * 1e3)), c: '--c2', w: 2, name: 'i_d', unit: ' mA' }, { x: deg, y: cl(X.ik.map(i => i * 1e3)), c: '--acc', w: 2, name: 'i_k', unit: ' mA' },
        { x: deg, y: cl(X.ig.map(i => i * 1e3)), c: '--c3', w: 2, name: 'I_g', unit: ' mA' }, { x: deg, y: cl(X.vop), c: '--c6', w: 2, axis: 'y2', name: 'v_op', unit: ' V' }] });
    const lg = $('#kdWLegend'); if (lg) lg.innerHTML = legend([['--c6', TR('Output plate voltage v_op (right axis)')], ['--c2', TR('Driver current i_d')], ['--acc', TR('Output cathode current i_k')], ['--c3', TR('Output grid current I_g')]]).replace('class="legend"', 'style="display:contents"');
  });
  const B = kdBalOk(D) ? kdBal() : null;
  if (B) chart('cKdP', cp => {
    const x = B.f.map(f => f * B.vmax);
    plot(cp, { x: { min: 0, max: Math.max(...x), label: 'drive at the drive stage grid (V pk)' }, y: { min: 0, label: 'output power (W)' }, y2: { min: 0, label: 'THD (%)' }, cursor: true,
      series: [{ x, y: B.Po, c: '--acc', w: 2.4, name: 'P_o', unit: ' W' }, { x, y: B.thd.map((v, j) => j && isFinite(v) ? v : NaN), c: '--c2', w: 2, axis: 'y2', name: 'THD', unit: ' %' }], vl: [{ x: L.vlev, c: '--mute' }] });
    const lg = $('#kdPLegend'); if (lg) lg.innerHTML = legend([['--acc', TR('Output power P_o')], ['--c2', TR('THD (right axis)')]]).replace('class="legend"', 'style="display:contents"');
  });
  chart('cKdB', () => drawKdBal());
}
// the Analysis tab with the cathode-driven stage: the voltage driver, the stage's tables in the diagnostics' groups, the comparison
function cdAnaHTML(gr) {
  const r = kdRun(), L = kdLarge(), so = stageOut();
  if (!r) return `<p class="note">${TR('The driver could not be solved with these values.')}</p>`;
  const vd = drvOn() ? preTable(preOn() ? (drvRun() || {}).pre : null) + drvTable(drvRun()) : '';
  const tx = so ? `<div class="tblk kv stg"><h3>${TR('What the transformer sees')}</h3>${tbl(null, [[TR('Power at the maximum drive'), SI(so.P1max, 'W')], [TR('Plate load R′_L'), SI(so.P.Raa, 'Ω')], [TR('Source resistance Z_o (grid-driven r_po)'), `${SI(so.ss.Rsrc, 'Ω')} (${SI(r.so.rp, 'Ω')})`],
    [TR('Primary current, AC rms / DC'), `${fx(so.wind.plate.ac * 1e3, 1)} / ${fx(so.wind.plate.dc * 1e3, 1)} mA`], [TR('Same tube grid-driven: power / primary AC'), gr && gr.wind ? `${SI(gr.P1max, 'W')} / ${fx(gr.wind.plate.ac * 1e3, 1)} mA` : '—']])}<p class="note">${TR('Specification source: the cathode-driven stage at its maximum drive. The copper share inside the cathode feedback is not modelled.')}</p></div>` : '';
  return vd + kdTables(r) + kdLargeTable(L) + tx + gainSummary();
}
// diagnostics in four groups (output stage, drive stage, interstage, whole stage): every task 004/005 check, moved, plus the new ones
const cdVhk = M => +M.Vhk > 0 ? +M.Vhk : +((TUBE.typeOf(M.name).d || {}).Vhk) || 0;
function cdDiag(chk, add, ratingChecks, PB, el) {
  const L = kdLarge(); if (!L) { add('Output stage', 'info', 'Cathode-driven stage', TR('not solved'), '', ''); return; }
  const D = L.D, r = L.r, X = L.Lmax, mx = a => Math.max(...a.map(Math.abs)), d = ensureCd();
  // output stage
  const Pao = +D.out.model.Pa || 0;
  if (Pao > 0) chk('Output stage', 'Output plate dissipation with cathode drive', 100 * Math.max(r.Po, X.Pdo) / Pao, `${fx(Math.max(r.Po, X.Pdo), 1)} W of ${Pao} W`, PB, ' %', true, 100, 'Lower idle current or B+.', 'the larger of idle and maximum drive, % of the rating');
  ratingChecks('Output stage', ['Output plate voltage with cathode drive', 'Output peak plate voltage with cathode drive', 'Output cathode current with cathode drive', 'Output peak cathode current with cathode drive'], TUBE.limitsFor(D.out.model),
    { Vq: r.o.Vp - r.o.Vk, Vpk: X.vpko_.max, Iq: r.o.Ik, Iavg: X.ikc_.mean, Ipk: X.ikc_.max });
  if (X.scr) {
    const M = D.out.model, Vg2R = TUBE.limitsFor(M).Vg2, Pg = Math.max(r.Pg2, X.Pg2);
    if (+M.Pg2 > 0) chk('Output stage', 'Output screen dissipation with cathode drive', 100 * Pg / M.Pg2, `${fx(Pg, 2)} W of ${M.Pg2} W`, PB, ' %', true, 100, 'Lower screen voltage, or less drive into the knee.', 'the larger of idle and maximum drive, % of the rating');
    else add('Output stage', 'info', 'Output screen dissipation with cathode drive', `${fx(Pg, 2)} W`, 'no rating on file', '');
    const one = (name, V, note) => { if (Vg2R > 0) chk('Output stage', name, 100 * V / Vg2R, `${fx(V, 0)} V of ${Vg2R} V`, [80, 92, 100], ' %', true, 100, 'A lower screen supply, or a separate screen winding with less voltage.', note);
      else add('Output stage', 'info', name, `${fx(V, 0)} V`, 'no rating on file', 'If your datasheet gives one, enter it in the Connection tab.'); };
    one('Output screen voltage against the rating', r.o.Vg2k, 'idle screen-to-cathode voltage against the datasheet maximum');
    one('Output peak screen voltage against the rating', X.vg2k_.max, 'highest screen-to-cathode voltage at maximum drive against the datasheet maximum');
    add('Output stage', 'info', 'Output screen current', `${fx(r.o.I2 * 1e3, 2)} mA idle, ${fx(X.ig2_.mean * 1e3, 2)} mA mean, ${fx(X.ig2_.max * 1e3, 1)} mA peak`, 'idle, then mean and peak at maximum drive', '');
    add('Output stage', 'info', 'Screen-to-cathode swing', `${fx(X.vg2k_.min, 0)} to ${fx(X.vg2k_.max, 0)} V`, D.out.g2feed !== 'ul' && D.out.g2ref === 'cath' ? 'screen decoupled to the cathode: the screen follows it' : 'screen referred to ground: the cathode swing reaches the screen-to-cathode voltage', '');
  }
  const hk = (grp, nm, M, V) => { const R = cdVhk(M); if (R > 0) chk(grp, nm, 100 * V / R, `${fx(V, 0)} V of ${R} V`, [60, 80, 95], ' %', true, 100, 'Elevate the heater supply (a DC offset on the heater winding) or use a tube with a higher rating.', 'cathode DC plus the swing, % of the datasheet heater–cathode maximum');
    else add(grp, 'info', nm, `${fx(V, 0)} V`, 'no heater–cathode rating on file', 'A directly heated tube: its filament supply carries the cathode swing.'); };
  hk('Output stage', 'Output heater–cathode voltage', D.out.model, mx(X.vk));
  const v = stageVals(S.tube), Rg = numOr(S.tube.Rg, 0) * 1e3;
  if (v.RgMax != null) chk('Output stage', 'Grid leak against the datasheet maximum', Rg / (v.RgMax * 1e3), `${SI(Rg, 'Ω')} of ${SI(v.RgMax * 1e3, 'Ω')}`, [0.7, 1, 1.2], ' × max', true, null, 'A smaller R_g.', 'above the maximum, grid current can run the tube away');
  else add('Output stage', 'info', 'Grid leak against the datasheet maximum', SI(Rg, 'Ω'), 'datasheet maximum not known', 'Enter R_g max from the datasheet in the Connection tab.');
  add('Output stage', 'info', 'Output grid supply V_G,o', fx(r.o.VG, 2) + ' V', 'the fixed bias that gives I_o', '');
  if (X.a2) add('Output stage', 'yellow', 'Output grid current at maximum drive', `${fx(X.igMax * 1e3, 1)} mA peak, ${SI(X.Pgrid, 'W')} into the grid`, 'class A2', 'The drive winding supplies the grid current; check the grid dissipation rating.');
  add('Output stage', 'info', 'Drive limit', `${fx(L.vlim, 2)} V pk, P_o ${SI(X.Po, 'W')}`, 'limited by ' + (L.m.why.length ? L.m.why.map(w => KD_WHY[w]).join(', ') : 'the search range'), '');
  // drive stage
  const Pd = Math.max(r.Pd, X.Pdd), Pad = +D.model.Pa || 0;
  if (Pad > 0) chk('Drive stage', 'Driver plate dissipation', 100 * Pd / Pad, `${fx(Pd, 2)} W of ${Pad} W`, PB, ' %', true, 100, 'Lower idle current or driver B+.', 'the larger of idle and maximum drive, % of the rating');
  ratingChecks('Drive stage', ['Driver plate voltage against the rating', 'Driver peak plate voltage against the rating', 'Driver cathode current against the DC rating', 'Driver peak cathode current against the rating'], TUBE.limitsFor(D.model),
    { Vq: r.d.Vp - r.d.Vk, Vpk: X.vpkd_.max, Iq: r.d.I, Iavg: X.id_.mean, Ipk: X.id_.max });
  hk('Drive stage', 'Drive tube heater–cathode voltage', D.model, mx(X.dk));
  add('Drive stage', 'info', 'Drive grid headroom at maximum drive', `${fx(Math.max(0, -X.vgkdMax), 1)} V below 0 V`, 'the drive grid draws no current: the drive stops at its onset', '');
  const need = r.o.Ik / D.ni, ratio = Math.round(1e6 * need / Math.max(r.d.I, 1e-12)) / 1e6;
  chk('Drive stage', 'Driver current for the output swing', ratio, `I_ok / n_i ${fx(need * 1e3, 1)} mA against I_dq ${fx(r.d.I * 1e3, 1)} mA`, [0.95, 1.0, 1.1], ' ×', true, null, 'A higher driver idle current I_dq, or a higher ratio n_i.', 'a driver-cutoff warning, not a design target: the driver supplies the output cathode current divided by n_i, so above 1 × it cuts off before a full swing to output cutoff. In A2, or when the DC adds, the upward swing can exceed I_ok, so it is not a bound there');
  if (D.mode !== 'cf') {
    const Id = Math.max(r.d.I, X.id_.mean), Vdk = X.x && isFinite(X.x[2]) ? X.x[2] : r.d.Vk;
    if (D.alpha < 1) add('Drive stage', 'info', 'Drive bias part dissipation', `${TR('zener')} ${fx((1 - D.alpha) * r.d.Vk * Id, 2)} W, R_s ${fx(Id * Id * D.alpha * r.d.Rk, 2)} W`, `V_z I and I² R_s at the larger of idle and maximum drive (V_z ${fx((1 - D.alpha) * r.d.Vk, 1)} V, R_s ${SI(D.alpha * r.d.Rk, 'Ω')})`, 'Rate the parts at twice this.');
    else add('Drive stage', 'info', 'Drive bias part dissipation', `R_k ${fx(Id * Id * r.d.Rk, 2)} W`, `I² R_k at the larger of idle and maximum drive (R_k ${SI(r.d.Rk, 'Ω')})`, 'Rate the part at twice this.');
    add('Drive stage', 'info', 'Drive bias shift at maximum drive', `V_k ${fx(r.d.Vk, 2)} → ${fx(Vdk, 2)} V`, 'the bypassed cathode follows the mean drive current', '');
  }
  const dsd = tubeData({ model: D.model }), Rgd = numOr(d.Rgd, 100) * 1e3, RgdMax = numOr(d.RgdMax, dsd ? dsd.RgK : null);
  if (RgdMax != null) chk('Drive stage', 'Drive grid leak against the datasheet maximum', Rgd / (RgdMax * 1e3), `${SI(Rgd, 'Ω')} of ${SI(RgdMax * 1e3, 'Ω')}`, [0.7, 1, 1.2], ' × max', true, null, 'A smaller R_g,d.', 'above the maximum, grid current can run the tube away');
  else add('Drive stage', 'info', 'Drive grid leak against the datasheet maximum', SI(Rgd, 'Ω'), 'datasheet maximum not known', 'Enter R_g,d max in the Connection tab.');
  // Miller input capacitance of the drive stage with its own gain to the plate (common cathode); a follower's plate is on B+
  const Ad = D.mode === 'cf' ? 0 : r.sd.mu * r.ss.Ld / (r.sd.rp + r.ss.Ld), Cin = ((+D.model.Cgk || 0) + (+D.model.Cga || 0) * (1 + Math.abs(Ad))) * 1e-12;
  const zd = drvOn() ? drvZout() : null, Rs = zd != null ? zd : numOr(ensureDrv().Rs, 1) * 1e3, Rsrc = Rs * Rgd / (Rs + Rgd), fp = 1 / (2 * Math.PI * Math.max(Rsrc, 1) * Math.max(Cin, 1e-15));
  chk('Drive stage', 'Drive stage input pole', fp / 1e3, `${SI(fp, 'Hz')}: C_gk + C_ga(1 + |A_d|) = ${fx(Cin * 1e12, 0)} pF from ${SI(Rsrc, 'Ω')}`, [60, 40, 15], ' kHz', false, null, 'A lower source resistance into the drive grid (a cathode follower or a lower-impedance voltage driver).', `A_d ${fx(Ad, 2)} × to the drive plate; source: ${zd != null ? 'the voltage driver' : 'the source resistance in the Voltage driver tab'}`);
  // interstage
  const B = kdBal(); if (B) {
    add('Interstage', 'info', 'Interstage DC (net)', `${fx(B.d[0], 2)} mA at idle, ${fx(B.d[B.d.length - 1], 2)} mA at maximum drive, max |Δ| ${fx(B.max, 2)} mA`, 'Δ per secondary turn; not graded: the limits come with the interstage transformer card', '');
    add('Interstage', 'info', 'Idle tolerance', `±${fx(B.tol, 1)} mA ${Math.abs(B.d[0]) <= B.tol ? 'covers' : 'does not cover'} Δ at idle (${fx(B.d[0], 2)} mA)`, '±10 % of n_i I_dq and of I_ok, worst case', '');
  }
  if (B && kdStale()) { const b = ensureCd().bal; add('Interstage', 'yellow', 'Interstage balance out of date', `max |Δ| now ${fx(B.max, 2)} mA` + (b.max != null ? ` (was ${fx(b.max, 2)} mA at the last balance)` : ''), 'I_dq was set by the DC balance card for other inputs', 'Press Rebalance on the DC balance card.'); }
  if (D.s === 1) add('Interstage', 'yellow', 'Drive winding adds the DC', `n_i I_dq + I_ok = ${fx((D.ni * r.d.I + r.o.Ik) * 1e3, 1)} mA per secondary turn`, 'the cancelling sense keeps the core free of most of the DC', 'Reverse the drive winding (Cancels DC) unless the core is gapped for the sum.');
  const N = X.id.length, rmsAC = a => { const m = a.reduce((p, q) => p + q, 0) / N; return Math.sqrt(a.reduce((p, q) => p + (q - m) * (q - m), 0) / N); };
  const Pac = D.Rip * rmsAC(X.id) ** 2 + D.Ris * rmsAC(X.ik) ** 2, Pdc = D.Rip * X.id_.mean ** 2 + D.Ris * X.ik_.mean ** 2;
  chk('Interstage', 'Interstage copper loss', 100 * Pac / Math.max(X.Po, 1e-9), `${fx(Pac, 2)} W signal, ${fx(Pdc, 2)} W DC, in R_ip and R_is`, [3, 6, 12], ' %', true, null, 'Lower R_ip and R_is (thicker wire, a larger core).', 'signal power lost in the interstage copper at maximum drive, % of P_o');
  const ep = mx(X.ep);
  add('Interstage', 'info', 'Interstage peak voltage', `${fx(ep, 0)} V pk primary, ${fx(ep / D.ni, 0)} V pk drive winding`, 'at maximum drive; for the winding insulation', '');
  // whole stage
  add('Whole stage', 'info', 'Output power and THD at maximum drive', `${SI(X.Po, 'W')}, THD ${fx(X.thd, 2)} %`, `at ${fx(L.vmax, 2)} V pk on the drive grid`, '');
  add('Whole stage', 'info', 'Gain and output resistance', `A ${fx(r.ss.A, 2)} ×, Z_o ${SI(r.ss.Zo, 'Ω')}`, 'drive grid to output plate, small signal', '');
  const Pin = kdPinO(D, X) + D.Vb * X.id_.mean, Pscr = kdPinO(D, X) - D.out.Vb * X.ip_.mean;
  add('Whole stage', 'info', 'Supplies and efficiency at maximum drive', `E_b ${fx(D.out.Vb * X.ip_.mean, 1)} W, ${X.scr ? TR('screen') + ' ' + fx(Pscr, 2) + ' W, ' : ''}E_bd ${fx(D.Vb * X.id_.mean, 1)} W, ${fx(100 * X.Po / Math.max(Pin, 1e-9), 1)} %`, X.scr ? 'P_o / (all supplies)' : 'P_o / (E_b I_o + E_bd I_d)', '');
  if (L.m.cmp) add('Whole stage', 'info', 'Against grid drive', `${SI(L.m.cmp.Po, 'W')} grid-driven (× ${fx(X.Po / L.m.cmp.Po, 2)})`, 'same output tube, load and bias, to its own A1 onset', '');
  if (!drvOn()) { const sens = L.vmax / Math.SQRT2; add('Whole stage', 'info', 'Input sensitivity', `${fx(sens, 2)} V rms at the drive grid for full power`, 'no voltage driver: switch one on in the Voltage driver tab to grade it against the target', ''); }
}
// one refresh for every view of the composite: Connection fields, the Load line card, the gain tab
function cdRefresh(full) {
  const op = $('#cdOp'); if (!op) return;
  ['#cKdO', '#cKdD', '#cKdW', '#cKdP', '#cKdB'].forEach(q => { const c = $(q); if (c) charts.delete(c); });
  if (full || !$('#cdBody')) op.innerHTML = cdOpHTML();
  else { const L = kdLarge(); if (!L) { op.innerHTML = cdOpHTML(); } else { $('#cdBody').innerHTML = cdBodyHTML(L); const s = $('#cdSwing'), b = $('#cdBudget'); if (s) s.innerHTML = cdSwingTxt(L); if (b) b.innerHTML = cdBudget(L); kdSyncSliders(); } }
  cdDraw();
}

// ---------- interstage DC balance (task 005): Δ(v) = n_i mean(i_d) − mean(i_k) against drive, the cancel point θ, the bias split α
// The current design's curve and two ghosts at the same bias: θ = 0 (I_dq = I_ok / n_i) and θ = 1 (one step of slope n_i)
let kdBalMemo = { k: '', b: null }, kdBalMsg = '';
const kdBalOk = D => D && D.s === -1;
function kdBal() {
  const L = kdLarge(); if (!L || !kdBalOk(L.D)) return null; const D = L.D, r = L.r;
  try {
    const vmax = L.a2 ? null : L.m.vmax, k = JSON.stringify([D, vmax]);
    if (kdBalMemo.k !== k) {
      const c = TUBE.kdrvDC(D, r, { vmax: vmax ?? undefined, keep: true }), dv = c.d, n = dv.length;
      const ghost = Iq => { const Dg = { ...D, Iq }, Rg = TUBE.kdrvQ(Dg); return Rg.ok ? TUBE.kdrvDC(Dg, Rg, { vmax: c.vmax }).d : null; };
      const I0 = r.o.Ik / D.ni, I1 = Math.max(1e-4, D.Iq - dv[n - 1] / 1e3 / D.ni);
      // cancel points: sign changes, and an end of the sweep within 0.01 mA of zero
      const ths = [], e0 = Math.abs(dv[0]) < 0.01, e1 = Math.abs(dv[n - 1]) < 0.01;
      if (e0) ths.push(0);
      for (let j = e0 ? 1 : 0; j < n - (e1 ? 2 : 1); j++) if (dv[j] * dv[j + 1] < 0) ths.push(c.f[j] + (c.f[j + 1] - c.f[j]) * dv[j] / (dv[j] - dv[j + 1]));
      if (e1) ths.push(1);
      const th = ths.length ? ths[0] : null;
      let w = 0; dv.forEach((v, j) => { if (Math.abs(v) > Math.abs(dv[w])) w = j; });
      const tol = 0.1 * (D.ni * D.Iq + r.o.Ik) * 1e3;   // ±10 % of I_dq and of I_ok, worst case
      kdBalMemo = { k, b: { ...c, Po: c.L.map(X => X.Po), thd: c.L.map(X => X.thd), g0: ghost(I0), g1: ghost(I1), th, ths, w, tol, max: Math.max(...dv.map(Math.abs)), rms: Math.sqrt(dv.reduce((p, q) => p + q * q, 0) / n), D, r } };
      delete kdBalMemo.b.L;
    }
    return kdBalMemo.b;
  } catch (e) { console.error(e); return null; }
}
// set I_dq for a balance mode ('minimax', 'clean', 'uniform', 'pushed') or a cancel point θ (a number)
function kdSetIdq(mode) {
  const d = ensureCd(), r = kdRun(); if (!r || !r.ok || !kdBalOk(r.D)) { drvRefresh(true); return; }
  try {
    const L = kdLarge(), o = typeof mode === 'number' && L && !L.a2 ? { vmax: L.m.vmax } : {};
    const B = TUBE.kdrvBalance(r.D, r, mode, o); if (!(B.Idq > 0)) return;
    kdKeepPrev(d); d.Iqd = +(B.Idq * 1e3).toFixed(2); d.kth = typeof mode === 'number' ? mode : ''; d.Iqov = false; kdBalMsg = '';
    kdRecord(d, typeof mode === 'number' ? 'theta' : mode, typeof mode === 'number' ? mode : '');
  } catch (e) { console.error(e); }
  quickTube(); drvRefresh(true); save();
}
function kdFlatten() {
  const d = ensureCd(), r = kdRun(); if (!r || !r.ok) return;
  try {
    const F = TUBE.kdrvFlatten(r.D, r);
    if (!F.ok) { kdBalMsg = { hint: F.hint, d0: F.dAt0 }; drvRefresh(true); return; }
    kdKeepPrev(d); d.kal = +F.alpha.toFixed(4); d.Iqd = +(F.Idq * 1e3).toFixed(2); d.kth = ''; d.Iqov = false; kdBalMsg = '';
    kdRecord(d, 'flat', '');
  } catch (e) { console.error(e); }
  quickTube(); drvRefresh(true); save();
}
// task 006b: the balance record. bal = { mode, theta, alpha, Idq, max, key } is saved by every card action that sets I_dq; key hashes
// every input that moves Δ(v) (the composite's parameters but I_dq, A2, the drive maximum). A different key = out of balance: the card
// offers Rebalance (the saved mode again) and Restore previous (prev: I_dq, α and the record before the last card action, one level).
// No ghost curve: while out of balance I_dq is still the recorded one, so the plot already is that curve. No record (old sessions, a typed I_dq) = never stale. A record with key '' (classic designs) takes the current key on first look.
const kdHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + '.' + s.length.toString(36); };
function kdBalKey() {
  const r = kdRun(); if (!r) return null; const d = ensureCd(), D = { ...r.D }; delete D.Iq;
  return kdHash(JSON.stringify([D, kdA2(d, D), d.kvmax === '' || d.kvmax == null ? '' : +d.kvmax]));
}
function kdKeepPrev(d) { d.prev = { Idq: d.Iqd, alpha: d.kal, kth: d.kth, Iqov: !!d.Iqov, bal: d.bal ? { ...d.bal } : null }; }
function kdRecord(d, mode, theta) {
  const k = kdBalKey(); if (!k) { d.bal = null; return; }
  let max = null; try { const B = kdBal(); if (B) max = B.max; } catch (e) {}
  d.bal = { mode, theta, alpha: d.kal, Idq: d.Iqd, max, key: k };
}
function kdStale() {
  if (!kdOn()) return false; const d = ensureCd(), b = d.bal; if (!isObj(b) || d.Iqov) return false;
  const k = kdBalKey(); if (!k) return false; if (!b.key) { b.key = k; if (b.max == null) { const B = kdBal(); if (B) b.max = B.max; } return false; }
  return b.key !== k;
}
function kdRebalance() {
  const d = ensureCd(), b = d.bal; if (!isObj(b)) return;
  if (d.kmode !== 'cf' && +b.alpha < 1 && b.mode !== 'flat') d.kal = +b.alpha;   // same α for zener bias
  if (b.mode === 'flat') kdFlatten(); else kdSetIdq(b.mode === 'theta' ? +b.theta : b.mode);
}
function kdRestore() {
  const d = ensureCd(), p = d.prev; if (!isObj(p)) return;
  d.Iqd = p.Idq; d.kal = p.alpha; d.kth = p.kth ?? ''; d.Iqov = !!p.Iqov; d.bal = p.bal ? { ...p.bal } : null; d.prev = null; kdBalMsg = '';
  quickTube(); drvRefresh(true); save();
}
let kdAutoBusy = false;
// Keep balanced: a changed input reruns the saved mode instead of showing the marker
function kdAutoBalance() {
  if (kdAutoBusy || !kdOn()) return false; const d = ensureCd(); if (!d.keepBal || !kdStale()) return false;
  kdAutoBusy = true; try { const p = d.prev; kdRebalance(); d.prev = p; } finally { kdAutoBusy = false; } return true;
}
function kdStaleHTML(d) {
  const p = isObj(d.prev), rest = `<button type="button" class="btn" data-kbr="restore" ${p ? '' : 'disabled'}>${TR('Restore previous')}</button>`;
  const keep = `<label class="chk" style="display:inline-flex;align-items:center;gap:6px"><input type="checkbox" id="kdKeep" ${d.keepBal ? 'checked' : ''}> ${TR('Keep balanced')}</label>`;
  if (!kdStale()) return `<div class="row" style="gap:10px;margin:2px 0 8px;align-items:center">${keep}${rest}</div>`;
  return `<p class="warns" role="status" id="kdStale" style="margin:4px 0 6px"><span aria-hidden="true">⚠ </span><span>${TR('Out of balance: I_dq was set for other inputs.')}</span></p>
    <div class="row" style="gap:10px;margin:2px 0 8px;align-items:center"><button type="button" class="btn pri" data-kbr="rebal">${TR('Rebalance')}</button>${rest}${keep}</div>`;
}
const KD_BAL = [['minimax', 'Minimax', 'the smallest worst-case residual over the whole range'], ['clean', 'Clean', 'equal time per dB from −40 dB to maximum'],
  ['uniform', 'Uniform', 'equal weight on every drive amplitude'], ['pushed', 'Pushed', 'weighted by power']];
function kdBalHTML() {
  const L = kdLarge(); if (!L) return '';
  const d = ensureCd(), D = L.D, r = L.r, cf = D.mode === 'cf', zr = !cf && D.alpha < 1, can = kdBalOk(D);
  const head = `<div class="tblk kv stg" id="kdBal"><h3>${TR('DC balance in the interstage')}</h3>`;
  if (!can) return head + `<p class="note">${TR('The DC balance needs the cancelling sense of the drive winding.')}</p></div>`;
  const B = kdBal(); if (!B) return head + `<p class="note">${TR('The driver could not be solved with these values.')}</p></div>`;
  const mA = v => fx(v, 2) + ' mA', n = B.d.length, th = d.kth !== '' && d.kth != null && isFinite(+d.kth) ? +d.kth : null, thv = th ?? B.th ?? 0;
  const bias = `<div class="blk">${TR('Driver bias')}<div class="seg" role="group" aria-label="${TR('Driver bias')}" style="flex-wrap:wrap"><button type="button" data-kbm="rk" aria-pressed="${!zr}">${TR('Self-bias, bypassed cathode resistor')}</button><button type="button" data-kbm="zr" aria-pressed="${zr}" ${cf ? 'disabled title="' + TR('common cathode only') + '"' : ''}>${TR('Zener plus resistor')}</button></div></div>`;
  const zpart = zr ? `<div class="fields"><label>${TR('Bias split α (0 to 1)')}<input data-cv="kal" inputmode="decimal" autocomplete="off" value="${d.kal}"></label></div>
    <p class="note" style="margin:0" data-noi18n>V_z = (1 − α) V_k0 = ${fx((1 - D.alpha) * r.d.Vk, 2)} V, R_s = α R_k = ${SI(D.alpha * r.d.Rk, 'Ω')} (V_k0 ${fx(r.d.Vk, 2)} V, R_k ${SI(r.d.Rk, 'Ω')})</p><p class="note" style="margin:0 0 6px">${TR('The series resistance includes the zener’s dynamic resistance.')}</p>` : '';
  const flat = `<p style="margin:4px 0 8px"><button type="button" class="btn" id="kdFlat" ${cf ? 'disabled' : ''}>${TR('Flatten')}</button> <span class="note">${TR('I_dq = I_ok / n_i (cancels at idle), then the bias split α that cancels at maximum drive too.')}</span></p>${kdBalMsg ? `<p class="warns" role="status"><span>${TR(kdBalMsg.hint)}</span>${kdBalMsg.d0 != null ? ` <span>${TR(`Δ at maximum drive with α = 0: ${fx(kdBalMsg.d0, 2)} mA.`)}</span>` : ''}</p>` : ''}`;
  const slider = `<div class="sl"><label for="ks_kth">${TR('DC cancels at: idle ... full drive')}</label><div class="slr"><input type="range" id="ks_kth" min="0" max="1" step="0.01" value="${fx(thv, 2)}" aria-valuetext="${th == null ? TR('not set') : 'θ ' + fx(th, 2)}"><span class="svu" id="kthV">θ ${th != null ? fx(th, 2) : B.th != null ? '≈ ' + fx(B.th, 2) : '—'}</span></div></div>`;
  const btns = `<div class="kdbal">${KD_BAL.map(([k, l, t]) => `<p style="margin:2px 0"><button type="button" class="btn" data-kbal="${k}">${TR(l)}</button> <span class="note">${TR(t)}</span></p>`).join('')}<p class="note" style="margin:2px 0 8px">${TR('Each mode cancels at the weighted rms drive of its weights; the slider places the cancel point by hand.')}</p></div>`;
  const opt = `<div class="blk">${TR('Optimize for')}<div class="seg" role="group" aria-label="${TR('Optimize for')}"><button type="button" aria-pressed="true">${TR('DC residual')}</button><button type="button" aria-pressed="false" disabled>${TR('Core flux')}</button></div><span class="note">${TR('Core flux comes with the interstage transformer card.')}</span></div>`;
  const rows = [[TR('Driver idle current I_dq'), mA(D.Iq * 1e3)], [TR('Driver current for the output swing, I_ok / (n_i I_dq)'), fx(r.o.Ik / (D.ni * D.Iq), 3) + ' ×'],
    [TR('Δ at idle / at maximum drive'), `${mA(B.d[0])} / ${mA(B.d[n - 1])}`], [TR('Largest |Δ| / rms over the sweep'), `${mA(B.max)} / ${mA(B.rms)}`],
    [TR('Cancel point θ'), B.th == null ? TR('the curve does not cross zero') : B.ths.map(t => fx(t, 2) + ' (' + fx(t * B.vmax, 2) + ' V pk)').join(', ')]];
  return head + `<p class="note">${TR('Δ = n_i mean(i_d) − mean(i_k), per secondary turn: the net DC in the interstage core is N_s Δ. It moves with drive because the output’s mean current rises with the signal.')}</p>
    ${bias}${zpart}${flat}${slider}${btns}${opt}${kdStaleHTML(d)}
    <div class="fig"><canvas id="cKdB" role="img" aria-label="${TR('Interstage DC residual against drive')}"></canvas></div><div class="legend" id="kdBLegend"></div>${tbl(null, rows)}</div>`;
}
function drawKdBal() {
  const cv = $('#cKdB'), B = kdBal(); if (!cv || !B) return;
  const x = B.f.map(f => 100 * f), n = x.length, sp = B.tol;
  // the axis follows the curves (at least ±2 mA); a tolerance band wider than that fills the plot and is clipped
  const ys = [...B.d, ...(B.g0 || []), ...(B.g1 || [])], lo = Math.min(-2, ...ys), hi = Math.max(2, ...ys);
  const series = [...(B.g0 ? [{ x, y: B.g0, c: '--mute', w: 1.2, name: 'θ = 0', unit: ' mA' }] : []), ...(B.g1 ? [{ x, y: B.g1, c: '--mute', w: 1.2, dash: 1, name: 'θ = 1', unit: ' mA' }] : []),
    { x, y: B.d, c: '--acc', w: 2.8, name: 'Δ', unit: ' mA' }];
  // one marker when idle is also the worst point, so the labels do not overlap
  const pts = B.w === 0 ? [{ x: 0, y: B.d[0], c: '--c3', label: TR('idle') + ', ' + TR('worst') }] : [{ x: 0, y: B.d[0], c: '--c2', label: TR('idle') }, { x: x[B.w], y: B.d[B.w], c: '--c3', label: TR('worst') }];
  B.ths.forEach(t => pts.push({ x: 100 * t, y: 0, c: '--acc', label: TR('cancels') }));
  plot(cv, { x: { min: 0, max: 100, label: 'drive amplitude, % of the maximum' }, y: { min: Math.floor(lo - 1), max: Math.ceil(hi + 1), label: 'Δ (mA per secondary turn)' }, series, pts,
    hl: [{ y: 0, c: '--ink' }],
    under: (g, X, Y) => { g.fillStyle = css('--rule'); g.globalAlpha = 0.55; g.beginPath(); x.forEach((xv, j) => j ? g.lineTo(X(xv), Y(B.d[j] + sp)) : g.moveTo(X(xv), Y(B.d[j] + sp))); for (let j = n - 1; j >= 0; j--) g.lineTo(X(x[j]), Y(B.d[j] - sp)); g.closePath(); g.fill(); g.globalAlpha = 1; },
    over: (g, X, Y, Y2, b) => { g.font = '11px Geist, sans-serif'; g.fillStyle = css('--mute'); g.textAlign = 'center';
      [0, 3, 6, 9, 12].forEach(j => g.fillText(B.Po[j] < 1e-6 ? '0 W' : SI(B.Po[j], 'W'), Math.min(b.x1 - 18, Math.max(b.x0 + 18, X(x[j]))), b.y1 + 12)); g.textAlign = 'left'; g.fillText('P_o', b.x0 + 4, b.y1 + 26); } });
  const lg = $('#kdBLegend'); if (lg) lg.innerHTML = legend([['--acc', TR('This design')], ['--mute', TR('Ghosts at the same bias: θ = 0 (solid), θ = 1 (dashed)')], ['--rule', TR('Idle tolerance ±10 % of I_ok and I_dq') + `: ±${fx(sp, 1)} mA`]]).replace('class="legend"', 'style="display:contents"');
}

// ---------- Driver tab ----------
function drvCtlHTML() {
  const d = ensureDrv(), r = drvRun(), M = drvModel(d), wantDiff = opsIn() === 'diff';
  const f = (k, l, ph) => `<label>${l}<input data-dv="${k}" inputmode="decimal" autocomplete="off" value="${d[k] ?? ''}"${ph != null ? ` placeholder="${ph}"` : ''}></label>`;
  const pre = preOn() && r && r.pre;
  const opt = x => { const bad = x.later || x.out !== opsIn(); return `<option value="${x.k}" ${d.topo === x.k ? 'selected' : ''} ${bad ? 'disabled' : ''}>${TR(x.name)}${x.later ? ' · ' + TR('later') : x.out !== opsIn() ? ' · ' + TR(x.out === 'diff' ? 'needs a push-pull output stage' : 'needs a single-ended output stage') : ''}</option>`; };
  const lib = libAll().filter(e => TUBE.isTri(e.model));
  const tubes = `<optgroup label="${TR('Presets')}">${Object.entries(TUBE.DRV_PRESETS).map(([k, m]) => `<option value="${k}" ${d.key === k ? 'selected' : ''}>${m.name}</option>`).join('')}</optgroup>` + (lib.length ? `<optgroup label="${TR('Your library')}">${lib.map(e => `<option value="lib:${e.id}" ${d.key === 'lib:' + e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</optgroup>` : '');
  const on = `<label class="chk" style="margin:0 0 8px"><input type="checkbox" id="dOn" ${d.on ? 'checked' : ''}> ${TR('Use a voltage driver')}</label>`, kd = kdOn();
  const parts = d.topo === 'cc' ? `${f('Ra', 'Plate load R_a (kΩ)')}${f('Rk', 'Cathode resistor R_k (Ω)')}${f('Ck', 'Bypass C_k (µF, 0 = unbypassed)')}`
    : d.topo === 'ltp' ? `${f('Ra', 'Plate load R_a1, driven side (kΩ)')}${f('Ra2', 'Plate load R_a2, other side (kΩ)')}${f('Rk', 'Bias resistor R_k (Ω)')}${f('Rt', 'Tail resistor R_t (kΩ)')}`
    : `${f('Rl', 'Load R_L, plate and cathode (kΩ)')}${f('Rb', 'Bias resistor R_b (Ω)')}`;
  return `<div class="tctl">
    ${on}
    <p class="note" style="margin:0 0 8px">${TR(kd ? 'The cathode-driven stage takes one signal at the drive stage’s grid: the voltage driver needs one output (common cathode).' : wantDiff ? 'The push-pull output stage takes two antiphase grid signals: the driver needs two outputs.' : 'The single-ended output stage takes one grid signal: the driver needs one output.')}</p>
    <label class="blk">${TR('Driver topology')}<select id="dTopo">${DRV_TOPOS.map(opt).join('')}</select></label>
    <div class="blk">${TR('Coupling to the output grids')}<div class="seg" role="group">${DRV_COUPLING.map(([k, l]) => `<button type="button" data-dcp="${k}" aria-pressed="${d.coupling === k}" ${k !== 'cap' ? 'disabled title="' + TR('later') + '"' : ''}>${TR(l)}</button>`).join('')}</div></div>
    ${d.topo === 'ltp' ? `<div class="blk">${TR('Input')}<div class="seg" role="group"><button type="button" data-din="se" aria-pressed="${d.inMode !== 'diff' || preOn()}">${TR('One grid (single-ended input)')}</button><button type="button" data-din="diff" aria-pressed="${d.inMode === 'diff' && !preOn()}" ${preOn() ? 'disabled title="' + TR('the preamp drives one grid') + '"' : ''}>${TR('Both grids (differential input)')}</button></div></div>` : ''}
    <label class="blk">${TR('Tube')}<select id="dTube">${tubes}</select></label>
    <div class="fields">${f('Vb', 'Driver supply B+ (V)')}${parts}${pre ? `<label>${TR('Source resistance into the driver (kΩ)')}<input disabled value="${fx(r.pre.Zsrc / 1e3, 1)}" title="${TR('from the Preamp tab')}"></label>` : f('Rs', 'Source resistance into the driver (kΩ)')}
      ${f('Cgk', 'C_gk (pF)', M.Cgk)}${f('Cga', 'C_ga (pF)', M.Cga)}${f('Vhk', 'Heater–cathode max (V)', M.Vhk)}</div>
    <p class="note" style="margin:0 0 6px">${kd ? TR('The output is loaded by the drive stage’s grid leak R_g,d, set in the Connection tab') + ` (${SI(numOr(ensureCd().Rgd, 100) * 1e3, 'Ω')}).` : TR('Each output is loaded by the output stage’s grid leak R_g, set in the Connection tab') + ` (${SI(numOr(S.tube.Rg, 100) * 1e3, 'Ω')}).`} ${TR('Blank capacitances and the heater–cathode limit use typical datasheet values.')}</p>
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
  const d = ensureDrv(), r = drvRun(); if (!d.on) return `<p class="note">${TR(kdOn() ? 'No voltage driver: the drive stage’s grid is driven directly through the source resistance.' : 'No driver stage: the output stage is driven directly; set the driver resistance in the Connection tab.')}</p>`;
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
  const r = tubeRes; if (!r) return null; const dr = drvOn() ? drvRun() : null;
  const out = S.W.find(w => w.role === 'out'), Z = out && out.spec === 'Z' ? +out.val : 8, pp = r.P.topo === 'PP';
  const st = [], pre = dr && dr.pre;
  if (pre) st.push({ name: TR('Preamp') + ' (' + esc(pre.D.model.name.split(' /')[0]) + ')', vin: pre.vinNeed, vout: dr.vinNeed });
  // cathode-driven: input → preamp → voltage driver → drive stage → output tube → transformer → speaker, at the stage's maximum drive
  if (kdOn()) {
    const L = kdLarge(); if (!L) return null; const X = L.Lmax, P = X.Po, Vpri = Math.sqrt(2 * P * L.D.out.RL), Vspk = Math.sqrt(2 * P * Z), Vk = cdSwing(X);
    if (dr) st.push({ name: TR('Voltage driver') + ' (' + TR('Common cathode') + ')', vin: dr.vinNeed, vout: L.vmax });
    st.push({ name: TR('Drive stage, grid to output cathode'), vin: L.vmax, vout: Vk });
    st.push({ name: TR('Output tube, cathode to plate'), vin: Vk, vout: Vpri });
    st.push({ name: TR('Output transformer'), vin: Vpri, vout: Vspk });
    return { st, vin: pre ? pre.vinNeed : dr ? dr.vinNeed : L.vmax, Vspk, P, Z, dr, cd: L };
  }
  const P = r.P1max, Vg = r.Vf, Vpri = Math.sqrt(2 * P * r.P.Raa), Vspk = Math.sqrt(2 * P * Z);
  if (dr) st.push({ name: TR('Driver') + ' (' + TR(DRV_TOPOS.find(x => x.k === dr.D.topo).name) + ')', vin: dr.vinNeed, vout: Vg });
  st.push({ name: TR('Output stage, grid to ' + (pp ? 'plate to plate' : 'plate')), vin: Vg, vout: Vpri });
  st.push({ name: TR('Output transformer'), vin: Vpri, vout: Vspk });
  const vin = pre ? pre.vinNeed : dr ? dr.vinNeed : Vg;
  return { st, vin, Vspk, P, Z, dr };
}
// the cathode-driven stage's small-signal gains, under the chain
function kdGainSS() {
  const r = kdRun(); if (!r) return '';
  const out = S.W.find(w => w.role === 'out'), Z = out && out.spec === 'Z' ? +out.val : 8, no = Math.sqrt(r.D.out.RL / Z), A = r.ss.A, db = x => 20 * Math.log10(x);
  return `${tbl([TR('Stage'), TR('Gain'), 'dB'], [[TR('Driver and output stage, driver grid to output plate'), fx(A, 3) + ' ×', fx(db(A), 1)], [TR('Output transformer'), fx(1 / no, 4) + ' ×', fx(db(1 / no), 1)], [TR('Driver grid to speaker'), fx(A / no, 3) + ' ×', fx(db(A / no), 1)]])}<p class="note">${TR('Small-signal gains at the operating point.')}</p>`;
}
function gainHTML() {
  const kd = kdOn();
  const c = gainChain(); if (!c) return kd ? `<p class="note">${TR('The driver could not be solved with these values.')}</p>` : '<p class="fatal">The tube stage could not be solved with these values.</p>';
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
  const none = c.dr ? '' : ' ' + TR(kd ? 'No voltage driver: the input is the drive stage’s grid.' : 'No driver stage: the input is the output-stage grid.');
  return `<div class="tgrid sgrid"><div class="tctl"><div class="fields"><label>${TR('Target input sensitivity for full power (V rms)')}<input data-dv="sens" inputmode="decimal" autocomplete="off" value="${d.sens ?? 1}"></label></div>
    <p class="note">${TR(kd ? 'Full power here is the cathode-driven stage at its maximum drive, from the large-signal model' : 'Full power here is the output stage at its maximum drive')}: ${fx(c.P, 1)} W ${TR('into')} ${c.Z} Ω.${none}</p></div>
    <div>${flow}${tbl([TR('Stage'), TR('Level at full power'), TR('Gain'), 'dB'], rows)}<p class="note">${TR('Sensitivity')} ${TR(fx(sens, 3) + ' V rms')} ${TR('against a target of')} ${TR(fx(tgt, 2) + ' V rms')}. ${verdict}</p>${clip}${pclip}${kd ? kdGainSS() : ''}</div></div>`;
}

// ---------- hooks: tabs, events, readouts, diagnostics, response ----------
function drvTabHTML() { return `<div class="tgrid sgrid"><div id="drvCtl">${drvCtlHTML()}</div><div id="drvFig">${drvFigHTML()}</div></div>`; }
function drvRefresh(full) {
  if (kdAutoBalance()) return;
  const ctl = $('#drvCtl'), fig = $('#drvFig'), g = $('#gainBox');
  if (ctl && full) ctl.innerHTML = drvCtlHTML();
  if (fig) { fig.innerHTML = drvFigHTML(); const cv = $('#cDrv'); if (cv) { charts.delete(cv); drawDrv(); } }
  if (kdOn()) { cdRefresh(full); if (full && typeof renderSchemBand === 'function') renderSchemBand(true); else { const v = $('#cdVGo'), r = kdRun(); if (v && r) v.value = fx(r.o.VG, 2); } }
  if (g) g.innerHTML = gainHTML();
}
// cathode-driven: maximum and level, in V pk at the drive stage's grid ('' = at the limit / at the maximum). The maximum is the
// stage result the transformer is specified from, so it relinks the transformer
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (!tg.dataset.kd) return; const d = ensureCd(), k = tg.dataset.kd, n = parseFloat(tg.value); if (!(isFinite(n) && n >= 0)) return;
  const L = kdLarge(); if (!L) return;
  if (k === 'kvmax') { d.kvmax = n >= L.vlim - 1e-3 ? '' : n; if (d.kvpk !== '' && +d.kvpk > n) d.kvpk = ''; } else d.kvpk = n >= L.vmax - 1e-3 ? '' : n;
  onFrame('kdrv', () => { if (k === 'kvmax') { linkTube(); schedule(); } drvRefresh(false); save(); });
});
// the voltage driver's fields
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (!tg.dataset.dv) return; const d = ensureDrv(), k = tg.dataset.dv, raw = tg.value.trim(), n = parseFloat(raw);
  if (raw === '' ? !['Cgk', 'Cga', 'Vhk'].includes(k) : !(isFinite(n) && n >= 0)) return;
  if (['Vb'].includes(k) && !(n > 0)) return;
  d[k] = raw === '' ? '' : n; quickTube(); drvRefresh(false);
});
// the cathode-driven stage's drive fields (S.tube.cd); a typed I_dq overrides the balance until Minimax or Set I_dq
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (!tg.dataset.cv) return; const d = ensureCd(), k = tg.dataset.cv, raw = tg.value.trim(), n = parseFloat(raw);
  if (raw === '' ? k !== 'RgdMax' : !(isFinite(n) && n >= 0)) return;
  if (['Vb', 'Iqd', 'ni', 'Rgd'].includes(k) && !(n > 0) || (k === 'kfb' || k === 'kal') && n > 1) return;
  d[k] = raw === '' ? '' : n; if (k === 'Iqd') { d.kth = ''; d.Iqov = true; d.bal = null; } kdBalMsg = ''; quickTube();
});
// the output tube's supply, idle current and load, typed in the Connection card (the tube stage's own fields)
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (!tg.dataset.co) return; const k = tg.dataset.co, n = parseFloat(tg.value); if (!(isFinite(n) && n > 0)) return;
  if (k === 'Raa') S.tube.loadMode = 'Raa'; setTube(k, n * +tg.dataset.sc); quickTube();
});
tubeBand.addEventListener('change', e => {
  const tg = e.target; if (!S.tube) return; const d = ensureDrv(), c = ensureCd();
  if (tg.id === 'dOn') d.on = tg.checked;
  else if (tg.id === 'dTopo') { d.topo = tg.value; Object.assign(d, DRV_DEF[d.topo] || {}); }
  else if (tg.id === 'dTube') d.key = tg.value;
  else if (tg.id === 'kA2') c.ka2 = tg.checked;
  else if (tg.id === 'cdTube') c.key = tg.value;
  else if (tg.id === 'kdKeep') { c.keepBal = tg.checked; save(); }
  else return;
  quickTube(); drvRefresh(true);
});
// DC balance: the cancel-point slider (debounced), the balance modes, the bias mode and Flatten
let kdThT = 0;
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (tg.id !== 'ks_kth') return; const v = Math.min(1, Math.max(0, parseFloat(tg.value) || 0)), o = $('#kthV'); if (o) o.textContent = 'θ ' + fx(v, 2);
  clearTimeout(kdThT); kdThT = setTimeout(() => kdSetIdq(v), 350);
});
tubeBand.addEventListener('click', e => {
  const b = e.target.closest('[data-kbal],[data-kbm],[data-kbr],#kdFlat'); if (!b || b.disabled) return; const d = ensureCd();
  if (b.dataset.kbr === 'rebal') { b.textContent = TR('Working…'); setTimeout(kdRebalance, 20); return; }
  if (b.dataset.kbr === 'restore') { kdRestore(); return; }
  if (b.id === 'kdFlat') { b.textContent = TR('Working…'); setTimeout(kdFlatten, 20); return; }
  if (b.dataset.kbal) { b.textContent = TR('Working…'); setTimeout(() => kdSetIdq(b.dataset.kbal), 20); return; }
  if (b.dataset.kbm === 'rk') d.kal = 1; else if (+d.kal >= 1) d.kal = 0.5;
  kdBalMsg = ''; quickTube(); drvRefresh(true); save();
});
tubeBand.addEventListener('click', e => {
  const b = e.target.closest('[data-din],[data-dcp],[data-dkm],[data-dks],[data-kg2],[data-kdset]'); if (!b || b.disabled) return; const d = ensureDrv(), c = ensureCd();
  if (b.dataset.kdset) { b.textContent = TR('Working…'); setTimeout(() => kdSetIdq('minimax'), 20); return; }
  if (b.dataset.din) d.inMode = b.dataset.din; else if (b.dataset.dkm) c.kmode = b.dataset.dkm; else if (b.dataset.dks) c.ks = +b.dataset.dks; else if (b.dataset.kg2) c.g2ref = b.dataset.kg2; else d.coupling = b.dataset.dcp;
  quickTube(); drvRefresh(true);
});
{ const uT = updateTubeView; updateTubeView = function () { uT(); drvRefresh(false); preRefresh(false); }; }
