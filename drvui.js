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
  // new designs: an EL34 wired as a triode (task 005: 400 V, n_i 2, 200 / 40 Ω); I_dq follows the output stage (minimax) when
  // cathode drive is chosen; kal = driver bias split α (1 = bypassed R_k), kth = the last cancel point θ ('' = none)
  kdrv: { key: 'EL34T', Vb: 400, kmode: 'cc', Iqd: 35, ni: 2, Rip: 200, Ris: 40, kfb: 0, ks: -1, ka2: false, kvmax: '', kvpk: '', kal: 1, kth: '' }
};
const DRV_COUPLING = [['cap', 'Capacitive'], ['dc', 'DC (direct)'], ['xfmr', 'Interstage transformer']];
const opsIn = () => S.topo === 'PP' ? 'diff' : 'se';
function ensureDrv() {
  const t = S.tube; if (!t) return null;
  if (!t.drv) t.drv = { on: true, coupling: 'cap', inMode: 'se', Rs: 1, sens: 1, Cgk: '', Cga: '', Vhk: '' };
  const d = t.drv, ok = DRV_TOPOS.find(x => x.k === d.topo && !x.later && x.out === opsIn());
  if (!ok) { d.topo = opsIn() === 'diff' ? 'ltp' : 'cc'; Object.assign(d, DRV_DEF[d.topo]); }
  ['Ra2', 'Rt', 'Rl', 'Rb', 'Ck', 'kmode', 'Iqd', 'ni', 'Rip', 'Ris', 'kfb', 'ks', 'ka2', 'kvmax', 'kvpk', 'kal', 'kth'].forEach(k => { if (d[k] == null) { const src = Object.values(DRV_DEF).find(o => o[k] != null); d[k] = src[k]; } });
  return d;
}
function drvModel(d) {
  if (TUBE.DRV_PRESETS[d.key]) return TUBE.DRV_PRESETS[d.key];
  // power drivers and library pentodes (triode-connected) are for cathode drive only
  const kd = d.topo === 'kdrv';
  if (kd && TUBE.KD_POWER[d.key]) return TUBE.KD_POWER[d.key];
  const e = d.key && d.key.startsWith('lib:') ? libAll().find(x => 'lib:' + x.id === d.key) : null;
  return e && (TUBE.isTri(e.model) || kd) ? { ...e.model, name: e.name, Cgk: 2, Cga: 2, Vhk: 200 } : kd ? TUBE.KD_POWER.EL34T : TUBE.DRV_PRESETS['12AX7'];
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

// ---------- single-ended cathode drive (TUBE.kdrvQ small signal, TUBE.kdrvLarge quasi-static large signal) ----------
function kdOn() { return drvOn() && S.tube.drv.topo === 'kdrv' && S.topo !== 'PP'; }
// the output tube must act as a triode: a triode, or a pentode with its screen on the plate
const kdOutOk = () => !!tubeRes && (TUBE.isTri(tubeRes.P.model) || g2Mode(S.tube) === 'tri');
// drive-winding sense: −1 the two DC currents cancel in the interstage core, +1 they add
const kdSense = d => +d.ks === 1 ? 1 : -1;
function kdParams() {
  const d = ensureDrv(), r = tubeRes, num = (v, x) => isFinite(+v) && v !== '' && v != null ? +v : x;
  return { mode: d.kmode === 'cf' ? 'cf' : 'cc', model: drvModel(d), Vb: +d.Vb, Iq: num(d.Iqd, 10) / 1e3, ni: num(d.ni, 2), Rip: num(d.Rip, 0), Ris: num(d.Ris, 0), kfb: Math.min(1, num(d.kfb, 0)), s: kdSense(d),
    alpha: d.kmode === 'cf' ? 1 : Math.min(1, Math.max(0, num(d.kal, 1))), out: { model: r.P.model, Vb: r.P.Vb, Iq: r.Iq ?? r.P.Iq, RL: r.P.Raa } };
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
  const r = kdRun(); if (!r || !r.ok) return null; const d = ensureDrv(), D = r.D, a2 = kdA2(d, D);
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
function kdCtlHTML(d, f) {
  const L = kdLarge(), D = L ? L.D : null, ay = !!tubeRes && TUBE.kdA2able(tubeRes.P.model);
  return `<p class="note" style="margin:0 0 8px">${TR('Cathode drive: the driver works into an interstage transformer whose secondary, the drive winding, sits in the output tube’s cathode. The output grid stays at a fixed DC bias.')}</p>
    <label class="blk">${TR('Driver topology')}<select id="dTopo">${DRV_TOPOS.map(x => `<option value="${x.k}" ${d.topo === x.k ? 'selected' : ''} ${x.later || x.out !== opsIn() ? 'disabled' : ''}>${TR(x.name)}${x.later ? ' · ' + TR('later') : x.out !== opsIn() ? ' · ' + TR('needs a push-pull output stage') : ''}</option>`).join('')}</select></label>
    <div class="blk">${TR('Driver connection')}<div class="seg" role="group" aria-label="${TR('Driver connection')}" style="flex-wrap:wrap">${KD_MODES.map(([k, l]) => `<button type="button" data-dkm="${k}" aria-pressed="${(d.kmode === 'cf' ? 'cf' : 'cc') === k}">${TR(l)}</button>`).join('')}</div></div>
    <label class="blk">${TR('Tube')}<select id="dTube">${kdTubesHTML(d)}</select></label>
    <div class="fields">${f('Vb', 'Driver supply B+ (V)')}${f('Iqd', 'Driver idle current I_dq (mA)')}${f('ni', 'Interstage ratio n_i, primary : secondary')}${f('Rip', 'Primary copper R_ip (Ω)')}${f('Ris', 'Secondary copper R_is (Ω)')}${f('kfb', 'Plate-to-grid feedback k_fb (0 to 1)')}</div>
    <div class="blk">${TR('Drive winding sense')}<div class="seg" role="group" aria-label="${TR('Drive winding sense')}">${KD_SENSE.map(([k, l]) => `<button type="button" data-dks="${k}" aria-pressed="${kdSense(d) === k}">${TR(l)}</button>`).join('')}</div></div>
    <label class="chk" style="margin:6px 0"><input type="checkbox" id="kA2" ${d.ka2 && ay ? 'checked' : ''} ${ay ? '' : 'disabled'}> ${TR('Allow A2 (output grid current)')}${ay ? '' : ' · ' + TR('Ayumi output models only')}</label>
    <div id="kdSl">${L ? kdSliderHTML('kvmax', 'Maximum drive at the driver grid: the design point', L.vlim, L.vmax) + kdSliderHTML('kvpk', 'Drive level, 0 to the maximum', L.vmax, L.vlev) : ''}</div>
    <p class="note" style="margin:0 0 6px">${TR(d.kmode === 'cf' ? 'Bias: the plate sits on B+ and the cathode feeds the primary, whose other end is grounded; the grid returns through its leak to V_G, the voltage that gives the typed idle current (a divider from B+ when positive, a negative supply when negative).' : 'Bias: the primary feeds the plate from B+; a cathode resistor R_k, fully bypassed, gives the typed idle current with the grid returned to ground.')} ${TR('The interstage transformer is ideal: ratio and copper only, no inductances and no frequency response. k_fb is an ideal feedback of the output plate signal into the output grid.')}</p>`;
}
// keep the sliders' ranges in step with the limit after a typed change
function kdSyncSliders() {
  const L = kdLarge(); if (!L) return;
  [['kvmax', L.vlim, L.vmax], ['kvpk', L.vmax, L.vlev]].forEach(([k, mx, v]) => { const a = document.getElementById('ks_' + k), b = document.getElementById('kn_' + k); if (a) { a.max = +mx.toFixed(2); if (document.activeElement !== a) a.value = +v.toFixed(2); } if (b && document.activeElement !== b) b.value = +v.toFixed(2); });
}
const KD_WHY = { grid: 'driver grid at 0 V', cutoff: 'driver cutoff (5 % of I_dq)', a1: 'output grid at 0 V (A1 limit)' };
function kdTable(r) {
  if (!r) return '';
  const D = r.D, d = r.d, o = r.o, ss = r.ss, Ld = TUBE.limitsFor(D.model), Lo = TUBE.limitsFor(D.out.model), mA = I => fx(I * 1e3, 2) + ' mA', s = D.s === 1 ? 1 : -1;
  const dc0 = D.ni * d.I + s * o.I, Ican = o.I / D.ni;
  const rows = [
    [TR('Driver idle current'), mA(d.I)],
    [TR('Driver plate / cathode voltage'), `${fx(d.Vp, 1)} V / ${fx(d.Vk, 2)} V`],
    [TR('Driver bias'), D.mode === 'cf' ? `V_G = ${fx(d.VG, 2)} V` : `R_k = ${SI(d.Rk, 'Ω')} ${TR('(bypassed)')}`],
    ['μ_d / r_pd ' + TR('at Q'), `${fx(r.sd.mu, 2)} / ${SI(r.sd.rp, 'Ω')}`],
    [TR('Driver plate dissipation, idle'), fx(r.Pd, 2) + ' W ' + TR('of') + ' ' + (D.model.Pa || '?') + ' W'],
    [TR('Output idle current'), mA(o.I)],
    [TR('Output plate / cathode voltage'), `${fx(o.Vp, 1)} V / ${fx(o.Vk, 2)} V`],
    [TR('Output grid bias V_G,o, to ground'), fx(o.VG, 2) + ' V'],
    ['μ_o / r_po ' + TR('at Q'), `${fx(r.so.mu, 2)} / ${SI(r.so.rp, 'Ω')}`],
    [TR('Output plate dissipation, idle'), fx(r.Po, 1) + ' W ' + TR('of') + ' ' + (D.out.model.Pa || '?') + ' W'],
    [TR('Driver Thevenin at the output cathode, v_th / v_i'), fx(ss.vth, 3) + ' ×'],
    ['R_th', SI(ss.Rth, 'Ω')],
    [TR('Gain A, driver grid to output plate'), `${fx(ss.A, 3)} × (${fx(20 * Math.log10(ss.A), 1)} dB)`],
    [TR('Output resistance Z_o at the plate'), SI(ss.Zo, 'Ω')],
    [TR('Input resistance at the output cathode Z_in,k'), SI(ss.Zk, 'Ω')],
    [TR('Load on the driver, R_ip + n_i²(R_is + Z_in,k)'), SI(ss.Ld, 'Ω')],
    [TR(s === 1 ? 'Interstage DC at idle, n_i I_dq + I_ok (adds)' : 'Interstage DC at idle, n_i I_dq − I_ok (cancels)'), mA(dc0) + ' ' + TR('per secondary turn')],
    [TR('I_dq that cancels at idle: I_ok / n_i'), mA(Ican)],
    [TR('I_dq from the output stage, least DC residual (minimax)'), `<button type="button" class="btn" data-kdset="minimax" ${s === 1 ? 'disabled title="' + TR('needs the cancelling sense') + '"' : ''}>${TR('Set I_dq')}</button>`]];
  const bad = !r.ok ? `<p class="warns">${TR('A tube cannot reach its idle current at these voltages: the values shown are at the limit.')}</p>` : '';
  return `<div class="tblk kv stg"><h3>${TR('Cathode drive')}</h3>${tbl(null, rows)}${bad}<p class="note">${TR('Operating points and small signal, with R′_L = n_o² R_L the plate load.')}</p></div>${kdLargeTable(kdLarge())}`;
}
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
function kdFigHTML() {
  if (!kdOutOk()) return `<p class="note">${TR('Cathode drive needs a triode or a triode-connected output tube: choose one, or triode connection, in the Connection tab.')}</p>`;
  const r = kdRun(); if (!r) return '<p class="fatal">' + TR('The driver could not be solved with these values.') + '</p>';
  const D = r.D, svg = SCHEM.kdrive({ mode: D.mode, s: D.s, label: esc(D.model.name.split(' /')[0]), out: esc((D.out.model.name || S.tube.key || '').split(' (')[0]), Vb: Math.round(D.Vb), Rk: fmtR(r.d.Rk) + 'Ω', VG: fx(r.d.VG, 1) + ' V', VGo: fx(r.o.VG, 1) + ' V', ni: fx(D.ni, 2), Rip: fmtR(D.Rip) + 'Ω', Ris: fmtR(D.Ris) + 'Ω', kfb: D.kfb,
    ...(D.mode !== 'cf' && D.alpha < 1 ? { Vz: fx((1 - D.alpha) * r.d.Vk, 1) + ' V', Rs: fmtR(D.alpha * r.d.Rk) + 'Ω' } : {}) });
  const L = kdLarge();
  const figs = L ? `<div class="fig"><canvas id="cKd" role="img" aria-label="${TR('Plate plot of both tubes, cathode drive')}"></canvas></div><div class="legend" id="kdLegend"></div><div class="fig"><canvas id="cKdW" role="img" aria-label="${TR('Waveforms over one cycle, cathode drive')}"></canvas></div><div class="legend" id="kdWLegend"></div>` : '';
  return `<div class="schembox">${svg}</div>${figs}${kdTable(r)}${kdBalHTML()}`;
}
// plate plot: both loci at the level (A2 part of the output locus drawn apart) and the idle points; waveforms at the level
function drawKd() {
  const L = kdLarge(), cv = $('#cKd'), cw = $('#cKdW'); if (!L) return;
  const X = L.Llev, D = L.D, r = L.r, Lo = TUBE.limitsFor(D.out.model);
  if (cv) {
    const Vmax = Math.ceil(Math.max(D.out.Vb, D.Vb, ...X.vpko, ...X.vpkd) * 1.08 / 50) * 50, ymax = Math.max(10, Math.ceil(Math.max(...X.ip, ...X.id) * 1e3 * 1.15 / 10) * 10);
    const close = a => [...a, a[0]], a2 = close(X.vgko.map(v => v > 0)), vo = close(X.vpko), io = close(X.ip.map(i => i * 1e3));
    const lim = limitLines(D.out.model, Vmax, ymax);
    const series = [{ x: close(X.vpkd), y: close(X.id.map(i => i * 1e3)), c: '--c2', w: 2.2, name: TR('driver') },
      { x: vo, y: io.map((v, k) => a2[k] && !(a2[k - 1] === false && a2[k + 1] === false) ? NaN : v), c: '--acc', w: 2.6 },
      ...(X.a2 ? [{ x: vo, y: io.map((v, k) => a2[k] || a2[k - 1] || a2[k + 1] ? v : NaN), c: '--c3', w: 3.2 }] : []), ...lim.series];
    plot(cv, { x: { min: 0, max: Vmax, label: 'plate-to-cathode voltage (V)' }, y: { min: 0, max: ymax, label: 'plate current (mA)' }, series,
      pts: [{ x: r.o.Vp - r.o.Vk, y: r.o.I * 1e3, c: '--acc', label: TR('output Q') }, { x: r.d.Vp - r.d.Vk, y: r.d.I * 1e3, c: '--c2', label: TR('driver Q') }], over: (g, XX, YY, Y2, b) => lim.over(g, XX, YY, b) });
    const lg = $('#kdLegend'); if (lg) lg.innerHTML = legend([['--acc', TR('Output tube, A1')], ...(X.a2 ? [['--c3', TR('Output tube, A2 (grid current)')]] : []), ['--c2', TR('Driver')], ...lim.legendItems]).replace('class="legend"', 'style="display:contents"');
  }
  if (cw) {
    const deg = [...X.th.map(t => t * 180 / Math.PI), 360], cl = a => [...a, a[0]];
    plot(cw, { x: { min: 0, max: 360, label: 'phase (degrees)' }, y: { min: 0, label: 'current (mA)' }, y2: { label: 'output plate voltage (V)' }, cursor: true,
      series: [{ x: deg, y: cl(X.id.map(i => i * 1e3)), c: '--c2', w: 2, name: 'i_d', unit: ' mA' }, { x: deg, y: cl(X.ik.map(i => i * 1e3)), c: '--acc', w: 2, name: 'i_k', unit: ' mA' },
        { x: deg, y: cl(X.ig.map(i => i * 1e3)), c: '--c3', w: 2, name: 'I_g', unit: ' mA' }, { x: deg, y: cl(X.vop), c: '--c6', w: 2, axis: 'y2', name: 'v_op', unit: ' V' }] });
    const lg = $('#kdWLegend'); if (lg) lg.innerHTML = legend([['--c6', TR('Output plate voltage v_op (right axis)')], ['--c2', TR('Driver current i_d')], ['--acc', TR('Output cathode current i_k')], ['--c3', TR('Output grid current I_g')]]).replace('class="legend"', 'style="display:contents"');
  }
}
// diagnostics for cathode drive: both tubes against their ratings at the maximum, the drive limit and the driver current
function kdDiag(chk, add, ratingChecks, PB) {
  const L = kdLarge(); if (!L) return; const D = L.D, r = L.r, X = L.Lmax, ik = X.ik;
  const Pd = Math.max(r.Pd, X.Pdd), Pad = +D.model.Pa || 0;
  if (Pad > 0) chk('Cathode drive', 'Driver plate dissipation', 100 * Pd / Pad, `${fx(Pd, 2)} W of ${Pad} W`, PB, ' %', true, 100, 'Lower idle current or driver B+.', 'the larger of idle and maximum drive, % of the rating');
  ratingChecks('Cathode drive', ['Driver plate voltage against the rating', 'Driver peak plate voltage against the rating', 'Driver cathode current against the DC rating', 'Driver peak cathode current against the rating'], TUBE.limitsFor(D.model),
    { Vq: r.d.Vp - r.d.Vk, Vpk: X.vpkd_.max, Iq: r.d.I, Iavg: X.id_.mean, Ipk: X.id_.max });
  const Pao = +D.out.model.Pa || 0;
  if (Pao > 0) chk('Cathode drive', 'Output plate dissipation with cathode drive', 100 * Math.max(r.Po, X.Pdo) / Pao, `${fx(Math.max(r.Po, X.Pdo), 1)} W of ${Pao} W`, PB, ' %', true, 100, 'Lower idle current or B+.', 'the larger of idle and maximum drive, % of the rating');
  ratingChecks('Cathode drive', ['Output plate voltage with cathode drive', 'Output peak plate voltage with cathode drive', 'Output cathode current with cathode drive', 'Output peak cathode current with cathode drive'], TUBE.limitsFor(D.out.model),
    { Vq: r.o.Vp - r.o.Vk, Vpk: X.vpko_.max, Iq: r.o.I, Iavg: X.ik_.mean, Ipk: X.ik_.max });
  // the driver carries the output cathode current divided by n_i: its idle current must exceed the output swing / n_i
  const need = r.o.I / D.ni, ratio = Math.round(1e6 * need / Math.max(r.d.I, 1e-12)) / 1e6;
  chk('Cathode drive', 'Driver current for the output swing', ratio, `I_ok / n_i ${fx(need * 1e3, 1)} mA against I_dq ${fx(r.d.I * 1e3, 1)} mA`, [0.95, 1.0, 1.1], ' ×', true, null, 'A higher driver idle current I_dq, or a higher ratio n_i.', 'a driver-cutoff warning, not a design target: the driver supplies the output cathode current divided by n_i, so above 1 × it cuts off before a full swing to output cutoff. In A2, or when the DC adds, the upward swing can exceed I_ok, so it is not a bound there');
  const B = kdBal();
  if (B) add('Cathode drive', 'info', 'Interstage DC (net)', `${fx(B.d[0], 2)} mA at idle, ${fx(B.d[B.d.length - 1], 2)} mA at maximum drive, max |Δ| ${fx(B.max, 2)} mA`, 'Δ per secondary turn; not graded: the limits come with the interstage transformer card', '');
  if (L.m.why.includes('cutoff')) add('Cathode drive', 'info', 'Drive limit', `${fx(L.vlim, 2)} V pk, P_o ${SI(L.Lmax.Po, 'W')}`, 'limited by driver cutoff (5 % of I_dq)', '');
  if (X.a2) add('Cathode drive', 'yellow', 'Output grid current at maximum drive', `${fx(X.igMax * 1e3, 1)} mA peak, ${SI(X.Pgrid, 'W')} into the grid`, 'class A2', 'The drive winding supplies the grid current; check the grid dissipation rating.');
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
      const I0 = r.o.I / D.ni, I1 = Math.max(1e-4, D.Iq - dv[n - 1] / 1e3 / D.ni);
      // cancel points: sign changes, and an end of the sweep within 0.01 mA of zero
      const ths = [], e0 = Math.abs(dv[0]) < 0.01, e1 = Math.abs(dv[n - 1]) < 0.01;
      if (e0) ths.push(0);
      for (let j = e0 ? 1 : 0; j < n - (e1 ? 2 : 1); j++) if (dv[j] * dv[j + 1] < 0) ths.push(c.f[j] + (c.f[j + 1] - c.f[j]) * dv[j] / (dv[j] - dv[j + 1]));
      if (e1) ths.push(1);
      const th = ths.length ? ths[0] : null;
      let w = 0; dv.forEach((v, j) => { if (Math.abs(v) > Math.abs(dv[w])) w = j; });
      const tol = 0.1 * (D.ni * D.Iq + r.o.I) * 1e3;   // ±10 % of I_dq and of I_ok, worst case
      kdBalMemo = { k, b: { ...c, Po: c.L.map(X => X.Po), g0: ghost(I0), g1: ghost(I1), th, ths, w, tol, max: Math.max(...dv.map(Math.abs)), rms: Math.sqrt(dv.reduce((p, q) => p + q * q, 0) / n), D, r } };
      delete kdBalMemo.b.L;
    }
    return kdBalMemo.b;
  } catch (e) { console.error(e); return null; }
}
// set I_dq for a balance mode ('minimax', 'clean', 'uniform', 'pushed') or a cancel point θ (a number)
function kdSetIdq(mode) {
  const d = ensureDrv(), r = kdRun(); if (!r || !r.ok || !kdBalOk(r.D)) { drvRefresh(true); return; }
  try {
    const L = kdLarge(), o = typeof mode === 'number' && L && !L.a2 ? { vmax: L.m.vmax } : {};
    const B = TUBE.kdrvBalance(r.D, r, mode, o); if (!(B.Idq > 0)) return;
    d.Iqd = +(B.Idq * 1e3).toFixed(2); d.kth = typeof mode === 'number' ? mode : ''; kdBalMsg = '';
  } catch (e) { console.error(e); }
  quickTube(); drvRefresh(true); save();
}
function kdFlatten() {
  const d = ensureDrv(), r = kdRun(); if (!r || !r.ok) return;
  try {
    const F = TUBE.kdrvFlatten(r.D, r);
    if (!F.ok) { kdBalMsg = { hint: F.hint, d0: F.dAt0 }; drvRefresh(true); return; }
    d.kal = +F.alpha.toFixed(4); d.Iqd = +(F.Idq * 1e3).toFixed(2); d.kth = ''; kdBalMsg = '';
  } catch (e) { console.error(e); }
  quickTube(); drvRefresh(true); save();
}
const KD_BAL = [['minimax', 'Minimax', 'the smallest worst-case residual over the whole range'], ['clean', 'Clean', 'equal time per dB from −40 dB to maximum'],
  ['uniform', 'Uniform', 'equal weight on every drive amplitude'], ['pushed', 'Pushed', 'weighted by power']];
