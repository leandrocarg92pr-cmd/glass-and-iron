// ---------- SPICE: export the output stage as an LTspice netlist, read the .log back and compare ----------
function spiceState() { if (!S.spice) S.spice = { f: 1000, cycles: 40 }; return S.spice; }
function spiceReady() {
  if (S.app !== 'OPT') return 'Open an output-transformer design: the netlist is the power stage and its transformer.';
  if (!S.tube || !S.tube.on || !tubeRes) return 'Turn on the tube stage: the netlist needs the tubes, the operating point and the drive.';
  if (!lastDesign || lastDesign.fatal) return 'The transformer design has an error to fix first.';
  return '';
}
// every winding is a linear inductor (L ∝ N²) with its copper resistance, all coupled with k from the leakage: L_l = L_p(1 − k²)
function spiceNetlist(kind) {
  const why = spiceReady(); if (why) return { err: why };
  const sp = spiceState(), r = lastDesign, tr = tubeRes, P = tr.P, pp = S.topo === 'PP', M = P.model, tri = TUBE.isTri(M), md = tri ? 'tube-triode' : g2Mode(S.tube);
  const g = v => +(+v).toPrecision(6), notes = [];
  let sub = TUBE.spiceSubckt(M, 'PWR_TUBE');
  if (!sub) { const c = TUBE.convertModel(M, 'koren', { Vmax: +S.tube.axV || 600, Vs: P.Vs || P.Vb, Imax: +S.tube.axI || 0.3 }); sub = TUBE.spiceSubckt({ ...c.M, notice: M.notice }, 'PWR_TUBE'); notes.push(`The ${FAM_NAME[famOf(M)] || M.type} model has no closed form; exported as its Koren fit (RMS ${fx(c.rms * 1e3, 1)} mA).`); }
  const rowOf = id => r.rows.find(q => q.id === id) || {}, W = S.W, out = W.find(w => w.role === 'out') || W.find(w => w.role !== 'pri');
  const Ns = rowOf(out.id).N || 1, RL = +out.val || 8, Rs = rowOf(out.id).Rdc || 0.01;
  const Rp = Math.max(0.01, W.filter(w => w.role === 'pri').reduce((a, w) => a + (rowOf(w.id).Rdc || 0), 0)), Np = r.Np;
  const q = r.resp || {}, acL = kind === 'ac' && q.Lresp > 0, Lp = acL ? q.Lresp : r.Lm, Ll = Math.min(r.Ll, Lp * 0.5), k = Math.sqrt(Math.max(0, 1 - Ll / Lp)), Lh = pp ? Lp / 4 : Lp, Rh = pp ? Rp / 2 : Rp, x = P.x, c = P.c;
  const f = +sp.f || 1000, T = 1 / f, ncy = Math.max(10, +sp.cycles || 40), t2 = ncy * T, t1 = t2 - 10 * T;
  const Ls = [], L = (name, a, b, frac, R) => { const n = name; Ls.push(n); return [`L${n} ${a} ${n}_r ${g(Lh * frac * frac)}`, `R${n} ${n}_r ${b} ${g(Math.max(1e-3, R))}`]; };
  // cathode bias: R_k (bypassed by C_k) or a zener (a source with r_z) from the cathode node to ground, shared or one per tube
  const bmK = (tr.bp && tr.bp.bm) || 'fixed', kbShared = pp && S.tube.kshare !== 'each', kbNode = s => bmK === 'fixed' ? '0' : kbShared ? 'kb' : `kb${s}`;
  const net = [`* Glass & Iron SPICE export: ${S.topo === 'PP' ? 'push-pull' : 'single-ended'} output stage and transformer`, `* ${esc0(M.name || S.tube.key || '')}, ${md === 'ul' ? `ultralinear ${fx(x * 100, 0)} % tap` : md === 'wind' ? `separate screen winding x = ${fx(x * 100, 0)} %` : md === 'pent' ? 'fixed screen supply' : md === 'tri' ? 'triode-connected' : 'triode'}${c > 0 ? `, cathode winding ${fx(c * 100, 0)} %` : ''}`,
    `* B+ ${g(P.Vb)} V, I_q ${g((tr.Iq ?? P.Iq) * 1e3)} mA, Z_aa ${g(P.Raa)} ohm, ${bmK === 'fixed' ? `fixed bias ${g(tr.bias)} V` : bmK === 'cath' ? `cathode bias R_k ${g(tr.bp.Rk)} ohm${pp ? (kbShared ? ' shared' : ' per tube') : ''}, C_k ${g(+S.tube.Ck)} uF, V_k ${g(tr.bp.Vk)} V` : `zener cathode bias ${g(tr.bp.Vk)} V, r_z ${g(+S.tube.rz)} ohm`}, maximum drive ${g(tr.Vf)} V peak per grid`,
    `* transformer: L_p ${g(Lp)} H (${acL ? `small-signal, at the ${g(S.el.Presp)} W response level, as the app's response` : 'at full-power flux'}), leakage ${g(Ll)} H (k = ${k.toFixed(6)}), R_p ${g(Rp)} ohm, turns ${Np}:${Ns}, R_s ${g(Rs)} ohm, C_sh ${g(r.Csh || 0)} F (split: primary ${g(r.CA != null ? r.CA : r.Csh || 0)}, load side ${g(r.CB || 0)}, bridging ${g(r.CAB || 0)} F, referred), load ${RL} ohm`,
    `* Linear magnetics: no saturation${kind === 'ac' && isFinite(q.Rhx) ? '; core loss as R_hx across the primary' : '; no core loss'}; copper at DC resistance. Generated ${new Date().toISOString()}`, '', sub, ''];
  net.push(`VB bplus 0 ${g(P.Vb)}`);
  const vsNeeded = !tri && (md === 'pent' || md === 'wind'); if (vsNeeded) net.push(`VS vsup 0 ${g(P.Vs)}`);
  const half = (s, pl, sgn) => {   // s = 'a' | 'b'; winding runs plate A → B+ → plate B
    const lines = [], ul = md === 'ul' && x > 0.005 && x < 0.995, top = `p${s}`, tap = `t${s}`;
    if (sgn > 0) { if (ul) lines.push(...L(`a1`, top, tap, 1 - x, Rh * (1 - x)), ...L(`a2`, tap, 'bplus', x, Rh * x)); else lines.push(...L('a', top, 'bplus', 1, Rh)); }
    else { if (ul) lines.push(...L(`b2`, 'bplus', tap, x, Rh * x), ...L(`b1`, tap, top, 1 - x, Rh * (1 - x))); else lines.push(...L('b', 'bplus', top, 1, Rh)); }
    // screen feed: the tap, the fixed supply, a separate winding to the supply, or the plate through 100 ohm
    let scr = null;
    if (!tri) {
      if (md === 'ul') scr = x >= 0.995 ? top : x <= 0.005 ? 'bplus' : tap;
      else if (md === 'pent') scr = 'vsup';
      else if (md === 'wind') { scr = `w${s}`; lines.push(...(sgn > 0 ? L(`g${s}`, `w${s}`, 'vsup', x, 0.5) : L(`g${s}`, 'vsup', `w${s}`, x, 0.5))); }
      else { scr = `w${s}`; lines.push(`RTS${s} ${top} w${s} 100`); }
    }
    const kb = kbNode(s), kn = c > 0.001 ? `k${s}` : kb; if (c > 0.001) lines.push(...(sgn > 0 ? L(`k${s}`, kb, `k${s}`, c, 0.5) : L(`k${s}`, `k${s}`, kb, c, 0.5)));
    const scrT = tri ? '' : `g2${s}`;
    lines.push(`VIP${s} ${top} ${top}_t 0`); if (!tri) lines.push(`VIS${s} ${scr} ${scrT} 0`);
    lines.push(tri ? `XU${s} ${top}_t g${s} ${kn} PWR_TUBE` : `XU${s} ${top}_t ${scrT} g${s} ${kn} PWR_TUBE`);
    const ph = sgn > 0 ? 0 : 180;
    lines.push(kind === 'ac' ? `VG${s} g${s} 0 ${g(tr.bias)} AC 1 ${ph}` : `VG${s} g${s} 0 SIN(${g(tr.bias)} ${g(tr.Vf)} ${g(f)} 0 0 ${ph})`);
    return { lines, scrT, kn };
  };
  const A = half('a', 'pa', 1), B = pp ? half('b', 'pb', -1) : null;
  net.push(...A.lines); if (B) net.push(...B.lines);
  if (bmK !== 'fixed') {
    const nodes = [...new Set([kbNode('a'), ...(pp ? [kbNode('b')] : [])])], C = (bmK === 'cath' ? +S.tube.Ck : +S.tube.Cz) * 1e-6;
    nodes.forEach((nd, i) => {
      if (bmK === 'cath') net.push(`RK${i} ${nd} 0 ${g(tr.bp.Rk)}`); else net.push(`VZ${i} ${nd}_z 0 ${g(tr.bp.Vk)}`, `RZ${i} ${nd} ${nd}_z ${g(Math.max(0.01, +S.tube.rz || 0))}`);
      if (C > 0) net.push(`CK${i} ${nd} 0 ${g(C)}`);
      net.push(`.ic V(${nd})=${g(tr.bp.Vk)}`);
    });
  }
  net.push(`LS out LS_r ${g(Lp * Math.pow(Ns / Np, 2))}`, `RS LS_r 0 ${g(Rs)}`); Ls.push('S');
  net.push(`RL out 0 ${g(RL)}`);
  // winding capacitance as the app's two-node split, rewritten as two positive capacitors (a sum of squares):
  // C1 = q_AA from the primary to a node that follows r·V_B, C2 = q_BB − q_AB²/q_AA across the load; V_B = n·V(out) referred
  const lo = pp ? 'pb' : 'bplus', nR = Np / Ns, cA = r.CA != null ? r.CA : r.Csh || 0, cB = r.CB || 0, cAB = r.CAB || 0;
  const qAA = cA + cAB, qBB = cB + cAB, C1 = qAA, rr = qAA > 0 ? cAB / qAA : 0, C2 = Math.max(0, qBB - (qAA > 0 ? cAB * cAB / qAA : 0));
  if (C1 > 0) {
    if (Math.abs(rr) > 1e-4) net.push(`CSH pa csh_c ${g(C1)}`, `VCSH csh_c csh_e 0`, `ECSH csh_e ${lo} out 0 ${g(rr * nR)}`, `FCSH 0 out VCSH ${g(rr * nR)}`);
    else net.push(`CSH pa ${lo} ${g(C1)}`);
  }
  if (C2 * nR * nR > 1e-15) net.push(`CSL out 0 ${g(C2 * nR * nR)}`);
  if (kind === 'ac' && isFinite(q.Rhx) && q.Rhx > 0) net.push(`RHX pa ${lo} ${g(q.Rhx)}`);
  for (let i = 0; i < Ls.length; i++) for (let j = i + 1; j < Ls.length; j++) net.push(`K${Ls[i]}_${Ls[j]} L${Ls[i]} L${Ls[j]} ${k.toFixed(6)}`);
  const ng = sp.sim === 'ng'; net.push('');
  if (!ng) net.push('.options plotwinsize=0 numdgt=7');
  if (kind === 'ac') {
    if (ng) net.push('.control', 'ac dec 40 1 1Meg', 'meas ac gmax MAX vm(out)', 'meas ac g1k FIND vm(out) AT=1000', 'let th = g1k/sqrt(2)', 'meas ac fl WHEN vm(out)=th RISE=1', 'meas ac fh WHEN vm(out)=th FALL=LAST', '.endc');
    else net.push('.ac dec 40 1 1Meg', '.meas AC gmax MAX mag(V(out))', '.meas AC g1k FIND mag(V(out)) AT=1000', '.meas AC fl WHEN mag(V(out))=g1k/sqrt(2) RISE=1', '.meas AC fh WHEN mag(V(out))=g1k/sqrt(2) FALL=LAST');
  } else {
    // LTspice: ".meas TRAN name AVG expr FROM a TO b"; ngspice: ".meas tran name AVG par('expr') from=a to=b"
    const ms = (n, fn, e) => ng ? `.meas tran ${n} ${fn} ${/^[IV]\(\w+\)$/.test(e) ? e : `par('${e}')`} from=${g(t1)} to=${g(t2)}` : `.meas TRAN ${n} ${fn} ${e} FROM ${g(t1)} TO ${g(t2)}`;
    net.push(`.tran ${g(T / 500)} ${g(t2)} ${g(t1)} ${g(T / 500)}`, ng ? `.four ${g(f)} V(out)` : `.four ${g(f)} 9 V(out)`,
      ms('pout', 'AVG', `V(out)*V(out)/${g(RL)}`), ms('ia_avg', 'AVG', 'I(VIPa)'), ms('ia_pk', 'MAX', 'I(VIPa)'), ms('va_min', 'MIN', 'V(pa)'),
      ms('pa_a', 'AVG', `(V(pa)-V(${A.kn}))*I(VIPa)`), ...(tri ? [] : [ms('pg2_a', 'AVG', `(V(${A.scrT})-V(${A.kn}))*I(VISa)`), ms('ig2_avg', 'AVG', 'I(VISa)')]),
      ms('ib_avg', 'AVG', '-I(VB)'), ms('pin', 'AVG', `-V(bplus)*I(VB)${vsNeeded ? '-V(vsup)*I(VS)' : ''}`));
  }
  net.push('.end', '');
  return { text: net.join('\n'), notes };
}
const esc0 = s => String(s).replace(/[\r\n]/g, ' ');
// LTspice .log: "name: <expr>=value FROM .. TO .." or "name: <expr>=.. AT value"; THD from the .four block
function parseSpiceLog(txt) {
  const o = {}, lines = String(txt).replace(/\r/g, '').split('\n');
  for (const l of lines) {
    const ngm = /^\s*([a-z_]\w*)\s+=\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)/i.exec(l); if (ngm) { o[ngm[1].toLowerCase()] = +ngm[2]; continue; }   // ngspice: "name = value at=..."
    const m = /^\s*([a-z_]\w*):\s*(.*)$/i.exec(l); if (!m) continue;
    const at = /\bAT\s+([-+\d.eE]+)/.exec(m[2]); if (at) { o[m[1].toLowerCase()] = +at[1]; continue; }
    const v = /=\s*\(?\s*([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)/.exec(m[2]); if (v) o[m[1].toLowerCase()] = +v[1];
  }
  const thd = /Total Harmonic Distortion:\s*([-+\d.eE]+)\s*%/i.exec(txt) || /\bTHD:\s*([-+\d.eE]+)\s*%/.exec(txt); if (thd) o.thd = +thd[1];
  const fails = [...String(txt).matchAll(/Measurement\s+"?(\w+)"?\s+FAIL/gi)].map(m => m[1].toLowerCase()); if (fails.length) o._fail = fails;
  return o;
}
function spiceCompare() {
  const sp = spiceState(), m = sp.meas || {}; if (!sp.meas) return '';
  const tr = tubeRes, r = lastDesign, F = tr ? tr.tF : null, pp = S.topo === 'PP', n = pp ? 2 : 1, md = tr && TUBE.isTri(tr.P.model) ? 'tube-triode' : g2Mode(S.tube), scrB = md === 'ul' || md === 'tri';
  const rows = [];
  const add = (name, app, sim, unit, note) => rows.push({ name, app, sim, unit, note });
  if (tr && F) {
    add('Output power', tr.P1max, m.pout, 'W', 'app: fundamental, ideal transformer; SPICE: all harmonics, after copper loss');
    add('THD at the output', tr.thdF, m.thd, '%', 'no global feedback');
    add('Plate current, average per tube', F.Ip, m.ia_avg, 'A'); add('Peak plate current', F.ipk, m.ia_pk, 'A'); add('Lowest plate voltage', F.vmin, m.va_min, 'V');
    add('Plate dissipation per tube', F.Pa, m.pa_a, 'W'); if (!TUBE.isTri(tr.P.model)) { add('Screen dissipation per tube', F.Pg2, m.pg2_a, 'W'); add('Screen current, average', F.Ig2, m.ig2_avg, 'A'); }
    add('B+ current, average', n * (F.Ip + (scrB ? F.Ig2 : 0)), m.ib_avg, 'A'); add('Supply power', tr.PinF, m.pin, 'W');
  }
  if (r && r.resp) { add('Low −3 dB', r.resp.magX ? cross3(r.resp.fr, r.resp.magX).fL : r.resp.fL, m.fl, 'Hz', 'small signal at the response level; SPICE drives both grids'); add('High −3 dB, copper at DC resistance', r.resp.fHdc, m.fh, 'Hz', 'like for like: the netlist has plain resistors'); add('High −3 dB, app with AC copper loss', r.resp.fH, null, 'Hz', 'skin and proximity raise R_p, R_s with frequency; not in the netlist'); }
  const body = rows.filter(q => q.sim != null || q.app != null).map(q => { const d = q.sim != null && q.app ? 100 * (q.sim - q.app) / Math.abs(q.app) : null, cls = d == null ? '' : Math.abs(d) <= 5 ? 'sp-ok' : Math.abs(d) <= 15 ? 'sp-warn' : 'sp-bad';
    return `<tr class="${cls}"><td>${q.name}${q.note ? `<div class="note">${q.note}</div>` : ''}</td><td class="num">${q.app != null && isFinite(q.app) ? SI(q.app, q.unit) : '—'}</td><td class="num">${q.sim != null ? SI(q.sim, q.unit) : '—'}</td><td class="num">${d == null ? '—' : (d > 0 ? '+' : '') + fx(d, 1) + ' %'}</td></tr>`; }).join('');
  return `<h3 style="margin:12px 0 6px">${TR('SPICE against the app')}${sp.measFile ? `: ${esc(sp.measFile)}` : ''}</h3><div class="scroll"><table class="res"><tr><th>Quantity</th><th>App</th><th>SPICE</th><th>Difference</th></tr>${body}</table></div>
    ${m._fail ? `<p class="note">LTspice could not evaluate: ${m._fail.join(', ')}.</p>` : ''}<p class="note">Within 5 % green, 15 % amber. Expect the output power to read a little lower in SPICE (winding resistance, leakage) and THD to differ where the transformer's magnetizing current matters (low test frequency). Imported ${esc((sp.measDate || '').slice(0, 16).replace('T', ' '))}.</p>`;
}
function spiceBoxHTML() {
  const sp = spiceState(), why = spiceReady();
  return `<div class="fields" style="padding:0 14px 8px"><label>Test frequency (Hz)<input id="spF" inputmode="decimal" value="${esc(sp.f)}"></label><label>Cycles simulated (last 10 measured)<input id="spC" inputmode="numeric" value="${esc(sp.cycles)}"></label><label>Simulator<select id="spSim"><option value="lt" ${sp.sim !== 'ng' ? 'selected' : ''}>LTspice</option><option value="ng" ${sp.sim === 'ng' ? 'selected' : ''}>ngspice</option></select></label></div>
    <div class="row" style="padding:0 14px 8px;flex-wrap:wrap;gap:8px"><button class="btn pri" id="spTran" ${why ? 'disabled' : ''}>Download netlist: large signal at maximum drive</button><button class="btn" id="spAC" ${why ? 'disabled' : ''}>Download netlist: frequency response</button>${typeof kdOn === 'function' && kdOn() && kdRun() ? `<button class="btn" id="spKD">${TR('Download netlist: cathode drive (ngspice)')}</button>${kdLarge() ? `<button class="btn" id="spKDT">${TR('Download netlist: cathode drive, transient at the maximum (ngspice)')}</button>` : ''}` : ''}<label class="btn" style="display:inline-flex;align-items:center">Import simulator log<input type="file" id="spLog" accept=".log,.txt,.out" multiple hidden></label>${sp.meas ? '<button class="btn" id="spClear">Clear the SPICE results</button>' : ''}</div>
    ${typeof kdOn === 'function' && kdOn() ? `<p class="note" style="padding:0 14px;margin:0 0 6px">${TR('The cathode-drive netlist holds the driver, the interstage transformer (large coupled inductances with the copper resistances) and the output tube loaded by R′_L, with the same tube models. ngspice prints the operating points, the gain from the driver grid to the output plate and the output resistance at the plate, at 1 kHz.')} ${TR('The transient netlist drives the driver grid at the maximum drive with a 1 kHz sine (inductances 100 H, coupling capacitors 100 µF), runs 700 ms and measures the last 10 ms: output power, grid voltage, mean and extreme currents, and the Fourier analysis of the output plate.')}</p>` : ''}<p class="note" style="padding:0 14px;margin:0">${why ? esc(why) + ' ' : ''}The netlist holds the power tubes as behavioural subcircuits of the model in use (Koren, Ayumi, Child–Langmuir, power law, polynomial or linear), the bias and drive sources, B+ and the screen supply, and the transformer as coupled inductors with its copper resistance, leakage and shunt capacitance, loaded by the speaker resistance. It ends with .four and .meas directives. Run it in LTspice and import the .log file it writes next to the netlist, or in ngspice as <code>ngspice -b netlist.cir -o netlist.log</code> and import that log. The measurements come back here, are compared with the app's numbers and are kept with the session.</p>
    <div style="padding:0 14px 12px">${spiceCompare()}</div>`;
}
function renderSpiceBox() { const n = $('#spiceBox'); if (!n) return; const op = n.querySelector('details.box'); n.innerHTML = box('SPICE: export a netlist and compare', spiceBoxHTML(), !!(op && op.open)); }
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('button'); if (!b) return;
  if (b.id === 'spTran' || b.id === 'spAC') {
    const kind = b.id === 'spAC' ? 'ac' : 'tran', o = spiceNetlist(kind); if (o.err) { fileMsg(o.err); return; }
    const nm = safeName((($('#sesName') || {}).value || 'design') + ' ' + (S.topo === 'PP' ? 'PP' : 'SE') + (kind === 'ac' ? ' AC' : ' tran') + (spiceState().sim === 'ng' ? ' ngspice' : '')) + '.cir';
    if (DL) { try { await DL.save({ filename: nm, data: o.text }); fileMsg('Saved ' + nm + (o.notes.length ? '. ' + o.notes.join(' ') : '')); return; } catch (err) { if (err && err.code === 'declined') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([o.text], { type: 'text/plain' })); a.download = nm; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  if (b.id === 'spKD' || b.id === 'spKDT') {
    const r = kdRun(), L = b.id === 'spKDT' ? kdLarge() : null, txt = r && (L ? TUBE.kdrvTranNetlist(r.D, r, L.vmax) : TUBE.kdrvNetlist(r.D, r)); if (!txt) { fileMsg(TR('This tube model has no SPICE form.')); return; }
    const nm = safeName((($('#sesName') || {}).value || 'design') + ' cathode drive ' + (L ? 'tran ' : '') + 'ngspice') + '.cir';
    if (DL) { try { await DL.save({ filename: nm, data: txt }); fileMsg('Saved ' + nm); return; } catch (err) { if (err && err.code === 'declined') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = nm; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  if (b.id === 'spClear') { const sp = spiceState(); delete sp.meas; delete sp.measFile; save(); renderSpiceBox(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'spSim') { spiceState().sim = t.value; save(); }
  if (t.id === 'spF' || t.id === 'spC') { const v = parseFloat(t.value); if (v > 0) { spiceState()[t.id === 'spF' ? 'f' : 'cycles'] = v; save(); } }
  if (t.id === 'spLog' && t.files && t.files.length) {
    const sp = spiceState(), names = []; sp.meas = sp.meas || {};
    for (const f of t.files) { const txt = await f.text(); Object.assign(sp.meas, parseSpiceLog(txt)); names.push(f.name); }
    sp.measFile = names.join(', '); sp.measDate = new Date().toISOString(); t.value = ''; save(); renderSpiceBox();
    const det = document.querySelector('#spiceBox details.box'); if (det) det.open = true;
  }
});
window.__spice = spiceNetlist;   // test hook