function kdBalHTML() {
  const L = kdLarge(); if (!L) return '';
  const d = ensureDrv(), D = L.D, r = L.r, cf = D.mode === 'cf', zr = !cf && D.alpha < 1, can = kdBalOk(D);
  const head = `<div class="tblk kv stg" id="kdBal"><h3>${TR('DC balance in the interstage')}</h3>`;
  if (!can) return head + `<p class="note">${TR('The DC balance needs the cancelling sense of the drive winding.')}</p></div>`;
  const B = kdBal(); if (!B) return head + `<p class="note">${TR('The driver could not be solved with these values.')}</p></div>`;
  const mA = v => fx(v, 2) + ' mA', n = B.d.length, th = d.kth !== '' && d.kth != null && isFinite(+d.kth) ? +d.kth : null, thv = th ?? B.th ?? 0;
  const bias = `<div class="blk">${TR('Driver bias')}<div class="seg" role="group" aria-label="${TR('Driver bias')}"><button type="button" data-kbm="rk" aria-pressed="${!zr}">${TR('Self-bias, bypassed cathode resistor')}</button><button type="button" data-kbm="zr" aria-pressed="${zr}" ${cf ? 'disabled title="' + TR('common cathode only') + '"' : ''}>${TR('Zener plus resistor')}</button></div></div>`;
  const zpart = zr ? `<div class="fields"><label>${TR('Bias split α (0 to 1)')}<input data-dv="kal" inputmode="decimal" autocomplete="off" value="${d.kal}"></label></div>
    <p class="note" style="margin:0" data-noi18n>V_z = (1 − α) V_k0 = ${fx((1 - D.alpha) * r.d.Vk, 2)} V, R_s = α R_k = ${SI(D.alpha * r.d.Rk, 'Ω')} (V_k0 ${fx(r.d.Vk, 2)} V, R_k ${SI(r.d.Rk, 'Ω')})</p><p class="note" style="margin:0 0 6px">${TR('The series resistance includes the zener’s dynamic resistance.')}</p>` : '';
  const flat = `<p style="margin:4px 0 8px"><button type="button" class="btn" id="kdFlat" ${cf ? 'disabled' : ''}>${TR('Flatten')}</button> <span class="note">${TR('I_dq = I_ok / n_i (cancels at idle), then the bias split α that cancels at maximum drive too.')}</span></p>${kdBalMsg ? `<p class="warns" role="status"><span>${TR(kdBalMsg.hint)}</span>${kdBalMsg.d0 != null ? ` <span>${TR(`Δ at maximum drive with α = 0: ${fx(kdBalMsg.d0, 2)} mA.`)}</span>` : ''}</p>` : ''}`;
  const slider = `<div class="sl"><label for="ks_kth">${TR('DC cancels at: idle ... full drive')}</label><div class="slr"><input type="range" id="ks_kth" min="0" max="1" step="0.01" value="${fx(thv, 2)}" aria-valuetext="${th == null ? TR('not set') : 'θ ' + fx(th, 2)}"><span class="svu" id="kthV">θ ${th != null ? fx(th, 2) : B.th != null ? '≈ ' + fx(B.th, 2) : '—'}</span></div></div>`;
  const btns = `<div class="kdbal">${KD_BAL.map(([k, l, t]) => `<p style="margin:2px 0"><button type="button" class="btn" data-kbal="${k}">${TR(l)}</button> <span class="note">${TR(t)}</span></p>`).join('')}<p class="note" style="margin:2px 0 8px">${TR('Each mode cancels at the weighted rms drive of its weights; the slider places the cancel point by hand.')}</p></div>`;
  const opt = `<div class="blk">${TR('Optimize for')}<div class="seg" role="group" aria-label="${TR('Optimize for')}"><button type="button" aria-pressed="true">${TR('DC residual')}</button><button type="button" aria-pressed="false" disabled>${TR('Core flux')}</button></div><span class="note">${TR('Core flux comes with the interstage transformer card.')}</span></div>`;
  const rows = [[TR('Driver idle current I_dq'), mA(D.Iq * 1e3)], [TR('Driver current for the output swing, I_ok / (n_i I_dq)'), fx(r.o.I / (D.ni * D.Iq), 3) + ' ×'],
    [TR('Δ at idle / at maximum drive'), `${mA(B.d[0])} / ${mA(B.d[n - 1])}`], [TR('Largest |Δ| / rms over the sweep'), `${mA(B.max)} / ${mA(B.rms)}`],
    [TR('Cancel point θ'), B.th == null ? TR('the curve does not cross zero') : B.ths.map(t => fx(t, 2) + ' (' + fx(t * B.vmax, 2) + ' V pk)').join(', ')]];
  return head + `<p class="note">${TR('Δ = n_i mean(i_d) − mean(i_k), per secondary turn: the net DC in the interstage core is N_s Δ. It moves with drive because the output’s mean current rises with the signal.')}</p>
    ${bias}${zpart}${flat}${slider}${btns}${opt}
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
  const on = `<label class="chk" style="margin:0 0 8px"><input type="checkbox" id="dOn" ${d.on ? 'checked' : ''}> ${TR('Use a driver stage')}</label>`;
  if (d.topo === 'kdrv') return `<div class="tctl">${on}${kdCtlHTML(d, f)}</div>`;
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
  const out = S.W.find(w => w.role === 'out'), Z = out && out.spec === 'Z' ? +out.val : 8, no = Math.sqrt(r.D.out.RL / Z), A = r.ss.A, db = x => 20 * Math.log10(x), d = ensureDrv();
  const L = kdLarge(), tgt = +d.sens > 0 ? +d.sens : 1;
  let lv = '';
  if (L) { const X = L.Lmax, sens = X.vi / Math.SQRT2, Vspk = X.fund / no / Math.SQRT2, mg = db(tgt / sens);
    lv = `${tbl([TR('At the maximum drive'), ''], [[TR('Drive needed at the driver grid'), `${fx(X.vi, 2)} V pk (${fx(sens, 3)} V rms)`], [TR('Output power P_o'), SI(X.Po, 'W')], [TR('At the speaker'), `${fx(Vspk, 2)} V rms ${TR('into')} ${Z} Ω`],
      [TR('Large-signal gain, driver grid to speaker'), `${fx(Vspk / sens, 2)} × (${fx(db(Vspk / sens), 1)} dB)`]])}<p class="note">${TR('Sensitivity')} ${fx(sens, 3)} V rms ${TR('against a target of')} ${fx(tgt, 2)} V rms: ${mg >= 0 ? TR(`${fx(mg, 1)} dB to spare for global feedback.`) : TR(`Add about ${fx(-mg, 1)} dB of gain ahead of the driver.`)}</p>`; }
  return `<div class="tgrid sgrid"><div class="tctl"><div class="fields"><label>${TR('Target input sensitivity for full power (V rms)')}<input data-dv="sens" inputmode="decimal" autocomplete="off" value="${d.sens ?? 1}"></label></div><p class="note">${TR('Cathode drive: full power here is the maximum drive set in the Driver tab, from the large-signal model.')}</p></div>
    <div>${tbl([TR('Stage'), TR('Gain'), 'dB'], [[TR('Driver and output stage, driver grid to output plate'), fx(A, 3) + ' ×', fx(db(A), 1)], [TR('Output transformer'), fx(1 / no, 4) + ' ×', fx(db(1 / no), 1)], [TR('Driver grid to speaker'), fx(A / no, 3) + ' ×', fx(db(A / no), 1)]])}<p class="note">${TR('Small-signal gains at the operating point.')}</p>${lv}</div></div>`;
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
  if (fig) { fig.innerHTML = drvFigHTML(); const cv = $('#cDrv'); if (cv) { charts.delete(cv); drawDrv(); } ['#cKd', '#cKdW', '#cKdB'].forEach(q => { const c = $(q); if (c) charts.delete(c); }); if (kdOn()) { drawKd(); chart('cKdB', () => drawKdBal()); } }
  if (kdOn() && !full) kdSyncSliders();
  if (g) g.innerHTML = gainHTML();
}
// cathode drive: maximum and level, in V pk at the driver grid ('' = at the limit / at the maximum)
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (!tg.dataset.kd) return; const d = ensureDrv(), k = tg.dataset.kd, n = parseFloat(tg.value); if (!(isFinite(n) && n >= 0)) return;
  const L = kdLarge(); if (!L) return;
  if (k === 'kvmax') { d.kvmax = n >= L.vlim - 1e-3 ? '' : n; if (d.kvpk !== '' && +d.kvpk > n) d.kvpk = ''; } else d.kvpk = n >= L.vmax - 1e-3 ? '' : n;
  onFrame('kdrv', () => { drvRefresh(false); save(); });
});
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (!tg.dataset.dv) return; const d = ensureDrv(), k = tg.dataset.dv, raw = tg.value.trim(), n = parseFloat(raw);
  if (raw === '' ? !['Cgk', 'Cga', 'Vhk'].includes(k) : !(isFinite(n) && n >= 0)) return;
  if (['Vb', 'Iqd', 'ni'].includes(k) && !(n > 0) || (k === 'kfb' || k === 'kal') && n > 1 || k === 'kal' && raw === '') return;
  d[k] = raw === '' ? '' : n; if (k === 'Iqd') d.kth = ''; kdBalMsg = ''; quickTube(); drvRefresh(false);
});
tubeBand.addEventListener('change', e => {
  const tg = e.target, d = S.tube && S.tube.drv; if (!d) return;
  if (tg.id === 'dOn') d.on = tg.checked;
  else if (tg.id === 'dTopo') { d.topo = tg.value; Object.assign(d, DRV_DEF[d.topo] || {}); if (d.topo === 'kdrv') { quickTube(); kdSetIdq('minimax'); } }
  else if (tg.id === 'kA2') d.ka2 = tg.checked;
  else if (tg.id === 'dTube') d.key = tg.value;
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
  const b = e.target.closest('[data-kbal],[data-kbm],#kdFlat'); if (!b || b.disabled) return; const d = ensureDrv();
  if (b.id === 'kdFlat') { b.textContent = TR('Working…'); setTimeout(kdFlatten, 20); return; }
  if (b.dataset.kbal) { b.textContent = TR('Working…'); setTimeout(() => kdSetIdq(b.dataset.kbal), 20); return; }
  if (b.dataset.kbm === 'rk') d.kal = 1; else if (+d.kal >= 1) d.kal = 0.5;
  kdBalMsg = ''; quickTube(); drvRefresh(true); save();
});
tubeBand.addEventListener('click', e => {
  const b = e.target.closest('[data-din],[data-dcp],[data-dkm],[data-dks],[data-kdset]'); if (!b || b.disabled) return; const d = ensureDrv();
  if (b.dataset.din) d.inMode = b.dataset.din; else if (b.dataset.dkm) d.kmode = b.dataset.dkm; else if (b.dataset.dks) d.ks = +b.dataset.dks;
  else if (b.dataset.kdset) { kdSetIdq('minimax'); return; } else d.coupling = b.dataset.dcp;
  quickTube(); drvRefresh(true);
});
{ const uT = updateTubeView; updateTubeView = function () { uT(); drvRefresh(false); preRefresh(false); }; }
