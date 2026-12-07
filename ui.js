{
const $ = (q, r = document) => r.querySelector(q);
const LS = 'txdesign-v1';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SI = (v, u = '', p = 3) => {
  if (v == null || !isFinite(v)) return '—';
  const a = Math.abs(v); if (a === 0) return '0 ' + u;
  for (const [m, s] of [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']])
    if (a >= m * 0.9995) return +(v / m).toPrecision(p) + ' ' + s + u;
  return v.toExponential(2) + ' ' + u;
};
const fx = (v, d = 2) => v == null || !isFinite(v) ? '—' : v.toFixed(d);
const keyOf = (app, topo, core) => app === 'PT' ? `PT-${core}` : `OPT-${topo}-${core}`;
let stores = {}, key = '', S = null, timer = null, lastDesign = null;
// a saved design may be incomplete (older version, hand-edited or damaged file): add what is missing from the defaults.
// Fields that ensureEl / ensureTube migrate by their absence are left to them.
let healed = [];
const HEAL_SKIP = { el: ['nMode', 'fLt', 'J', 'fill', 'dTmax', 'leakCorr', 'leakK', 'rating', 'duty', 'od', 'BacPct', 'BpkPct'], mat: ['Blim', 'hyst', 'jaK', 'jaC', 'jaBR'], ei: ['ratio'], tube: ['Vg2ref', 'gstep', 'curves'] };
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
function healFill(dst, src, path) {
  for (const k in src) {
    const at = path ? path + '.' + k : k;
    if (dst[k] === undefined) { if ((HEAL_SKIP[path] || []).includes(k)) continue; dst[k] = JSON.parse(JSON.stringify(src[k])); healed.push(at); }
    else if (isObj(dst[k]) && isObj(src[k])) healFill(dst[k], src[k], at);
  }
}
function healStore(s, k) {
  if (!isObj(s)) return s;
  const p = String(k).split('-'), app = s.app === 'OPT' || s.app === 'PT' ? s.app : (p[0] === 'PT' ? 'PT' : 'OPT');
  const topo = app === 'PT' ? 'SE' : (s.topo === 'SE' || s.topo === 'PP' ? s.topo : (p[1] === 'PP' ? 'PP' : 'SE'));
  const core = s.core === 'EI' || s.core === 'TOR' ? s.core : (p[p.length - 1] === 'TOR' ? 'TOR' : 'EI');
  const t = template(app, topo, core), hadW = Array.isArray(s.W);
  if (s.matKey && MATERIALS[s.matKey]) t.mat = { ...MATERIALS[s.matKey] };
  if (t.tube && isObj(s.tube)) {
    const P = TUBE.PRESETS[s.tube.key];
    if (P) t.tube.model = { ...P }; else if (isObj(s.tube.model)) delete t.tube.model; else if (s.tube.key !== undefined) s.tube.key = t.tube.key;
  }
  if (hadW && s.build === undefined) { s.build = s.W.map(w => w.id).join(', '); healed.push('build'); }
  migrateKd(s.tube);
  healFill(s, t, '');
  return s;
}
// task 006: a design saved with the driver topology 'kdrv' (cathode drive, a Driver-tab option until then) moves to the
// cathode-driven topology: S.tube.conn = 'cd', the same fields (same names) in S.tube.cd, and the voltage driver back to its
// defaults, switched off. The preamp is left as saved. Silent, like the rest of the healing.
const KD_KEYS = ['key', 'Vb', 'kmode', 'Iqd', 'ni', 'Rip', 'Ris', 'kfb', 'ks', 'ka2', 'kvmax', 'kvpk', 'kal', 'kth'];
function migrateKd(t) {
  if (!isObj(t) || !isObj(t.drv) || t.drv.topo !== 'kdrv') return;
  const d = t.drv; t.conn = 'cd'; t.cd = {}; KD_KEYS.forEach(k => { if (d[k] !== undefined) t.cd[k] = d[k]; });
  t.drv = { on: false, coupling: 'cap', inMode: 'se', Rs: d.Rs ?? 1, sens: d.sens ?? 1, Cgk: '', Cga: '', Vhk: '', topo: 'cc', key: '12AX7', Vb: 300, Ra: 100, Rk: 1500, Ck: 22 };
}
function healAll(all, cur) { healed = []; Object.keys(all).forEach(k => healStore(all[k], k)); return all[cur]; }
function healProj(p, s) { const d = { topo: s.app === 'OPT' ? s.topo : 'SE', cores: { OPT: s.app === 'OPT' ? s.core : 'EI', PT: s.app === 'PT' ? s.core : 'EI' } }; return isObj(p) ? { ...d, ...p, cores: { ...d.cores, ...(p.cores || {}) } } : d; }

let proj = null;   // the amplifier: output topology first, then the OPT and the PT designed for it
// boot: the default classic design, unless Settings asks to reopen the last session. A fresh boot leaves the saved session alone until you change something.
let bootLast = false; try { bootLast = !!((JSON.parse(localStorage.getItem('txdesign-ui') || '{}').set || {}).bootLast) || localStorage.getItem('txdesign-test-alltabs') === '1'; } catch (e) {}   // the test layout keeps the old boot
const BOOT_CLASSIC = '6v6pp'; let holdSave = !bootLast;
if (bootLast) { try { const j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j && j.stores && j.stores[j.key]) { healAll(j.stores, j.key); stores = j.stores; key = j.key; proj = healProj(j.proj, stores[key]); } } catch (e) {} }
else { const c = CLASSICS[BOOT_CLASSIC]; key = keyOf(c.app, c.topo, c.core); stores = { [key]: c.make() }; proj = { topo: c.topo, cores: { OPT: c.core, PT: 'EI' } }; }
['input', 'change', 'pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, e => { if (e.isTrusted && !(e.target.closest && e.target.closest('#setDlg, .bootLastLbl'))) holdSave = false; }, true));
if (!S) { if (!stores[key]) { key = keyOf('OPT', 'SE', 'EI'); stores[key] = template('OPT', 'SE', 'EI'); } S = stores[key]; }
if (!proj) proj = { topo: S.app === 'OPT' ? S.topo : 'SE', cores: { OPT: S.app === 'OPT' ? S.core : 'EI', PT: S.app === 'PT' ? S.core : 'EI' } };
const save = () => { if (holdSave) return; try { localStorage.setItem(LS, JSON.stringify({ stores, key, proj })); } catch (e) {} };
/*I18N*/
/*SCHEM*/
/*LIBUI*/
/*FOM*/
/*SPICEUI*/
function switchTo(app, topo, core) { proj.topo = topo; proj.cores[app] = core; key = keyOf(app, topo, core); if (!stores[key]) stores[key] = template(app, topo, core); S = stores[key]; if (app === 'PT') linkPT(); renderInputs(); compute(); save(); }

// the classic design for a case (the first listed), if any: Reset this case loads it
function classicFor(app, topo, core) { const c = Object.values(CLASSICS).find(c => c.app === app && c.topo === topo && c.core === core); return c || null; }
function bootLastSet(on) { SET().bootLast = on; saveUI(); if (on && holdSave && localStorage.getItem(LS) && confirm(TR('Open the last session now? (This run started with the classic design.)'))) location.reload(); }
document.addEventListener('change', e => { const t = e.target; if (t && (t.id === 'bootLastChk' || t.dataset.set === 'bootLast')) bootLastSet(t.checked); });
// a classic complete design replaces its case (asks first), then opens it
document.addEventListener('change', e => { const t = e.target; if (!t || t.id !== 'classicD' || !t.value) return; const c = CLASSICS[t.value]; t.value = ''; if (!c) return;
  const k = keyOf(c.app, c.topo, c.core); if (stores[k] && !confirm(TR('This replaces the design in that case with the classic one. Continue?'))) return;
  healed = []; stores[k] = c.make(); if (c.app === 'OPT') proj.topo = c.topo; switchTo(c.app, c.topo, c.core); syncToggles(); });

// ---------- toggles ----------
document.querySelectorAll('[data-tog]').forEach(g => g.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const t = g.dataset.tog, v = b.dataset.v;
  if (t === 'app') switchTo(v, proj.topo, proj.cores[v] || 'EI');
  else if (t === 'core') switchTo(S.app, proj.topo, v);
  else if (t === 'topo') switchTo(S.app, v, S.core);
  else { if (t === 'dc') S.dc = v === '1'; else S.gapMode = v; renderInputs(); compute(); }
}));
function syncToggles() {
  const cur = { app: S.app, core: S.core, topo: proj.topo, dc: S.dc ? '1' : '0', gapMode: S.gapMode };
  document.querySelectorAll('[data-tog]').forEach(g => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === cur[g.dataset.tog]))));
  $('#togTopo').title = S.app === 'PT' ? 'Output stage this power transformer feeds' : 'Output stage topology';
}

// ---------- fields ----------
const F = (path, label, o = {}) => ({ path, label, ...o });
const G = t => ({ html: `<h4 class="fgrp">${t}</h4>` });   // group heading inside a field grid
const getP = p => p.split('.').reduce((o, k) => o == null ? o : o[k], S);
const setP = (p, v) => { const ks = p.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], S)[last] = v; };
function fElectrical() {
  const pp = S.topo === 'PP', L = !!(S.app === 'OPT' && S.tube && S.tube.on && S.tube.link);
  if (S.app === 'OPT') return [
    G('Load and source'), F('el.P', 'Output power (W)', { ro: L }), F('el.Raa', pp ? 'Plate-to-plate load (Ω)' : 'Plate load (Ω)', { ro: L }),
    F('el.Rsrc', pp ? 'Source resistance, plate to plate (Ω)' : 'Source resistance r_p (Ω)', { ro: L }), outZField(),
    ...(pp ? [F('el.ppClass', 'Operation at full power', { ro: L, sel: [['A', 'Class A'], ['B', 'Class B / AB']] })] : []),
    ...(S.dc ? [F('el.Idc', pp ? 'DC per tube (A)' : 'Primary DC (A)', { ro: L })] : []),
    ...(S.dc && pp ? [F('el.imb', 'DC imbalance (%)')] : []),
    G('Rating'), F('el.rating', 'Power rating', { sel: [['guitar', 'Guitar: clipped square wave, continuous'], ['sine', 'Sine wave, continuous']] }),
    ...(S.el.rating === 'guitar' ? [F('el.od', 'Overdrive depth at the output stage', { sel: [['6', '6 dB past clipping: edge of breakup'], ['12', '12 dB: crunch'], ['20', '20 dB: high gain'], ['inf', 'Square wave (limit)']] }), F('el.duty', 'Time at full overdrive (%)')] : []),
    F('el.Presp', 'Response test level (W)'),
    G('Bass and primary turns'), F('el.f', 'Lowest full-power frequency (Hz)'),
    F('el.nMode', 'Primary turns from', { sel: [['fL', 'f_L target and flux limit (larger wins)'], ['B', 'Flux limit only'], ['manual', 'Manual']] }),
    ...(S.el.nMode === 'fL' ? [F('el.fLt', 'Low −3 dB target f_L (Hz)')] : []), ...(S.el.nMode === 'manual' ? [F('el.Np', 'Primary turns, total')] : []),
    G('Core material and flux limits'), matField(), F('mat.Blim', 'Material flux limit B_lim (T)'), F('el.BacPct', `B_ac at that frequency, % of B_lim <span class="note num" id="tBac"></span>`), F('el.BpkPct', `Peak flux B_dc + B_ac, % of B_lim <span class="note num" id="tBpk"></span>`),
    ...fSizing()];
  return [G('Power stage'), F('el.stageLink', `Set the windings from the ${proj.topo === 'PP' ? 'push-pull' : 'single-ended'} power stage (B+, current, heaters)`, { chk: 1 }),
    ...(S.el.stageLink !== false ? [F('el.rect', 'Rectifier', { sel: Object.entries(RECT).map(([k, r]) => [k, r.name]) }), F('el.IdcX', 'Other B+ current: preamp, driver, bias (mA)'), F('el.IhX', 'Other 6.3 V heaters: preamp tubes (A)')] : []),
    G('Mains'), F('el.Vline', 'Line voltage (V rms)'), F('el.f', 'Line frequency (Hz)'), F('el.Rline', 'Line source resistance (Ω)'),
    G('Primary turns'), F('el.nMode', 'Primary turns from', { sel: [['B', 'Flux target B'], ['manual', 'Manual']] }), ...(S.el.nMode === 'manual' ? [F('el.Np', 'Primary turns')] : []),
    G('Core material and flux limits'), matField(), F('mat.Blim', 'Material flux limit B_lim (T)'), F('el.BacPct', `Working B peak, % of B_lim <span class="note num" id="tBac"></span>`), F('el.BpkPct', `Peak flux limit, % of B_lim <span class="note num" id="tBpk"></span>`),
    ...fSizing()];
}
const fSizing = () => [G('Sizing limits'), F('el.wireAuto', 'Wire size from current density', { chk: 1 }), ...(S.el.wireAuto ? [F('el.J', 'Current density (A/mm²)')] : []),
  F('el.fill', 'Window fill limit for sizing (%)'), F('el.dTmax', 'Temperature-rise limit (°C)'), G('Models'), F('el.leakCorr', 'Leakage model', { sel: [['rogowski', 'Winding-end correction (Rogowski)'], ['fixed', 'Fixed factor'], ['off', 'No correction']] }), ...(S.el.leakCorr === 'fixed' ? [F('el.leakK', 'Leakage factor')] : [])];
function ensureEl() {
  if (S.app === 'PT') linkPT();
  const el = S.el;
  if (!el.nMode) el.nMode = el.autoN === false ? 'manual' : (S.app === 'OPT' ? 'fL' : 'B');
  if (S.app !== 'OPT' && el.nMode === 'fL') el.nMode = 'B';
  if (!(el.fLt > 0)) el.fLt = S.topo === 'PP' ? 10 : 15; if (!(el.J > 0)) el.J = 2.5; if (!(el.fill > 0)) el.fill = 85; if (!(el.dTmax > 0)) el.dTmax = 40;
  if (!(S.ei.ratio > 0)) S.ei.ratio = 1.25;
  if (!el.leakCorr) el.leakCorr = 'rogowski'; if (!(el.leakK > 0)) el.leakK = 0.87;
  if (S.app === 'OPT' && !el.rating) { el.rating = 'guitar'; el.duty = 100; if (el.f < 50) el.f = 65; if (el.fLt < 20) el.fLt = 35; }
  if (!(+S.mat.Blim > 0)) S.mat.Blim = MATERIALS[S.matKey] ? MATERIALS[S.matKey].Blim : +(0.8 * S.mat.Js).toFixed(2);
  if (!isFinite(+el.BacPct) || !isFinite(+el.BpkPct)) { el.BacPct = Math.round(100 * el.Bac / S.mat.Blim); el.BpkPct = Math.round(100 * el.Bmax / S.mat.Blim); }
  syncLimits();
  if (!(el.duty >= 0)) el.duty = 100; if (el.od === undefined) el.od = 'inf';
  const mt = S.mat; if (mt.hyst === undefined) { mt.hyst = true; mt.jaK = 0; mt.jaC = mt.Js < 1.6 && mt.mum > 50000 ? 0.3 : 0.2; mt.jaBR = mt.jaC > 0.25 ? 0.05 : 0.1; }
}
function fCore() {
  const man = S.gapMode === 'manual';
  if (S.core === 'EI') return [G('Lamination and stack'), F('ei.a', 'Centre leg width a (mm)'), F('ei.S', 'Stack height S (mm)'), F('ei.kst', 'Stacking factor'),
    F('ei.custom', 'Custom window (otherwise scrapless EI)', { chk: 1 }), ...(S.ei.custom ? [F('ei.w', 'Window width (mm)'), F('ei.h', 'Window height (mm)')] : []),
    G('Gap'), F('gap.resid', S.gapMode === 'none' ? 'Joint residual gap of the laminations (mm), 0 = ideal core' : 'Smallest gap Auto may use, joint residual (mm)'), ...(man ? [F('gap.lg', 'Total gap in path (mm) = 2 × spacer')] : []),
    G('Size search'), F('ei.ratio', 'Extra S / a to include when sizing')];
  return [G('Core'), F('tor.OD', 'Outer diameter (mm)'), F('tor.ID', 'Inner diameter (mm)'), F('tor.HT', 'Height (mm)'), F('tor.kst', 'Stacking factor'),
    ...(man ? [G('Gap'), F('gap.lg', 'Total gap, cut core (mm)')] : [])];
}
const fHyst = () => [G('Hysteresis loop'), F('mat.hyst', 'Hysteresis loop (Jiles–Atherton)', { chk: 1 }), ...(S.mat.hyst ? [F('mat.jaK', 'Pinning k_JA at B_ref (A/m, 0 = from k_h)'), F('mat.jaC', 'Reversible fraction c_JA'), F('mat.jaBR', 'Rayleigh knee B_R (T)')] : [])];
const fMat = () => [G('Magnetization curve'), F('mat.Js', 'Saturation J_s (T)'), F('mat.mui', 'Initial μ_r'), F('mat.mum', 'Maximum μ_r'), F('mat.Hr', 'Low-field transition H_r (A/m)'),
  F('mat.p', 'Knee sharpness p'), G('Losses'), F('mat.kh', 'Hysteresis k_h (W/kg at 1 T, 1 Hz)'), F('mat.beta', 'Steinmetz β'), F('mat.kex', 'Excess loss k_ex'),
  F('mat.rho', 'Resistivity (µΩ·cm)', { sc: 1e-8 }), F('mat.d', 'Lamination thickness (mm)'), G('Mass'), F('mat.dens', 'Density (kg/m³)')];
const fIns = () => [G('Insulation thickness'), F('ins.tb', S.core === 'EI' ? 'Bobbin wall (mm)' : 'Core wrap (mm)'), ...(S.core === 'EI' ? [F('ins.marg', 'End margin each side (mm)')] : []),
  F('ins.tl', 'Between layers (mm)'), F('ins.ts', 'Between sections (mm)'), F('ins.to', 'Outer wrap (mm)'),
  G('Wire and temperature'), F('ins.grade', 'Wire enamel', { sel: [[1, 'Grade 1'], [2, 'Grade 2']] }), F('ins.pf', 'Winding looseness factor'), F('ins.T', 'Copper temperature (°C)'),
  G('Dielectric and capacitance'), F('ins.er', 'Insulation ε_r'), F('Csh', 'Shunt C override (pF, blank = estimate)', { blank: 1 })];
const MAT_SHORT = { 'GO-T': 'GO strip', 'GO-EI': 'GO EI', NO35: 'M19 0.35', NO50: 'M800 0.5', NI50: '50 % Ni', NI80: '80 % Ni', custom: 'custom' };
// speaker load: the impedance of the first output winding
const outZField = () => { const w = S.W.find(x => x.role === 'out'); if (!w) return { html: '' }; const v = w.spec === 'Z' ? +w.val : null, opts = [2, 4, 8, 16]; if (v && !opts.includes(v)) opts.push(v);
  return { html: `<label>Speaker load (Ω), winding ${esc(w.id)}<select id="outZ" aria-label="Speaker load">${v ? '' : '<option selected>set by turns or voltage</option>'}${opts.sort((p, q) => p - q).map(o => `<option value="${o}" ${o === v ? 'selected' : ''}>${o} Ω</option>`).join('')}</select></label>` }; };
const matField = () => ({ html: `<label>Core material<select id="matSel2" aria-label="Core material">${Object.entries(MATERIALS).map(([k, m]) => `<option value="${k}" ${S.matKey === k ? 'selected' : ''}>${m.name}</option>`).join('')}<option value="custom" ${S.matKey === 'custom' ? 'selected' : ''}>Custom (edited)</option></select></label>` });
// switching material: keep the same margin to saturation when the flux limits follow the material
function setMaterial(key) {
  if (MATERIALS[key]) S.mat = { ...MATERIALS[key] };
  S.matKey = key; syncLimits();
}
// flux limits are percentages of the material's B_lim; keep the tesla values in step for display
function syncLimits() { const L = TX.fluxLimits(S); S.el.Bac = L.Bac; S.el.Bmax = L.Bmax; }
function fieldHTML(f) {
  if (f.html) return f.html;
  const v = getP(f.path), id = 'f_' + f.path.replace('.', '_');
  if (f.chk) return `<label class="chk full"><input type="checkbox" id="${id}" data-p="${f.path}" ${v ? 'checked' : ''}>${f.label}</label>`;
  if (f.sel) return `<label>${f.label}<select id="${id}" data-p="${f.path}" ${f.ro ? 'disabled' : ''}>${f.sel.map(([a, b]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
  const shown = v === '' || v == null ? '' : (f.sc ? +(v / f.sc).toPrecision(6) : v);
  return `<label>${f.label}<input id="${id}" data-p="${f.path}" ${f.sc ? `data-sc="${f.sc}"` : ''} ${f.blank ? 'data-blank="1"' : ''} ${f.ro ? 'disabled title="Set by the tube stage"' : ''} inputmode="decimal" autocomplete="off" value="${esc(shown)}"></label>`;
}
const box = (title, body, open = true) => `<details class="box" ${open ? 'open' : ''}><summary>${title}</summary>${body}</details>`;
function wRow(w, i) {
  const sel = (f, opts) => `<select data-w="${i}" data-f="${f}" aria-label="${f}">${opts.map(([a, b]) => `<option value="${a}" ${String(w[f]) === String(a) ? 'selected' : ''}>${b}</option>`).join('')}</select>`;
  const inp = (f, cls = 'n') => `<input class="${cls}" data-w="${i}" data-f="${f}" aria-label="${f}" autocomplete="off" value="${esc(w[f] ?? '')}" ${f === 'id' ? '' : 'inputmode="decimal"'}>`;
  return `<tr><td>${inp('id', 'id')}</td><td>${sel('role', [['pri', 'Primary'], ['out', 'Output'], ['aux', 'Aux']])}</td>
  <td>${w.role === 'pri' ? '<span class="note">share</span>' : sel('spec', [['Z', 'Z (Ω)'], ['V', 'V rms'], ['ratio', '× N_p'], ['N', 'turns']])}</td>
  <td>${w.role === 'pri' ? inp('share') : inp('val')}</td><td>${S.el.wireAuto ? `<input class="n" disabled title="From the current density" value="${lastDesign && lastDesign.W[i] ? lastDesign.W[i].d : 'auto'}">` : inp('d')}</td><td>${inp('st')}</td>
  <td><input type="checkbox" data-w="${i}" data-f="par" ${w.par ? 'checked' : ''} aria-label="Sections in parallel"></td>
  <td>${w.role === 'pri' ? '<span class="note">aid</span>' : sel('pol', [['-1', 'load'], ['1', 'aid']])}</td>
  <td>${inp('I')}</td><td>${inp('Idc')}</td><td><button class="btn" data-del="${i}" aria-label="Remove winding">×</button></td></tr>`;
}
function renderInputs() {
  ensureEl(); syncToggles(); renderTube(); renderCore();
  const matOpts = Object.entries(MATERIALS).map(([k, m]) => `<option value="${k}" ${S.matKey === k ? 'selected' : ''}>${m.name}</option>`).join('') + `<option value="custom" ${S.matKey === 'custom' ? 'selected' : ''}>Custom (edited)</option>`;
  $('#specInputs').innerHTML =
    box(S.app === 'OPT' ? 'Specification and material: output transformer' : 'Specification and material: power transformer', `<div class="fields">${fElectrical().map(fieldHTML).join('')}</div>${S.app === 'OPT' && S.tube && S.tube.on && S.tube.link ? '<p class="note" style="padding:0 14px 12px;margin:0">Greyed values come from the tube stage above.</p>' : ''}`);
  $('#buildInputs').innerHTML =
    box('Core', `<div class="fields">${fCore().map(fieldHTML).join('')}</div>`) +
    box('Core material', `<div class="fields"><label class="full">Preset<select id="matSel">${matOpts}</select></label>${fMat().map(fieldHTML).join('')}${fHyst().map(fieldHTML).join('')}</div><p class="note" style="padding:0 14px 12px;margin:0">Presets are approximate; fit J_s, μ and the loss constants to your datasheet. Check the B–H plot. With k_JA = 0 the pinning is set so the loop energy matches k_h at the reference flux, then follows Steinmetz at medium flux and B³ (Rayleigh) below B_R.</p>`, false) +
    box('Wire, insulation and temperature', `<div class="fields">${fIns().map(fieldHTML).join('')}</div>`, false) +
    box('Windings and build order', `<div class="row" style="padding:0 14px 8px;gap:8px 16px;align-items:center"><label class="chk"><input type="checkbox" id="wAutoW" data-p="el.wireAuto" ${S.el.wireAuto ? 'checked' : ''}> Wire size from current density</label>${S.el.wireAuto ? `<label class="note" style="display:flex;align-items:center;gap:6px">J (A/mm²)<input id="wJW" data-p="el.J" inputmode="decimal" autocomplete="off" value="${esc(S.el.J)}" style="width:5em"></label>` : '<span class="note">Type each wire diameter in the Wire mm column.</span>'}</div><div class="scroll" style="padding:0 10px"><table class="wt"><thead><tr><th>Id</th><th>Role</th><th>Spec</th><th>Value</th><th>Wire mm</th><th>Strands</th><th>∥</th><th>Pol</th><th>I ac</th><th>I dc</th><th></th></tr></thead><tbody>${S.W.map(wRow).join('')}</tbody></table></div>
      <div class="fields" style="margin-top:8px"><label class="full">Build order, core outward (repeat an id to split it into sections)<input id="buildOrder" value="${esc(S.build)}" autocomplete="off"></label></div>
      <div class="row"><button class="btn" id="addW">Add winding</button></div>
      <p class="note" style="padding:0 14px 12px;margin:0">Primary windings are in series and split the turns by share (two halves for push-pull, extra parts for screen taps). Blank I ac / I dc means automatic. ∥ connects a winding's sections in parallel. Pol "aid" carries current with the primary (cathode feedback); "load" delivers it.</p>`);
  { const fb = $('#fileBox'), op = fb.querySelector('details.box'); fb.innerHTML = box('Sessions: save and open', sessionsHTML(), !op || op.open); }
}
const ins = $('#out');
function onField(t) {
  if (t.dataset.p) {
    let v;
    if (t.type === 'checkbox') v = t.checked;
    else if (t.tagName === 'SELECT') { v = t.value; if (/^-?\d+(\.\d+)?$/.test(v)) v = +v; }
    else {
      if (t.value.trim() === '') { if (t.dataset.blank) v = ''; else return; }
      else { const n = parseFloat(t.value); if (!isFinite(n)) return; v = t.dataset.sc ? n * +t.dataset.sc : n; }
    }
    setP(t.dataset.p, v);
    { const id = t.dataset.p.replace('.', '_'); ['cs_', 'cn_'].forEach(pf => { const n = document.getElementById(pf + id); if (n) n.value = v; }); }
    if (t.dataset.p.startsWith('mat.')) S.matKey = 'custom';
    return t.type === 'checkbox' || t.tagName === 'SELECT';
  }
  if (t.dataset.w != null) {
    const w = S.W[+t.dataset.w], f = t.dataset.f;
    let v = t.type === 'checkbox' ? t.checked : t.value;
    if (['val', 'd', 'st', 'share'].includes(f)) { const n = parseFloat(v); if (!isFinite(n)) return; v = n; }
    if (f === 'I' || f === 'Idc') { if (String(v).trim() === '') v = ''; else { const n = parseFloat(v); if (!isFinite(n)) return; v = n; } }
    if (f === 'pol') v = +v;
    if (f === 'id') { const old = w.id; v = String(v).trim().replace(/[\s,;/]/g, ''); if (!v) return; S.build = S.build.split(/[\s,;/]+/).filter(Boolean).map(x => x === old ? v : x).join(', '); const bo = $('#buildOrder'); if (bo) bo.value = S.build; }
    w[f] = v;
    if (f === 'role') { if (v === 'pri') Object.assign(w, { spec: 'share', share: 1, pol: 1 }); else if (v === 'out') Object.assign(w, { spec: S.app === 'OPT' ? 'Z' : 'V', val: S.app === 'OPT' ? 8 : 100, pol: -1 }); else Object.assign(w, { spec: 'ratio', val: 0.1, pol: -1 }); }
    return f === 'role' || f === 'spec';
  }
  if (t.id === 'buildOrder') { S.build = t.value; return false; }
  if (t.id === 'matSel' || t.id === 'matSel2') { setMaterial(t.value); return true; }
  if (t.id === 'outZ') { const w = S.W.find(x => x.role === 'out'); if (w && +t.value > 0) { w.spec = 'Z'; w.val = +t.value; } return true; }
  return undefined;   // not one of these inputs: other panels handle it
}
function handle(e) {
  const t = e.target;
  if (e.type === 'input' && (t.type === 'checkbox' || t.tagName === 'SELECT')) return;
  const re = onField(t);
  if (re === undefined) return;
  if (re) { const id = t.id; renderInputs(); if (id) { const n = document.getElementById(id); if (n) n.focus(); } }
  schedule();
}
ins.addEventListener('input', handle); ins.addEventListener('change', handle);
ins.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'addW') { let n = 1; while (S.W.some(w => w.id === 'A' + n)) n++; const id = 'A' + n; S.W.push({ id, role: 'aux', spec: 'ratio', val: 0.1, d: 0.3, st: 1, par: false, pol: -1, I: '', Idc: '' }); S.build = S.build + ', ' + id; renderInputs(); compute(); }
  else if (t.dataset.del != null) { const i = +t.dataset.del, id = S.W[i].id; if (S.W.length < 2) return; S.W.splice(i, 1); S.build = S.build.split(/[\s,;/]+/).filter(x => x && x !== id).join(', '); renderInputs(); compute(); }
  else if (t.id === 'copyJ') { navigator.clipboard.writeText(JSON.stringify(S, null, 1)).then(() => $('#copyMsg').textContent = 'Copied.', () => { $('#pasteJ').value = JSON.stringify(S, null, 1); $('#copyMsg').textContent = 'Clipboard blocked: the JSON is in the box below.'; }); }
  else if (t.id === 'resetD') { healed = []; const cl = classicFor(S.app, S.topo, S.core); stores[key] = cl ? cl.make() : template(S.app, S.topo, S.core); S = stores[key]; renderInputs(); compute(); }
  else if (t.id === 'loadJ') {
    try { let o = JSON.parse($('#pasteJ').value); if (o && o.kind === 'txdesign-design' && o.inputs) o = o.inputs; if (!o || !o.W || !o.el || !['OPT', 'PT'].includes(o.app)) throw 0; const k = keyOf(o.app, o.topo || 'SE', o.core || 'EI'); healed = []; healStore(o, k); stores[k] = o; key = k; S = o; renderInputs(); compute(); }
    catch (err) { $('#copyMsg').textContent = 'That text is not a design JSON.'; }
  }
});
function schedule() { clearTimeout(timer); timer = setTimeout(compute, 120); }

// ---------- plotting ----------
const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
const css = n => { probe.style.color = n.startsWith('--') ? `var(${n})` : n; return getComputedStyle(probe).color || '#888'; };
const WCOL = ['--acc', '--c2', '--c3', '--c4', '--c5', '--c6'];
const tickFmt = v => { const a = Math.abs(v); if (a >= 1e6) return +(v / 1e6).toPrecision(3) + 'M'; if (a >= 1e3) return +(v / 1e3).toPrecision(3) + 'k'; if (a > 0 && a < 1e-2) return v.toExponential(0); return String(+v.toPrecision(3)); };
function ticks(lo, hi, log) {
  if (log) { const t = []; for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) { const v = 10 ** e; if (v >= lo * 0.999 && v <= hi * 1.001) t.push(v); } return t; }
  const span = hi - lo, mag = 10 ** Math.floor(Math.log10(span / 5)), st = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => span / s <= 6) || span / 5;
  const t = []; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9 * st; v += st) t.push(+v.toPrecision(12)); return t;
}
const charts = new Map();
function plot(cv, o) {
  const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  const dpr = window.devicePixelRatio || 1; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const narrow = W < 420, ink = css('--ink'), mute = css('--mute'), rule = css('--rule');
  const pad = { l: narrow ? 46 : 58, r: o.y2 ? (narrow ? 46 : 58) : 12, t: 10, b: 40 };
  const x0 = pad.l, x1 = W - pad.r, y0 = H - pad.b, y1 = pad.t;
  const rng = (axis, sel) => {
    let lo = axis.min, hi = axis.max;
    if (lo == null || hi == null) {
      let a = Infinity, b = -Infinity;
      o.series.filter(sel).forEach(s => (axis === o.x ? s.x : s.y).forEach(v => { if (isFinite(v) && (!axis.log || v > 0)) { a = Math.min(a, v); b = Math.max(b, v); } }));
      if (!isFinite(a)) { a = axis.log ? 1 : 0; b = axis.log ? 10 : 1; }
      if (a === b) { b = a + (Math.abs(a) || 1) * 0.5; a = a - (Math.abs(a) || 1) * 0.5; if (axis.log && a <= 0) a = b / 10; }
      if (!axis.log) { const p = (b - a) * 0.06; if (lo == null) a -= p; if (hi == null) b += p; }
      if (lo == null) lo = a; if (hi == null) hi = b;
    }
    return [lo, hi];
  };
  const map = (axis, lo, hi, p0, p1) => axis.log ? v => p0 + (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) * (p1 - p0) : v => p0 + (v - lo) / (hi - lo) * (p1 - p0);
  const [xl, xh] = rng(o.x, () => true), [yl, yh] = rng(o.y, s => s.axis !== 'y2');
  const X = map(o.x, xl, xh, x0, x1), Y = map(o.y, yl, yh, y0, y1);
  let Y2 = null, y2l, y2h; if (o.y2) { [y2l, y2h] = rng(o.y2, s => s.axis === 'y2'); Y2 = map(o.y2, y2l, y2h, y0, y1); }
  g.font = '12px Geist, sans-serif'; g.lineWidth = 1;
  const xt = ticks(xl, xh, o.x.log), yt = ticks(yl, yh, o.y.log);
  g.strokeStyle = rule; g.fillStyle = mute;
  xt.forEach(v => { const p = X(v); g.beginPath(); g.moveTo(p, y0); g.lineTo(p, y1); g.stroke(); g.textAlign = 'center'; g.fillText(tickFmt(v), p, y0 + 15); });
  yt.forEach(v => { const p = Y(v); g.beginPath(); g.moveTo(x0, p); g.lineTo(x1, p); g.stroke(); g.textAlign = 'right'; g.fillText(tickFmt(v), x0 - 6, p + 4); });
  if (o.y2) ticks(y2l, y2h, o.y2.log).forEach(v => { g.textAlign = 'left'; g.fillText(tickFmt(v), x1 + 6, Y2(v) + 4); });
  g.textAlign = 'center'; g.fillText(TR(o.x.label || ''), (x0 + x1) / 2, H - 6);
  g.save(); g.translate(12, (y0 + y1) / 2); g.rotate(-Math.PI / 2); g.fillText(TR(o.y.label || ''), 0, 0); g.restore();
  if (o.y2) { g.save(); g.translate(W - 8, (y0 + y1) / 2); g.rotate(Math.PI / 2); g.fillText(TR(o.y2.label || ''), 0, 0); g.restore(); }
  g.save(); g.beginPath(); g.rect(x0, y1, x1 - x0, y0 - y1); g.clip();
  if (o.under) o.under(g, X, Y, Y2, { x0, x1, y0, y1 });
  (o.hl || []).forEach(h => { const yy = (h.axis === 'y2' ? Y2 : Y)(h.y); g.strokeStyle = css(h.c || '--mute'); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x0, yy); g.lineTo(x1, yy); g.stroke(); g.setLineDash([]); });
  (o.vl || []).filter(h => !(o.x.log && h.x <= 0)).forEach(h => { const xx = X(h.x); g.strokeStyle = css(h.c || '--mute'); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(xx, y0); g.lineTo(xx, y1); g.stroke(); g.setLineDash([]); });
  o.series.forEach(s => {
    const YY = s.axis === 'y2' ? Y2 : Y; g.strokeStyle = css(s.c); g.lineWidth = s.w || 2; g.setLineDash(s.dash ? [6, 4] : []);
    g.beginPath(); let pen = false;
    s.x.forEach((xv, i) => { const yv = s.y[i]; if (!isFinite(xv) || !isFinite(yv) || (o.x.log && xv <= 0) || ((s.axis === 'y2' ? o.y2 : o.y).log && yv <= 0)) { pen = false; return; } const px = X(xv), py = YY(yv); if (pen) g.lineTo(px, py); else g.moveTo(px, py); pen = true; });
    g.stroke(); g.setLineDash([]);
  });
  (o.pts || []).forEach(p => { const YY = p.axis === 'y2' ? Y2 : Y; if (!isFinite(p.x) || !isFinite(p.y) || (o.x.log && p.x <= 0)) return; const px = X(p.x), py = YY(p.y); g.fillStyle = css(p.c || '--acc'); g.beginPath(); g.arc(px, py, 4.5, 0, 7); g.fill(); });
  g.restore();
  const boxes = []; // point labels already drawn, so overlay tags can keep clear of them
  (o.pts || []).forEach(p => {
    if (!p.label) return; const YY = p.axis === 'y2' ? Y2 : Y; if (!isFinite(p.x) || !isFinite(p.y) || (o.x.log && p.x <= 0)) return;
    let px = X(p.x), py = YY(p.y); g.font = '500 12px Geist, sans-serif'; const tw = g.measureText(p.label).width;
    let lx = px + 8, ly = py - 8; if (lx + tw > x1) lx = px - 8 - tw; if (ly < y1 + 12) ly = py + 18;
    g.fillStyle = css('--panel'); g.fillRect(lx - 3, ly - 12, tw + 6, 16); g.fillStyle = ink; g.textAlign = 'left'; g.fillText(p.label, lx, ly); boxes.push([lx - 3, ly - 12, lx + tw + 3, ly + 4]);
  });
  if (o.over) o.over(g, X, Y, Y2, { x0, x1, y0, y1, boxes });
  if (o.cursor && cv._cx != null && cv._cx >= x0 && cv._cx <= x1) {
    const px = cv._cx, u = (px - x0) / (x1 - x0), xv = o.x.log ? Math.pow(10, Math.log10(xl) + u * (Math.log10(xh) - Math.log10(xl))) : xl + u * (xh - xl);
    g.strokeStyle = ink; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(px, y1); g.lineTo(px, y0); g.stroke(); g.setLineDash([]);
    const lines = [(o.x.cname || 'x') + ' = ' + (o.x.cfmt ? o.x.cfmt(xv) : tickFmt(xv))];
    o.series.forEach(s => {
      if (!s.name) return; const xs = s.x, ys = s.y; const i = xs.findIndex(v => v >= xv); if (i <= 0) return;
      const t = (xv - xs[i - 1]) / (xs[i] - xs[i - 1]), yv = ys[i - 1] + t * (ys[i] - ys[i - 1]); if (!isFinite(yv)) return;
      const YY = s.axis === 'y2' ? Y2 : Y; g.fillStyle = css(s.c); g.beginPath(); g.arc(px, YY(yv), 4, 0, 7); g.fill();
      lines.push(s.name + ': ' + (s.fmt ? s.fmt(yv) : (+yv.toPrecision(4)) + (s.unit || '')));
    });
    g.font = '12px Geist, sans-serif'; const wmax = Math.max(...lines.map(l => g.measureText(l).width)) + 14, hh = lines.length * 16 + 8;
    let bx = px + 10; const by = y1 + 6; if (bx + wmax > x1) bx = px - 10 - wmax;
    g.fillStyle = css('--panel'); g.strokeStyle = rule; g.fillRect(bx, by, wmax, hh); g.strokeRect(bx, by, wmax, hh);
    g.textAlign = 'left'; lines.forEach((l, k) => { g.fillStyle = k ? mute : ink; g.fillText(l, bx + 7, by + 18 + 16 * k); });
  }
  return { X, Y, x0, x1, y0, y1, xl, xh, yl, yh };
}
const legend = items => `<div class="legend">${items.map(([c, t, d]) => `<span><i style="background:var(${c});${d ? 'opacity:.6' : ''}"></i>${t}</span>`).join('')}</div>`;
const ro = new ResizeObserver(ents => ents.forEach(en => { const f = charts.get(en.target); if (f) f(); }));
function chart(id, fn) {
  const cv = document.getElementById(id); if (!cv) return; const draw = () => { try { fn(cv); } catch (e) { console.error(e); } }; charts.set(cv, draw); ro.observe(cv);
  if (!cv._cb) { cv._cb = 1; cv.style.touchAction = 'pan-y'; const mv = e => { cv._cx = e.offsetX; const f = charts.get(cv); if (f) f(); }; cv.addEventListener('pointermove', mv); cv.addEventListener('pointerdown', mv); cv.addEventListener('pointerleave', () => { cv._cx = null; const f = charts.get(cv); if (f) f(); }); }
  draw();
}

// ---------- output ----------
const tbl = (head, rows) => `<div class="scroll"><table class="res">${head ? `<tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>` : ''}${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? 'num' : ''}">${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
{ let q = false; const mark = () => { q = false; document.querySelectorAll('.scroll').forEach(e => { if (e.scrollWidth > e.clientWidth + 1) e.tabIndex = 0; else e.removeAttribute('tabindex'); }); };
  const ask = () => { if (!q) { q = true; setTimeout(mark, 250); } };
  new MutationObserver(ask).observe(document.documentElement, { childList: true, subtree: true }); window.addEventListener('resize', ask); }
const UIK = 'txdesign-ui'; let uiPref = {}; try { uiPref = JSON.parse(localStorage.getItem(UIK) || '{}'); } catch (e) {} uiPref.closed = uiPref.closed || {};
const saveUI = () => { try { localStorage.setItem(UIK, JSON.stringify(uiPref)); } catch (e) {} };
// user settings: display, slider ranges, plot scales
const SET0 = { lang: 'en', theme: 'auto', text: 100, density: 'normal', plotH: 280, cards: 'remember', notes: true, readout: true, bootLast: false, subs: true, ranges: {}, plots: {} };
const SET = () => { uiPref.set = { ...SET0, ...(uiPref.set || {}) }; uiPref.set.ranges = uiPref.set.ranges || {}; uiPref.set.plots = uiPref.set.plots || {}; return uiPref.set; };
const num0 = v => v !== '' && v != null && isFinite(+v);
// a slider [key, label, min, max, step, ...] with the user's overrides
const slR = pre => q => { const o = SET().ranges[pre + q[0]]; if (!o) return q; const r = q.slice(); if (num0(o[0])) r[2] = +o[0]; if (num0(o[1])) r[3] = +o[1]; if (num0(o[2]) && +o[2] > 0) r[4] = +o[2]; if (r[3] <= r[2]) r[3] = q[3]; return r; };
const PL = (k, d) => { const v = SET().plots[k]; return num0(v) ? +v : d; };
const PLs = (k, d) => { const v = SET().plots[k]; return v === undefined || v === '' ? d : v; };
const isClosed = id => { const m = SET().cards; return m === 'open' ? false : m === 'closed' ? true : !!uiPref.closed[id]; };
const slug = t => t.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40);
const pF = v => fx(v * 1e12, Math.abs(v) < 1e-11 ? 2 : 0) + ' pF';
const card = (title, body) => { const id = slug(title), c = isClosed(id); return `<section class="card ${c ? 'closed' : ''}" data-cid="${id}"><h2><button class="ctog" data-card="${id}" aria-expanded="${!c}"><span class="chev" aria-hidden="true">${c ? '▸' : '▾'}</span>${title}</button></h2><div class="cbody">${body}</div></section>`; };
function toggleCard(sec, id) { const c = !sec.classList.contains('closed'); sec.classList.toggle('closed', c); uiPref.closed[id] = c; if (SET().cards !== 'remember') uiPref.set.cards = 'remember'; saveUI(); const b = sec.querySelector('.ctog'); if (b) { b.setAttribute('aria-expanded', String(!c)); const ch = b.querySelector('.chev'); if (ch) ch.textContent = c ? '▸' : '▾'; } }
document.addEventListener('click', e => { const b = e.target.closest('.ctog'); if (!b) return; const sec = b.closest('[data-cid]'); if (sec) toggleCard(sec, b.dataset.card); });
const bandHead = (id, title) => { const c = isClosed(id); return `<h2><button class="ctog" data-card="${id}" aria-expanded="${!c}"><span class="chev" aria-hidden="true">${c ? '▸' : '▾'}</span>${title}</button></h2>`; };

// ---------- signal: frequency + drive, shared by the B–H and magnetizing cards ----------
let sigNow = null, sigR = null;
function sigMode() { return S.app === 'PT' ? 'line' : (tubeOn() && tubeRes && !isCd() ? 'grid' : 'prim'); }   // cathode-driven: the grid-driven run does not drive the transformer
function sigRange(r) {
  const m = sigMode();
  if (m === 'grid') return { lo: 0, hi: vpkMax(), st: 0.1, label: 'Grid drive V_gk peak', u: 'V pk' };
  if (m === 'prim') return { lo: 0, hi: Math.round(2 * r.Vp), st: 0.5, label: 'Primary voltage', u: 'V rms' };
  return { lo: 0, hi: Math.round(1.3 * S.el.Vline), st: 1, label: 'Line voltage', u: 'V rms' };
}
function sigState(r) {
  const mode = sigMode();
  if (!S.sig || S.sig.mode !== mode) S.sig = { mode, f: S.el.f, fpw: S.el.f, a: mode === 'grid' ? +(tubeRes.Vd || Math.abs(tubeRes.bias)).toFixed(1) : mode === 'prim' ? +r.Vp.toFixed(1) : S.el.Vline };
  if (S.sig.fpw !== S.el.f) { S.sig.f = S.el.f; S.sig.fpw = S.el.f; }   // a new design frequency moves the analysis sliders to it
  const rg = sigRange(r); S.sig.a = mode === 'grid' ? S.tube.vpk : Math.min(rg.hi, Math.max(rg.lo, S.sig.a));
  return S.sig;
}
const interpLog = (xs, ys, x) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (xs[i] >= x) { const t = (Math.log(x) - Math.log(xs[i - 1])) / (Math.log(xs[i]) - Math.log(xs[i - 1])); return ys[i - 1] + t * (ys[i] - ys[i - 1]); } return ys.at(-1); };
function sigBase(r, a, N) {
  // primary voltage waveform at mid-band (full primary), mean removed
  const mode = sigMode(); let v;
  if (mode === 'grid') { const T = tubeParams(), sim = TUBE.simulate(T, tubeRes.bias, a, N); v = sim.v.map(x => (T.topo === 'PP' ? 2 : 1) * x); }
  else v = Array.from({ length: N }, (_, i) => a * Math.SQRT2 * Math.sin(2 * Math.PI * i / N));
  const m = v.reduce((p, q) => p + q, 0) / N; return v.map(x => x - m);
}
function sigAt(r, base, f, fast) {
  const N = base.length, m = S.mat, geo = r.geo, Np = r.Np, w = 2 * Math.PI * f, mode = sigMode();
  const k = mode === 'grid' && r.resp && r.resp.va ? interpLog(r.resp.fr, r.resp.va, f) : 1;   // LF droop at the primary
  const v = base.map(x => x * k);
  let c = 0; const cum = v.map((x, i) => { c += 0.5 * (x + v[(i + N - 1) % N]) * (2 * Math.PI / N) / w; return c; });
  const cm = cum.reduce((p, q) => p + q, 0) / N, B = cum.map(x => r.Bdc + (x - cm) / (Np * geo.Ac));
  const Hc = fast ? B.map(b => TX.HofB(b, m)) : TX.coreH(B, m);
  const core = Hc.map(h => h * geo.lc / Np), gap = B.map(b => b * r.lg / (TX.MU0 * r.Ff) / Np);
  const ctr = a => { const q = a.reduce((p, z) => p + z, 0) / a.length; return a.map(z => z - q); };
  const im = ctr(core.map((x, i) => x + gap[i]));
  const loadRef = r.W.filter(x => x.role !== 'pri').reduce((p, x) => p - x.pol * x.N * x.Iac, 0) / r.Np;
  const iL = r.isOPT ? v.map(x => x / S.el.Raa) : v.map(x => x * Math.max(0, loadRef) / S.el.Vline);
  const rms = a => Math.sqrt(a.reduce((p, z) => p + z * z, 0) / a.length);
  return { th: base.map((_, i) => 360 * i / N), v, B, Hc, core: ctr(core), gap: ctr(gap), im, iL, k, Bmin: Math.min(...B), Bmax: Math.max(...B), imR: rms(im), iLR: rms(iL), vR: rms(v), imPk: Math.max(...im.map(Math.abs)) };
}
let thdMemo = { r: null, key: '', v: null }, fxMemo = { r: null, key: '', v: null };
function thdCurve(r, V1pk) {
  if (!r.resp || !(V1pk > 0)) return null;
  const key = V1pk.toPrecision(4) + '|' + S.mat.hyst + '|' + r.resp.Req + '|' + PL('thdFmin', 10) + '|' + PL('thdFmax', 250); if (thdMemo.r === r && thdMemo.key === key) return thdMemo.v;
  const v = thdCurve0(r, V1pk); thdMemo = { r, key, v }; return v;
}
function thdCurve0(r, V1pk) { const m = S.mat, geo = r.geo, Np = r.Np, N = 64, f = [], y = [];
  for (let i = 0; i <= 30; i++) {
    const l0 = Math.log10(PL('thdFmin', 10)), l1 = Math.log10(PL('thdFmax', 250)), fr = Math.pow(10, l0 + (l1 - l0) * i / 30), Ba = V1pk / (2 * Math.PI * fr * Np * geo.Ac), ys = [];
    const Bs = Array.from({ length: N }, (_, k) => r.Bdc + Ba * Math.sin(2 * Math.PI * k / N)), Hs = TX.coreH(Bs, m);
    for (let k = 0; k < N; k++) ys.push((Hs[k] * geo.lc + Bs[k] * r.lg / (TX.MU0 * r.Ff)) / Np);
    let s2 = 0; for (let h = 2; h <= 11; h++) { let re = 0, im = 0; for (let k = 0; k < N; k++) { re += ys[k] * Math.cos(2 * Math.PI * h * k / N); im += ys[k] * Math.sin(2 * Math.PI * h * k / N); } const a = 2 * Math.hypot(re, im) / N; s2 += a * a; }
    f.push(fr); y.push(100 * r.resp.Req * Math.sqrt(s2) / V1pk);
  }
  return { f, y };
}
function sigCompute(r) {
  const st = sigState(r), base = sigBase(r, st.a, 96), cur = sigAt(r, base, st.f);
  let re = 0, im = 0; base.forEach((v, i) => { re += v * Math.cos(2 * Math.PI * i / base.length); im += v * Math.sin(2 * Math.PI * i / base.length); });
  const V1pk = 2 * Math.hypot(re, im) / base.length, thd = r.isOPT ? thdCurve(r, V1pk) : null;
  // frequency where the magnetizing current reaches the load current, at this drive
  const fkey = st.a + '|' + (sigMode() === 'grid' ? S.tube.vpk : '');
  let fx_ = null;
  if (fxMemo.r === r && fxMemo.key === fkey && fxMemo.tr === tubeRes) fx_ = fxMemo.v;
  else { const b48 = sigBase(r, st.a, 48);
    for (let i = 0; i <= 60; i++) { const f = Math.pow(10, 3 - 3 * i / 60), q = sigAt(r, b48, f, true); if (q.imR >= q.iLR && q.iLR > 0) { fx_ = f; break; } }
    fxMemo = { r, key: fkey, v: fx_, tr: tubeRes }; }
  return { ...cur, f: st.f, a: st.a, fx: fx_, thd, V1: V1pk / Math.SQRT2, thdF: thd ? interpLog(thd.f, thd.y, st.f) : null };
}
function sigControls(r) {
  const st = sigState(r), rg = sigRange(r), rs = 'style="width:100%;accent-color:var(--acc);min-height:32px;border:0;padding:0;background:none"';
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:2px 16px;margin-bottom:6px">
    <label class="note">Frequency <b class="num" data-sigout="f">${SI(st.f, 'Hz')}</b><input type="range" data-sig="f" min="${Math.log10(PL('sigFmin', 1))}" max="${Math.log10(PL('sigFmax', 1000))}" step="0.005" value="${Math.log10(st.f)}" ${rs} aria-label="Signal frequency"></label>
    <label class="note">${rg.label} <b class="num" data-sigout="a">${fx(st.a, 1)} ${rg.u}</b><input type="range" data-sig="a" min="${rg.lo}" max="${rg.hi}" step="${rg.st}" value="${st.a}" ${rs} aria-label="${rg.label}" ${sigMode() === 'grid' ? 'list="sOnset"' : ''}>${sigMode() === 'grid' ? `<span class="note" data-onset></span>` : ''}</label></div>${sigMode() === 'grid' ? onsetUI('s') : ''}`;
}
function sigTables(r, q) {
  const el = S.el, over = q.Bmax > el.Bmax || q.Bmin < -el.Bmax;
  const bh = tbl(null, [['B swing at ' + SI(q.f, 'Hz'), `${fx(q.Bmin, 3)} to ${fx(q.Bmax, 3)} T${over ? ' (over the limit)' : ''}`], ['B ac (half of peak to peak)', fx((q.Bmax - q.Bmin) / 2, 3) + ' T'],
    ['Primary voltage, rms' + (r.isOPT ? ' (full primary)' : ''), SI(q.vR, 'V') + (q.k < 0.99 ? ` (droops to ${fx(100 * q.k, 0)} % at this f)` : '')]]);
  const im = tbl(null, [['Load current, primary-referred (rms)', SI(q.iLR, 'A')], ['Magnetizing current (rms / peak)', `${SI(q.imR, 'A')} / ${SI(q.imPk, 'A')}`], ['Magnetizing ÷ load', fx(100 * q.imR / Math.max(q.iLR, 1e-12), 1) + ' %'],
    ['They are equal at (this drive)', q.fx ? '≈ ' + SI(q.fx, 'Hz') : 'below 1 Hz'], ['Core-loss current (design point)', SI(r.Pcore / r.Vp, 'A')]]);
  const thd = q.thd ? tbl(null, [['THD at ' + SI(q.f, 'Hz') + ', this drive', q.f < 10 || q.f > 251 ? 'outside 10–250 Hz' : fx(q.thdF, 3) + ' %'], ['Fundamental at the primary, this drive', SI(q.V1, 'V') + ' rms']]) : '';
  return { bh, im, thd };
}
// coalesce slider input to one redraw per animation frame, so a slow machine never queues a backlog
const framePend = new Map();
function onFrame(key, fn) { const had = framePend.has(key); framePend.set(key, fn); if (!had) requestAnimationFrame(() => { const f = framePend.get(key); framePend.delete(key); f && f(); }); }
function sigUpdate() { onFrame('sig', sigUpdateNow); }
function sigUpdateNow() {
  if (!sigR) return; sigNow = sigCompute(sigR); const t = sigTables(sigR, sigNow), rg = sigRange(sigR);
  document.querySelectorAll('[data-sigout="f"]').forEach(n => n.textContent = SI(sigNow.f, 'Hz'));
  document.querySelectorAll('[data-sigout="a"]').forEach(n => n.textContent = fx(sigNow.a, 1) + ' ' + rg.u);
  const a = $('#sigBH'), b = $('#sigIm'), c = $('#sigThd'); if (a) a.innerHTML = t.bh; if (b) b.innerHTML = t.im; if (c) c.innerHTML = t.thd;
  ['cBH', 'cIm', 'cThd', 'cEffA', 'cEffF'].forEach(id => { const cv = document.getElementById(id), f = cv && charts.get(cv); if (f) f(); });
  const ef = $('#sigEff'); if (ef && sigR.resp) ef.innerHTML = effTable(effCurves(sigR));
}
$('#out').addEventListener('input', e => {
  const k = e.target.dataset.sig; if (!k || !sigR) return;
  if (k === 'a' && sigMode() === 'grid') { setDrive(+e.target.value, e.target); if (S.tube.vpk !== +e.target.value) e.target.value = S.tube.vpk; return; }
  if (k === 'f') S.sig.f = +Math.pow(10, +e.target.value).toPrecision(3); else S.sig.a = +e.target.value;
  document.querySelectorAll(`[data-sig="${k}"]`).forEach(n => { if (n !== e.target) n.value = e.target.value; });
  sigUpdate(); save();
});

function racView() { if (!S.racv) S.racv = { xlog: true, ylog: false }; return S.racv; }
$('#out').addEventListener('click', e => { const b = e.target.closest('button[data-rview]'); if (!b) return; S.respView = b.dataset.rview; save(); compute(); });
$('#out').addEventListener('click', e => { const b = e.target.closest('button[data-rac]'); if (!b) return; const v = racView(), k = b.dataset.rac;
  if (k === 'xlog' || k === 'xlin') v.xlog = k === 'xlog'; else v.ylog = k === 'ylog';
  b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  const cv = document.getElementById('cRac'), f = cv && charts.get(cv); if (f) f(); save(); });
function bhView() { if (!S.bh) S.bh = { mode: 'lin', H: 0 }; return S.bh; }
function bhAuto(r) {
  const m = S.mat, hk = TX.HofB(Math.min(Math.max(r.Bpk, 0.6 * m.Js), 0.97 * m.Js), m);
  const v = Math.min(1e5, Math.max(5, 2.5 * hk)), e = Math.pow(10, Math.floor(Math.log10(v))), st = [1, 2, 2.5, 5, 10].find(k => k * e >= v);
  return st * e;
}
function bhRedraw() { const cv = document.getElementById('cBH'), f = cv && charts.get(cv); if (f) f(); }
$('#out').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.bh) { bhView().mode = b.dataset.bh; save(); compute(); }
  else if (b.id === 'bhAuto') { bhView().H = 0; save(); compute(); }
});
$('#out').addEventListener('input', e => {
  if (e.target.id !== 'bhRange') return;
  const v = Math.pow(10, +e.target.value), e10 = Math.pow(10, Math.floor(Math.log10(v))), H = Math.round(v / e10 * 20) / 20 * e10;
  bhView().H = H; $('#bhVal').textContent = '±' + SI(H, 'A/m'); bhRedraw(); save();
});
function compute() {
  ensureEl(); syncToggles();
  if (tubeOn()) { runTube(); linkTube(); }
  if (!(S.tube && S.tube.on && S.tube.link && tubeRes)) { S.el.cuK = 1; S.el.kSrc = null; }   // a typed source resistance is a plain source
  save();
  let r;
  try { r = TX.design(JSON.parse(JSON.stringify(S))); }
  catch (e) { fatal(e.message); updateTubeView(); return; }
  if (r.fatal) { fatal(r.fatal.join(' ')); updateTubeView(); return; }
  if (tubeRes && r.resp) {
    tubeRes.fL = r.resp.fL; tubeRes.fLP = null;
    if (S.tube.link) { try { const alt = JSON.parse(JSON.stringify(S)); alt.el.Rsrc = tubeRes.ssP.Rsrc; alt.el.cuK = tubeRes.ssP.phi != null ? tubeRes.ssP.phi : 1; const a = TX.design(alt); tubeRes.fLP = a.resp ? a.resp.fL : null; } catch (e) {} }
  }
  render(r); updateTubeView();
  const st = $('#sigThd'); if (st && sigNow && sigR) st.innerHTML = sigTables(sigR, sigNow).thd;
}
function hierHTML(r) {
  const el = S.el, h = r.hier || {}, opt = r.isOPT, q = r.resp, g = r.geo, mm = 1e3;
  const size = g.type === 'EI' ? `${S.ei.custom ? 'custom EI' : 'EI-' + Math.round(3 * S.ei.a)}, a ${fx(g.a * mm, 1)} × S ${fx(g.S * mm, 1)} mm` : `toroid ${fx(g.OD * mm, 0)}/${fx(g.ID * mm, 0)} × ${fx(g.HT * mm, 0)} mm`;
  const fill = g.type === 'EI' ? `${fx(100 * r.b.build / g.w, 0)} % of the window width (limit ${el.fill} %)` : `hole left ${fx((g.ID - 2 * r.b.build) * mm, 1)} mm`;
  const rows = [
    ...(!opt ? [['Power stage', (() => { const st = S.el.stageLink !== false ? linkPT() : null; if (S.el.stageLink === false) return 'not linked: windings as typed'; if (!st || st.off) return 'the output-transformer design has no tube stage: windings as typed'; return `${st.n} × ${esc(st.name)} (${TR(proj.topo === 'PP' ? 'push-pull' : 'single-ended')}), ` + TR(`B+ ${fx(st.Vb, 0)} V, ${fx(st.Idc * 1e3, 0)} mA at full drive (${fx(st.Iidle * 1e3, 0)} mA idle) + ${S.el.IdcX} mA other = ${fx(st.IdcT * 1e3, 0)} mA DC.`) + ` ${esc(TR(st.R.name))}: ` + TR(`HV ${st.R.ct ? `${fx(2 * st.Vac, 0)} V CT (${fx(st.Vac, 0)}-0-${fx(st.Vac, 0)})` : fx(st.Vac, 0) + ' V'} at ${fx(st.R.kI * st.IdcT * 1e3, 0)} mA rms (capacitor input, ${st.R.kI} × I_dc).`) + ' ' + TR(`Heaters ${st.Vh === 6.3 ? `6.3 V ${fx(st.Ih + S.el.IhX, 2)} A` : `${st.Vh} V ${fx(st.Ih, 2)} A (one winding per tube is better for DHTs) + 6.3 V ${fx(S.el.IhX, 2)} A`}${st.R.Vf ? `, rectifier ${st.R.Vf} V ${st.R.If} A` : ''}.`); })()]] : []),
    ['1 · Specification', opt ? `${fx(el.P, 1)} W into ${SI(el.Raa, 'Ω')}, source ${SI(el.Rsrc, 'Ω')}${S.dc ? `, ${SI(el.Idc, 'A')} DC per tube` : ''}; full power down to ${el.f} Hz at B_ac ≤ ${el.Bac} T${el.nMode === 'fL' ? `; f_L target ${el.fLt} Hz` : ''}` : `${el.Vline} V, ${el.f} Hz, B ≤ ${el.Bac} T`],
    ...(opt ? [['Rating', r.guitar ? `guitar: sine clipped ${r.od.a === Infinity ? 'to a square wave' : fx(r.od.dB, 0) + ' dB past its peak'}, ${fx(100 * r.duty, 0)} % of the time at full overdrive. Flux turns ×${fx(r.kf, 3)}, currents ×${fx(r.kI, 3)}, output ${fx(r.Pout, 1)} W` : 'continuous sine']] : []),
    ['2 · Material', `${esc(TR(S.matKey === 'custom' ? 'custom material' : MATERIALS[S.matKey] ? MATERIALS[S.matKey].name : S.matKey))}: ` + TR(`J_s ${fx(S.mat.Js, 2)} T, μ_r ${fx(S.mat.mui, 0)} initial to ${fx(S.mat.mum, 0)} max. usable flux B_lim ${fx(S.mat.Blim, 2)} T (${fx(100 * S.mat.Blim / S.mat.Js, 0)} % of J_s). B_ac ${el.BacPct} % = ${fx(el.Bac, 2)} T, peak ${el.BpkPct} % = ${fx(el.Bmax, 2)} T; core loss ${fx(r.cl.t, 2)} W/kg at the design point, density ${fx(S.mat.dens, 0)} kg/m³`)],
    ['3 · Turns: flux rule', `${h.NB} turns keep the peak flux swing at ${el.Bac} T at ${el.f} Hz${r.guitar ? ' (clipped drive)' : ''}`],
    ...(h.NL ? [['3 · Turns: f_L rule', `${h.NL} turns give L_p ${SI(h.Lreq, 'H')} for ${el.fLt} Hz into ${SI(h.Rpar, 'Ω')}`]] : []),
    ['Turns used', `${r.Np}${h.mode === 'manual' ? ' (manual)' : h.bind === 'fL' ? ' — set by the f_L target' : ' — set by the flux limit'}`],
    ['4 · Core', `${size}; build ${fill}`],
    ['5 · Gap', S.gapMode === 'none' ? (r.lg > 0 ? `${fx(r.lg * mm, 3)} mm (joints only)` : 'none') : `${fx(r.lg * mm, 3)} mm (${S.gapMode})`],
    ['6 · Wire', el.wireAuto ? `${el.J} A/mm²: ` + r.W.map(w => `${esc(w.id)} ${w.d} mm`).join(', ') : 'sizes typed in the windings table'],
    ['Result', opt && q ? `f_L ${q.fL ? SI(q.fL, 'Hz') : '< 1 Hz'}, f_H ${q.fH ? SI(q.fH, 'Hz') : '> 2 MHz'}, L_p ${SI(r.Lm, 'H')}, B_peak ${fx(r.Bpk, 2)} of ${el.Bmax} T, ΔT ${fx(r.dT, 0)} °C, ${fx(r.eff, 1)} %` : `B_peak ${fx(r.Bpk, 2)} of ${el.Bmax} T, ΔT ${fx(r.dT, 0)} °C, ${fx(r.eff, 1)} %`]];
  let note = '';
  if (opt && h.NL && h.bind === 'flux') note = `The flux limit sets the turns, so L_p and f_L come out as a by-product. The f_L rule alone would need ${h.NL} turns. It takes over only if you raise the lowest full-power frequency from ${el.f} Hz to ${fx(el.f * h.NB / h.NL, 0)} Hz, or allow B_ac of ${fx(el.Bac * h.NB / h.NL, 2)} T instead of ${el.Bac} T${el.Bac * h.NB / h.NL > 1.7 ? ' (more than the steel can take)' : ''}. That is the real trade: fewer turns give less copper loss and leakage, at the cost of full power at the lowest frequencies.`;
  else if (opt && h.bind === 'fL') note = `The f_L target sets the turns; the flux limit alone would allow ${h.NB}.`;
  return tbl(null, rows).replace('class="res"', 'class="res wrap"') + (note ? `<p class="note">${note}</p>` : '') +
    `<div class="row" style="padding:8px 0 0"><button class="btn" id="goOpt" type="button">Search for a better core or build</button><span class="note">in the Optimization section</span></div>`;
}
// ---------- core trade-off explorer: weight against the lowest full-power frequency ----------
let tradeRes = null, tradeBusy = false, tradeShowAll = false;
const tradeKey = () => { const { f, Bac, Bmax, ...el } = S.el; return JSON.stringify({ a: S.app, t: S.topo, c: S.core, dc: S.dc, el, mat: MATERIALS[S.matKey] ? 'preset' : S.mat, W: S.W, b: S.build, g: S.gapMode, gp: S.gap, k: S.ei.kst, cu: S.ei.custom }); };
function coreFit(s0) {
  // most turns the window takes (fill limit), then back off for ΔT; the lowest full-power frequency follows from B_ac ∝ 1/(N f)
  const e0 = s0.el, fillL = (+e0.fill || 85) / 100, dTL = +e0.dTmax || 40, cl = o => JSON.parse(JSON.stringify(o));
  const ev = (N, f, quick) => { const s = cl(s0); s.el.nMode = 'manual'; s.el.Np = N; s.el.f = f; if (quick) s._quick = true; try { const r = TX.design(s); return r && !r.fatal ? r : null; } catch (e) { return null; } };
  const fits = r => r && (r.geo.type === 'EI' ? r.b.build <= fillL * r.geo.w : r.geo.ID - 2 * r.b.build >= 0.3 * r.geo.ID);
  let r0; try { r0 = TX.design(cl(s0)); } catch (e) { return null; } if (!r0 || r0.fatal) return null;
  let lo = 0, hi = 0, N = r0.Np;
  if (fits(ev(N, e0.f, 1))) { lo = N; for (let k = 0; k < 12; k++) { N *= 2; if (fits(ev(N, e0.f, 1))) lo = N; else { hi = N; break; } } if (!hi) return null; }
  else { hi = N; for (let k = 0; k < 14; k++) { N = Math.floor(N / 2); if (N < 4) return null; if (fits(ev(N, e0.f, 1))) { lo = N; break; } hi = N; } if (!lo) return null; }
  while (hi - lo > Math.max(1, lo * 0.004)) { const mid = Math.round((lo + hi) / 2); if (fits(ev(mid, e0.f, 1))) lo = mid; else hi = mid; }
  N = lo;
  for (let k = 0; k < 12 && N >= 4; k++) {
    // the auto gap and B_dc depend on B_ac, so iterate the frequency on full evaluations
    let f = +e0.f, r = null, ok = false;
    for (let j = 0; j < 5; j++) {
      r = ev(N, f, 0); if (!r) return null;
      // with an auto gap the gap re-opens to keep B_dc + B_ac ≤ B_max, so only the B_ac limit binds; otherwise B_dc is fixed by the gap
      const Blim = s0.gapMode === 'auto' ? +e0.Bac : Math.min(+e0.Bac, +e0.Bmax - r.Bdc); if (!(Blim > 0.02)) return null;
      const fn = f * r.Bac / Blim; if (Math.abs(fn / f - 1) < 0.02 && r.Bpk <= +e0.Bmax * 1.02) { ok = true; break; } f = fn;
    }
    if (!ok) { r = ev(N, f, 0); if (!r || r.Bpk > +e0.Bmax * 1.03) return null; }
    if (!fits(r)) { N = Math.floor(N * 0.97); continue; }   // the full design can wind more (power transformers: secondaries corrected for regulation)
    const fmin = f;
    if (r.dT <= dTL * 1.001) return { r, fmin };
    N = Math.floor(N * Math.max(0.6, Math.min(0.97, dTL / r.dT)));
  }
  return null;
}
// materials that suit each core type; the current material is always included
const tradeMatsFor = () => { const l = S.core === 'EI' ? ['GO-EI', 'NO35', 'NO50', 'NI50', 'NI80'] : ['GO-T', 'NO35', 'NI50', 'NI80']; if (!l.includes(S.matKey)) l.unshift(S.matKey); return l; };
let tradePick = null;   // materials ticked for the comparison
function tradeMatsUI() {
  const l = tradeMatsFor(); if (!tradePick || !l.some(k => tradePick.has(k))) tradePick = new Set(l);
  return `<div class="row" style="padding:6px 0 0;flex-wrap:wrap;gap:4px 14px"><span class="note">Materials to search:</span>${l.map((k, i) => `<label class="chk"><input type="checkbox" data-tmat="${k}" ${tradePick.has(k) ? 'checked' : ''}><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:var(${WCOL[i % WCOL.length]});margin-right:4px"></i>${esc(MAT_SHORT[k] || k)}</label>`).join('')}</div>`;
}
function tradeRun(done) {
  if (tradeBusy) return; tradeBusy = true;
  const base = JSON.parse(JSON.stringify(S)); base._noResp = true; base._noWave = true;
  const mats = tradeMatsFor().filter(k => !tradePick || tradePick.has(k)), Js0 = +S.mat.Js, el = S.el;
  const sizes = coreSizes();
  const jobs = []; mats.forEach(mk => sizes.forEach(c => jobs.push({ mk, c })));
  tradeMiss = null; const out = [], key = tradeKey(), Rpar = el.Rsrc * el.Raa / (el.Rsrc + el.Raa), small = {}; let i = 0;
  const step = () => {
    const t0 = performance.now();
    while (i < jobs.length && performance.now() - t0 < 40) {
      const { mk, c } = jobs[i++]; if ((small[mk] || 0) >= 4) continue;   // much larger cores add nothing
      const s = JSON.parse(JSON.stringify(base));
      if (mk !== S.matKey && MATERIALS[mk]) { s.mat = { ...MATERIALS[mk] }; s.matKey = mk; }
      { const L = TX.fluxLimits(s); s.el.Bac = L.Bac; s.el.Bmax = L.Bmax; }
      if (c.tor) s.tor = { ...c.tor }; else { s.ei.a = c.a; s.ei.S = c.S; s.ei.custom = false; }
      const sp = specEval(s);
      let b = coreFit(s);
      if (!b && sp && sp.ok) b = { r: sp.r, fmin: +el.f };   // meets the specification even where the fill-and-ΔT sweep found no better winding
      if (sp && !sp.ok) nearMiss(sp, c, mk);
      if (b) { const r = b.r, th = P => { const Ba = Math.sqrt(P * s.el.Raa) * Math.SQRT2 / (2 * Math.PI * el.f * r.Np * r.geo.Ac); if (r.Bdc + Ba > s.el.Bmax) return Infinity; try { return TX.thdLevel(r, s, P, el.f); } catch (e) { return NaN; } };
        const bx = boxOf(r);
        out.push({ ...c, mk, vol: bx.vol, dims: bx.dims, eff: r.eff, Pw: S.app === 'OPT' ? r.Pout : r.VA, spec: sp ? { ...sp, r: undefined } : null, thd01: th(tradePw()[0]), thd1: tradePw()[1] != null ? th(tradePw()[1]) : NaN, Bac: s.el.Bac, Bmax: s.el.Bmax, mass: r.massFe + r.massCu, N: r.Np, Bdc: r.Bdc, fmin: b.fmin, fill: r.geo.type === 'EI' ? 100 * r.b.build / r.geo.w : null, dT: r.dT, Pcu: r.Pcu, Pfe: r.Pcore, fL: Rpar / (2 * Math.PI * r.Lm), Lm: r.Lm, Ll: r.Ll });
        if (b.fmin < el.f / 3) small[mk] = (small[mk] || 0) + 1; }
    }
    const m = $('#tradeMsg'); if (m) m.textContent = `Comparing… ${Math.min(i, jobs.length)} of ${jobs.length}`;
    if (i < jobs.length) return setTimeout(step, 0);
    out.sort((p, q) => p.mass - q.mass);
    let lo = Infinity; out.forEach(o => { o.pareto = o.fmin < lo * 0.995; if (o.pareto) lo = o.fmin; });
    const lm = {}; out.forEach(o => { const v = lm[o.mk] ?? Infinity; o.mpar = o.fmin < v * 0.995; if (o.mpar) lm[o.mk] = o.fmin; });
    const okI = out.map((o, k) => o.spec && o.spec.ok ? k : -1).filter(k => k >= 0), arg = f => okI.length ? okI.reduce((a, k) => f(out[k]) < f(out[a]) ? k : a) : null;
    tradeRes = { key, out, f: el.f, fT: el.f, pw: tradePw(), core: S.core, mats, matKey: S.matKey, bestW: arg(o => o.spec.mass), bestV: arg(o => o.spec.vol) }; tradeBusy = false;
    const box = $('#tradeBox'); if (box) { box.innerHTML = tradeHTML(); tradeDraw(); }
    const mm = $('#tradeMsg'); if (mm) mm.textContent = out.length ? `${out.length} core and material combinations compared. Each line is one material's best bass for its ${tradeAxis === 'v' ? 'size' : 'weight'}.` : 'No core in the range fits.';
    if (done) done();
  };
  setTimeout(step, 0);
}
const tradeStacks = () => { let l = String(PLs('cmpStacks', '1, 1.25, 1.5, 2')).split(/[\s,;]+/).map(Number).filter(v => v > 0.3 && v < 5); if (!l.length) l = [1, 1.25, 1.5, 2]; const r = +S.ei.ratio; if (r > 0.3 && r < 5 && !l.includes(r)) l.push(r); return l.sort((p, q) => p - q); };
let tradeAxis = 'w';
const tAx = o => tradeAxis === 'v' ? o.vol : o.mass;
// best bass for the weight (or volume): overall and per material
function tradePareto() { const o = tradeRes.out.slice().sort((p, q) => tAx(p) - tAx(q)); let lo = Infinity; const all = new Set(), per = new Set(), lm = {};
  o.forEach(q => { if (q.fmin < lo * 0.995) { all.add(q); lo = q.fmin; } const v = lm[q.mk] ?? Infinity; if (q.fmin < v * 0.995) { per.add(q); lm[q.mk] = q.fmin; } }); return { sorted: o, all, per }; }
const tradePw = () => { const l = String(PLs('cmpPowers', '0.1, 1')).split(/[\s,;]+/).map(Number).filter(v => v > 0); return (l.length ? l : [0.1, 1]).slice(0, 2); };
const thdF = v => v === Infinity ? 'saturates' : !isFinite(v) ? '—' : v >= 1 ? fx(v, 1) + ' %' : v >= 0.1 ? fx(v, 2) + ' %' : fx(v, 3) + ' %';
const tradeIsCur = o => o.mk === S.matKey && (S.core === 'EI' ? o.a != null && Math.abs(o.a - S.ei.a) < 0.05 && Math.abs(o.S - S.ei.S) < 0.05 : o.tor && o.tor.OD === S.tor.OD);
function tradeHTML() {
  if (!tradeRes || tradeRes.core !== S.core) return '';
  const stale = tradeRes.key !== tradeKey(), el = S.el, out = tradeRes.out, pa = tradePareto(), all = pa.sorted.filter(o => pa.all.has(o));
  const bW = tradeRes.bestW != null ? out[tradeRes.bestW] : null, bV = tradeRes.bestV != null ? out[tradeRes.bestV] : null;
  const near = tradeShowAll ? all : all.filter(o => o.fmin <= tradeRes.f * 3 && o.fmin >= tradeRes.f / 3);
  const extra = [bW, bV, ...out.filter(tradeIsCur)].filter(o => o && !near.includes(o));
  const P = (near.length ? near : all).concat(extra).sort((p, q) => tAx(p) - tAx(q));
  const tag = o => [o === bW ? `lightest for ${tradeRes.f} Hz (${fx(o.spec.mass, 2)} kg as specified)` : '', o === bV ? `smallest for ${tradeRes.f} Hz (${fx(o.spec.vol, 0)} cm³ as specified)` : ''].filter(Boolean).join('; ');
  const rows = P.map(o => [`<button class="btn" data-trade="${out.indexOf(o)}">Use</button>`, `<b>${esc(o.label)}</b>${tradeIsCur(o) ? ' (current)' : ''}${tag(o) ? ` <span class="note">${tag(o)}</span>` : ''}`, esc(MAT_SHORT[o.mk] || o.mk), `${fx(o.Bac, 2)} / ${fx(o.Bmax, 2)} T`, fx(o.Bdc, 2) + ' T',
    fx(o.mass, 2) + ' kg', `${fx(o.vol, 0)} cm³<br><span class="note">${o.dims}</span>`, fx(o.fmin, 0) + ' Hz', String(o.N), o.fill != null ? fx(o.fill, 0) + ' %' : '—', fx(o.dT, 0) + ' °C', SI(o.Pcu, 'W') + ' / ' + SI(o.Pfe, 'W'), fx(o.eff, 1) + ' %', fx(o.Pw / o.mass, 1) + (S.app === 'OPT' ? ' W/kg' : ' VA/kg'), SI(o.Lm, 'H'), ...(S.app === 'OPT' ? [o.Lm / o.Ll >= 1e4 ? (o.Lm / o.Ll).toExponential(2) : fx(o.Lm / o.Ll, 0)] : []), thdF(o.thd01), thdF(o.thd1)]);
  const mats = tradeRes.mats, lg = mats.map(k => [WCOL[tradeMatsFor().indexOf(k) % WCOL.length], (MAT_SHORT[k] || k) + (out.some(q => q.mk === k) ? '' : ' (no size fits)')]);
  const ax = `<div class="row" style="padding:8px 0 4px"><span class="note">Rank and plot by</span><div class="seg"><button data-tax="w" aria-pressed="${tradeAxis !== 'v'}">Weight</button><button data-tax="v" aria-pressed="${tradeAxis === 'v'}">Outside volume</button></div></div>`;
  return (stale ? '<p class="note"><b>Settings changed since this comparison; run it again.</b></p>' : '') + ax +
    `<div class="fig"><canvas id="cTrade" role="img" aria-label="Core ${tradeAxis === 'v' ? 'volume' : 'weight'} against the lowest full-power frequency, one line per material"></canvas></div>${legend([...lg, ['--mute', 'Not best for its ' + (tradeAxis === 'v' ? 'size' : 'weight')]])}` +
    tbl(['', 'Core × stack (mm)', 'Material', 'B_ac / B_peak limits', 'B_dc', 'Weight', 'Outside volume', 'Full power down to', 'Turns', 'Fill', 'ΔT', 'Cu / core loss', 'Efficiency at full power', 'Specific power', 'L_p', ...(S.app === 'OPT' ? ['L_p / L_l'] : []), `THD ${tradeRes.pw[0]} W, ${fx(tradeRes.fT, 0)} Hz`, tradeRes.pw[1] != null ? `THD ${tradeRes.pw[1]} W, ${fx(tradeRes.fT, 0)} Hz` : 'THD'], rows).replace('class="res"', 'class="res trade"') +
    (all.length > near.length || tradeShowAll ? `<button class="btn" id="tradeAll" style="margin-top:6px">${tradeShowAll ? 'Show only sizes near ' + tradeRes.f + ' Hz' : 'Show all ' + all.length + ' on the overall best curve'}</button>` : '') +
    `<p class="note">Each row winds the window as full as the fill and ΔT limits allow, which gives the lowest full-power frequency that core can reach; weight, volume, losses and efficiency are for that winding, at that frequency. The lightest and smallest picks are judged on the design as you specified it (turns for ${tradeRes.f} Hz), the same test the Find buttons use, so their weight and volume are given in the note. Outside volume is the core plus the winding that sticks out of it. Flux limits are ${el.BacPct} % (B_ac) and ${el.BpkPct} % (peak) of each material's own B_lim. THD is the distortion from the magnetizing current at ${fx(tradeRes.fT, 0)} Hz into R_src ∥ Z_aa: at low level the initial permeability and the Rayleigh loop set it. Permeability also enters through B_dc: any DC (single-ended current, or push-pull imbalance${S.dc && S.topo === 'PP' ? ` of ${el.imb} %` : ''}) sets B_dc ≈ μ·N·I_dc/l_c in an ungapped core. “Use” applies the material, the core and stack, and raises the full-power frequency if the row needs it. The dashed line is your full-power frequency.</p>`;
}
function tradeDraw() {
  if (!tradeRes || !$('#cTrade')) return;
  const o = tradeRes.out, el = S.el, ys = o.map(q => q.fmin).concat(el.f), col = k => WCOL[tradeMatsFor().indexOf(k) % WCOL.length], pa = tradePareto(), vAx = tradeAxis === 'v';
  const lab = new Set(); let last = Infinity; pa.sorted.filter(q => pa.all.has(q)).forEach(q => { if (q.fmin < last / 1.35) { lab.add(q); last = q.fmin; } });
  const series = tradeRes.mats.map(k => { const p = pa.sorted.filter(q => q.mk === k && pa.per.has(q)); return { x: p.map(tAx), y: p.map(q => q.fmin), c: col(k), w: 1.6, name: MAT_SHORT[k] || k, fmt: v => fx(v, 0) + ' Hz' }; });
  const bW = tradeRes.bestW != null ? o[tradeRes.bestW] : null, bV = tradeRes.bestV != null ? o[tradeRes.bestV] : null, pick = vAx ? bV : bW;
  chart('cTrade', cv => plot(cv, { x: vAx ? { label: 'Outside volume (cm³)', cname: 'volume', cfmt: v => fx(v, 0) + ' cm³' } : { label: 'Core and copper weight (kg)', cname: 'weight', cfmt: v => fx(v, 2) + ' kg' }, y: { label: 'Lowest full-power frequency (Hz)', log: true, min: Math.min(...ys) / 1.3, max: Math.max(...ys) * 1.3 },
    series, cursor: true,
    pts: [...o.filter(q => !pa.per.has(q)).map(q => ({ x: tAx(q), y: q.fmin, c: '--mute' })), ...o.filter(q => pa.per.has(q)).map(q => ({ x: tAx(q), y: q.fmin, c: col(q.mk), label: lab.has(q) ? `${q.label} ${MAT_SHORT[q.mk] || q.mk}` : '' })),
      ...(pick ? [{ x: tAx(pick), y: pick.fmin, c: '--acc', label: (vAx ? 'smallest' : 'lightest') + ' for ' + tradeRes.f + ' Hz' }] : []), ...o.filter(q => tradeIsCur(q) && q !== pick).map(q => ({ x: tAx(q), y: q.fmin, c: '--ink', label: 'current' }))],
    hl: [{ y: el.f, c: '--mute' }] }));
}
function tradeUse(i, keepF) {
  const o = tradeRes && tradeRes.out[i]; if (!o) return;
  if (o.mk !== S.matKey) setMaterial(o.mk);

  if (S.core === 'EI') { S.ei.a = o.a; S.ei.S = o.S; S.ei.custom = false; } else S.tor = { ...o.tor };
  const raised = !keepF && o.fmin > S.el.f; if (raised) S.el.f = Math.ceil(o.fmin);
  renderInputs(); compute();
  const m = $('#tradeMsg'); if (m) m.textContent = `Using ${o.label}, ${MAT_SHORT[o.mk] || o.mk}${raised ? `; lowest full-power frequency raised to ${S.el.f} Hz` : ''}.`;
}
// lightest / smallest: the same search as the comparison, picking among designs that meet the specification as set
function sizeBy(by) {
  const msg = $('#sizeMsg'); if (msg) msg.textContent = 'Searching…';
  const pick = () => {
    const i = by === 'w' ? tradeRes.bestW : tradeRes.bestV, o = i != null ? tradeRes.out[i] : null, m = $('#sizeMsg');
    if (!o) { const nm = tradeMiss, what = S.app === 'PT' ? `the windings at ${S.el.f} Hz mains` : `${S.el.f} Hz at full power`; if (m) m.textContent = `No core in the ticked materials and sizes meets ${what} within the fill, flux and temperature limits.` + (nm ? ` The closest is ${nm.label}, ${MAT_SHORT[nm.mk] || nm.mk}: ${nm.why.join('; ')}.` : '') + ` Relax that limit, ${S.app === 'PT' ? 'lower the flux percentage' : 'raise the full-power frequency'}, add stack ratios in Settings → Plot scales, or tick more materials.`; return; }
    tradeUse(i, true);
    const m2 = $('#sizeMsg'); if (m2) m2.textContent = `${o.label}, ${MAT_SHORT[o.mk] || o.mk} is the ${by === 'w' ? 'lightest' : 'smallest'} that meets the specification: ${fx(o.spec.mass, 2)} kg, ${fx(o.spec.vol, 0)} cm³ outside, ${o.spec.N} turns, ΔT ${fx(o.spec.dT, 0)} °C, ${fx(o.spec.eff, 1)} % efficient. ${by === 'w' ? `The smallest is ${tradeRes.out[tradeRes.bestV].label}, ${MAT_SHORT[tradeRes.out[tradeRes.bestV].mk]} (${fx(tradeRes.out[tradeRes.bestV].spec.vol, 0)} cm³).` : `The lightest is ${tradeRes.out[tradeRes.bestW].label}, ${MAT_SHORT[tradeRes.out[tradeRes.bestW].mk]} (${fx(tradeRes.out[tradeRes.bestW].spec.mass, 2)} kg).`}`;
  };
  if (tradeRes && !tradeBusy && tradeRes.core === S.core && tradeRes.key === tradeKey() && tradeRes.f === S.el.f) pick(); else tradeRun(pick);
}
// outside size of the finished transformer: core plus the winding sticking out of it
function boxOf(r) {
  const g = r.geo, b = r.b.build;
  if (g.type === 'EI') { const W = 2 * g.a + 2 * g.w, H = g.h + g.a, D = g.S + 2 * b; return { vol: W * H * D * 1e6, dims: `${fx(W * 1e3, 0)} × ${fx(H * 1e3, 0)} × ${fx(D * 1e3, 0)} mm` }; }
  const Do = g.OD + 2 * b * g.ID / g.OD, Hh = g.HT + 2 * b; return { vol: Math.PI / 4 * Do * Do * Hh * 1e6, dims: `⌀${fx(Do * 1e3, 0)} × ${fx(Hh * 1e3, 0)} mm` };
}
// the design exactly as specified (hierarchy turns at the full-power frequency) on this core
let tradeMiss = null;   // the closest core that fails the specification, and why
function nearMiss(sp, c, mk) { if (!tradeMiss || sp.worst < tradeMiss.worst) tradeMiss = { worst: sp.worst, why: sp.why.map(w => w.t), label: c.label, mk }; }
function specEval(s) {
  let r; try { r = TX.design(JSON.parse(JSON.stringify(s))); } catch (e) { return null; } if (!r || r.fatal) return null;
  const why = buildCheck(s, r), bx = boxOf(r); return { ok: !why.length, why, worst: why.reduce((a, w) => Math.max(a, w.x), 1), r, mass: r.massFe + r.massCu, vol: bx.vol, dims: bx.dims, N: r.Np, dT: r.dT, eff: r.eff };
}
$('#out').addEventListener('click', e => {
  if (e.target.id === 'sizeW' || e.target.id === 'sizeV') { sizeBy(e.target.id === 'sizeW' ? 'w' : 'v'); }
  if (e.target.dataset && e.target.dataset.tax) { tradeAxis = e.target.dataset.tax; const box = $('#tradeBox'); if (box) { box.innerHTML = tradeHTML(); tradeDraw(); } }
  if (e.target.id === 'tradeRun') { $('#tradeMsg').textContent = 'Comparing…'; tradeRun(); }
  const tu = e.target.closest && e.target.closest('[data-trade]'); if (tu) tradeUse(+tu.dataset.trade);
  if (e.target.dataset && e.target.dataset.tmat) { tradePick = tradePick || new Set(tradeMatsFor()); if (e.target.checked) tradePick.add(e.target.dataset.tmat); else tradePick.delete(e.target.dataset.tmat); return; }
  if (e.target.id === 'tradeAll') { tradeShowAll = !tradeShowAll; const box = $('#tradeBox'); if (box) { box.innerHTML = tradeHTML(); tradeDraw(); } }
});
function fatal(msg) { $('#warns').innerHTML = `<li class="fatal">${esc(msg)}</li>`; ['#grpSpec', '#grpBuild', '#grpOpt', '#grpFreq', '#grpMag', '#grpPar'].forEach(q => $(q).innerHTML = ''); $('#readout').innerHTML = `<div class="ro bad ro-fatal"><b>—</b><span>${esc(TR('No figures: the design cannot be computed (see the message below the header)'))}</span></div>`; charts.clear(); }
function render(r) {
  { const a = $('#tBac'), b = $('#tBpk'); if (a) a.textContent = '= ' + fx(S.el.Bac, 2) + ' T'; if (b) b.textContent = '= ' + fx(S.el.Bmax, 2) + ' T'; }
  const el = S.el, opt = r.isOPT, q = r.resp;
  $('#warns').innerHTML = (healed.length ? `<li>${TR('Some saved settings were missing and were filled with the default values:')} <span data-noi18n>${esc(healed.slice(0, 12).join(', '))}${healed.length > 12 ? ' …' : ''}</span></li>` : '') + r.warn.map(w => `<li>${esc(w)}</li>`).join('');
  // headline figures, each with the relation that makes it meaningful
  const sci = v => { if (!isFinite(v) || v <= 0) return '—'; const e = Math.floor(Math.log10(v)), m = v / 10 ** e; return `${(+m.toPrecision(2))}×10${String(e).replace(/./g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(c)] || '⁻')}`; };
  const mTot = r.massFe + r.massCu, fillP = r.geo.type === 'EI' ? 100 * r.b.build / r.geo.w : 100 * 2 * r.b.build / r.geo.ID, fillL = r.geo.type === 'EI' ? (+el.fill || 85) : 70, dTm = +el.dTmax || 40;
  const pBlim = fx(100 * r.Bpk / S.mat.Blim, 0) + ' % of B_lim (' + fx(S.mat.Blim, 2) + ' T)', loss = `P_Cu / P_Fe = ${fx(r.Pcu / Math.max(r.Pcore, 1e-9), 1)}`;
  const ROs = opt ? [
    ['Primary inductance', SI(r.Lm, 'H'), 0, `L_p / L_l = ${sci(r.Lm / Math.max(r.Ll, 1e-12))}`],
    ['Low −3 dB', q && q.fL ? SI(q.fL, 'Hz') : '< 1 Hz', q && q.fL > el.f, q && q.fL ? `${fx(q.fL / el.f, 2)} × f_pw (${fx(el.f, 0)} Hz)` : `f_pw ${fx(el.f, 0)} Hz`],
    ['High −3 dB', q && q.fH ? SI(q.fH, 'Hz') : '> 2 MHz', q && q.fH && q.fH < 1e4, q ? `${fx(Math.log10((q.fH || 2e6) / (q.fL || 1)), 2)} decades from f_L` : ''],
    ['Peak flux', fx(r.Bpk) + ' T', r.Bpk > el.Bmax, pBlim],
    ['Damping factor', q && q.DF ? sci(q.DF) : '—', 0, q ? `Z_out ${SI(q.Zout, 'Ω')} at the ${SI(+(S.W.find(w => w.role === 'out') || {}).val || q.Zout * q.DF, 'Ω')} speaker` : ''],
    ['Efficiency', fx(r.eff, 1) + ' %', 0, loss],
    ['Temperature rise', fx(r.dT, 0) + ' °C', r.dT > dTm, `${fx(100 * r.dT / dTm, 0)} % of ΔT_max (${fx(dTm, 0)} °C)`],
    ['Weight', fx(mTot, 2) + ' kg', 0, `${fx(r.Pout / mTot, 1)} W/kg, Cu ${fx(100 * r.massCu / mTot, 0)} %`]
  ] : [
    ['Primary turns', String(r.Np), 0, `${fx(r.Vp / r.Np, 3)} V/turn`],
    ['Peak flux', fx(r.Bpk) + ' T', r.Bpk > el.Bmax, pBlim],
    ['No-load current', SI(Math.hypot(r.wave.rms, r.Pcore / r.Vp), 'A'), 0, (() => { const Ifl = r.W.filter(w => w.role === 'pri').reduce((a, w) => a + w.Iac, 0); return `${fx(100 * Math.hypot(r.wave.rms, r.Pcore / r.Vp) / Math.max(Ifl, 1e-9), 0)} % of full-load ${SI(Ifl, 'A')}`; })()],
    ['Worst regulation', fx(Math.max(...r.reg.filter(Boolean).map(g => g.reg)), 1) + ' %', 0, (() => { const g = r.reg.filter(Boolean).reduce((a, b) => b.reg > a.reg ? b : a); return `${esc(g.id)}: ${fx(g.V0, 1)} → ${fx(g.V, 1)} V`; })()],
    ['Efficiency', fx(r.eff, 1) + ' %', 0, loss],
    ['Temperature rise', fx(r.dT, 0) + ' °C', r.dT > dTm, `${fx(100 * r.dT / dTm, 0)} % of ΔT_max (${fx(dTm, 0)} °C)`],
    ['Rating', fx(r.VA, 0) + ' VA', 0, `${fx(r.VA / mTot, 1)} VA/kg`],
    ['Weight', fx(mTot, 2) + ' kg', 0, `Cu ${fx(100 * r.massCu / mTot, 0)} %`]
  ];
  $('#readout').innerHTML = ROs.map(([t, v, bad, rel]) => `<div class="ro ${bad ? 'bad' : ''}"><b>${v}</b><span>${t}</span>${rel ? `<small>${rel}</small>` : ''}</div>`).join('');
  const W = r.W, out = []; lastDesign = r; setTimeout(() => { try { renderSpiceBox(); } catch (e) { console.error(e); } }, 0);
  out.push(card('Design hierarchy', hierHTML(r)));
  out.push(card('Diagnostics', `<div id="diagBox">${diagHTML(r)}</div>`));
  out.push(card('Figures of merit', fomHTML(r)));
  // window
  const fill = r.geo.type === 'EI' ? `Build ${fx(r.b.build * 1e3, 1)} mm of ${fx(r.geo.w * 1e3, 1)} mm window (${fx(100 * r.b.build / r.geo.w, 0)} %)` : `Build ${fx(r.b.build * 1e3, 1)} mm; hole left ${fx((r.geo.ID - 2 * r.b.build) * 1e3, 1)} mm of ${fx(r.geo.ID * 1e3, 0)} mm`;
  out.push(card('Winding window and MMF', `<div class="fig tall"><canvas id="cWin" role="img" aria-label="Winding layers drawn to scale with the ampere-turn profile"></canvas></div>${legend([...W.map((w, i) => [WCOL[i % 6], esc(w.id)]), ['--ink', 'MMF at full load (A·t)']])}<p class="note">${fill}. Bar height = how full each layer is.</p>`));
  out.push(card('Windings', tbl(['Id', 'N', 'V rms', 'I ac', 'I dc', 'Sec / layers', 'Wire', 'R dc', opt ? 'R ac/R dc 1 kHz' : 'R ac/R dc', 'J A/mm²', 'Loss'],
    r.rows.map(x => [esc(x.id), x.N, fx(x.V, 1), SI(x.Iac, 'A'), SI(x.Idc, 'A'), `${x.sections} / ${x.layers}`, `${W.find(w => w.id === x.id).d} mm (${fx(x.awg, 0)} AWG)`, SI(x.Rdc, 'Ω'), fx(x.Rac / x.Rdc, 3), fx(x.J, 2), SI(x.P, 'W')]))));
  if (opt && q) {
    const rpp = respParts(q), rvw = rpp && rpp.st ? respView() : 'tx', f3 = (a, b) => `${a ? SI(a, 'Hz') : '< 1 Hz'} / ${b ? SI(b, 'Hz') : '> 2 MHz'}`;
    const rsel = rpp && rpp.st ? `<div class="row" style="padding:0 0 8px"><div class="seg" role="group" aria-label="Response of"><button data-rview="tx" aria-pressed="${rvw === 'tx'}">Transformer</button><button data-rview="st" aria-pressed="${rvw === 'st'}">Tube stage</button><button data-rview="all" aria-pressed="${rvw === 'all'}">Combined</button></div></div>` : '';
    const rtab = rpp && rpp.st ? tbl(['', 'Low / high −3 dB'], [['Transformer', f3(rpp.tx.fL, rpp.tx.fH)], [preOn() ? 'Tube stages (preamp, driver, input network, cathode part)' : drvOn() ? 'Tube stages (driver, input network, cathode part)' : 'Tube stage (input network, cathode part)', f3(rpp.st.fL, rpp.st.fH)], ['Combined', f3(rpp.all.fL, rpp.all.fH)]]) +
      `<p class="note">${rpp.coupled ? TR('Combined is coupled: the transformer is driven through the source impedance the cathode network adds below its bypass corner, then the input network is applied.') : TR('Combined multiplies the two responses; turn on “Feed the transformer” to couple the cathode network to the transformer.')}</p>` : '';
    out.push(card('Frequency response, small signal', rsel + `<div class="fig"><canvas id="cResp" role="img" aria-label="Frequency response"></canvas></div>${legend([...(rvw === 'all' ? [['--acc', 'Combined (dB)'], ['--c3', 'Transformer', 1], ['--c6', 'Tube stage', 1], ['--c2', 'Phase (°)', 1]] : [['--acc', 'Gain (dB)'], ['--c2', 'Phase (°)', 1]]), ...(zobShown() && rvw !== 'st' ? [['--c4', zobLabel()]] : [])])}` + rtab +
      tbl(null, [['Low / high −3 dB', `${q.fL ? SI(q.fL, 'Hz') : '< 1 Hz'} / ${q.fH ? SI(q.fH, 'Hz') : '> 2 MHz'}`], ['HF peaking above midband', fx(q.peak, 2) + ' dB'], ['Output impedance at the speaker', SI(q.Zout, 'Ω') + `  (DF ${fx(q.DF, 1)})`],
        ['Load the tubes see', SI(q.Raa_seen, 'Ω')], ['Copper insertion loss', fx(q.ins, 2) + ' dB'], ['Leakage / shunt C used', `${SI(r.Ll, 'H')} / ${SI(r.Csh, 'F')}`], ['μ_Δ and L_p at test level', `${fx(q.mur, 0)} / ${SI(q.Lresp, 'H')}`],
        ['Source the core sees', `${SI(el.Rsrc + q.kcu * q.Rp0, 'Ω')}` + (q.kcu >= 0.999 ? ' (R_src + R_p)' : q.kcu < 0.01 ? ' (R_src alone: the screen or cathode windings feed back the core EMF, so the primary copper is inside the feedback)' : ` (R_src + ${fx(q.kcu * 100, 0)} % of R_p: the screen or cathode windings feed back the core EMF, so the rest of the primary copper is inside the feedback)`)],
        ['High −3 dB with copper at DC', q.fHdc ? SI(q.fHdc, 'Hz') : '> 2 MHz']]) + `<p class="note">−3 dB is read from the 1 kHz level. Winding capacitance and copper are both spread through the layers; lumping C ahead of or behind the primary copper brackets f_H within a few % for a pentode source, less for lower source resistance.</p>`));
    out.push(card('Zobel network', zobHTML(r)));
    out.push(card('Distortion from the magnetizing current', `${sigControls(r)}<div class="fig"><canvas id="cThd" role="img" aria-label="THD versus frequency"></canvas></div>${legend([['--acc', 'At this drive'], ['--c2', `Full power ${fx(el.P, 1)} W`, 1], ['--mute', 'Selected frequency', 1]])}<div id="sigThd"></div><p class="note">Harmonics of the magnetizing current flowing through R_source ∥ R_load (${SI(q.Req, 'Ω')}), on the anhysteretic curve, with a sinusoidal primary voltage equal to the fundamental the drive produces.</p>`));
    const rv = racView();
    out.push(card('Copper: skin and proximity', `<div class="row" style="padding:0 0 8px"><div class="seg"><button data-rac="xlog" aria-pressed="${rv.xlog}">Log f</button><button data-rac="xlin" aria-pressed="${!rv.xlog}">Linear f</button></div><div class="seg"><button data-rac="ylin" aria-pressed="${!rv.ylog}">Linear R</button><button data-rac="ylog" aria-pressed="${rv.ylog}">Log R</button></div></div><div class="fig"><canvas id="cRac" role="img" aria-label="AC to DC resistance ratio versus frequency"></canvas></div>${legend([['--acc', 'Primary side'], ['--c2', 'Load winding']])}<p class="note">Generalized Dowell per layer, using the MMF on both faces of each layer.</p>`));
  } else if (r.reg) {
    out.push(card('Secondary voltages under load', tbl(['Winding', 'No load', 'Loaded', 'Regulation', 'I', 'X leak'], r.reg.filter(Boolean).map(g => [esc(g.id), fx(g.V0, 2) + ' V', fx(g.V, 2) + ' V', fx(g.reg, 1) + ' %', SI(g.I, 'A'), SI(g.X, 'Ω')])) +
      `<p class="note">Turns of V-specified windings are corrected for the copper and leakage drop. Primary ${SI(r.W.find(w => w.role === 'pri').Iac, 'A')} at full load, ${fx(r.VA, 0)} VA in, ${fx(r.Pout, 0)} W out.</p>`));
  }
  const bv = bhView(); sigR = r; sigNow = sigCompute(r); const sigT = sigTables(r, sigNow);
  out.push(card('B–H curve: vacuum and material parts', `<div class="row" style="padding:0 0 8px;gap:10px 14px">
      <div class="seg"><button data-bh="lin" aria-pressed="${bv.mode === 'lin'}">Linear ±H</button><button data-bh="log" aria-pressed="${bv.mode === 'log'}">Log H</button></div>
      ${bv.mode === 'lin' ? `<label class="note" style="display:flex;align-items:center;gap:8px;flex:1;min-width:220px">H range<input type="range" id="bhRange" min="0.5" max="5" step="0.02" value="${Math.log10(bv.H || bhAuto(r))}" style="flex:1;accent-color:var(--acc);min-height:32px;border:0;padding:0;background:none"><span class="num" id="bhVal">±${SI(bv.H || bhAuto(r), 'A/m')}</span></label><button class="btn" id="bhAuto">Auto range</button>` : ''}
    </div>${sigControls(r)}<div class="fig"><canvas id="cBH" role="img" aria-label="B, mu0 H and J versus H"></canvas></div>${legend([['--acc', 'B = μ₀H + J'], ['--c2', 'J = μ₀M (material)'], ['--c6', 'μ₀H (vacuum)'], ['--c5', S.mat.hyst ? 'Hysteresis loop at this signal (Jiles–Atherton)' : 'Swing at this signal']])}<div id="sigBH">${sigT.bh}</div>` +
    tbl(null, [['Ampere-turns at peak if the core were vacuum', fx(r.split.Fvac, 0) + ' A·t'], ['Supplied by the material magnetization −M·l_c', fx(r.split.Fmat, 0) + ' A·t'], ['Net magnetizing MMF (core + gap)', fx(r.split.Fnet, 1) + ' A·t'], ['Material share of the flux at peak', fx(100 * r.split.Jpk / r.split.Bpk, 3) + ' %']])));
  out.push(card('Permeability', `<div class="fig"><canvas id="cMu" role="img" aria-label="Relative permeability versus B"></canvas></div>${legend([['--acc', 'Amplitude μ = B/μ₀H'], ['--c2', 'Differential μ = dB/μ₀dH'], ['--c4', 'Incremental μ_Δ at operating point']])}`));
  if (r.isOPT && r.resp) out.push(card('Efficiency', `${sigControls(r)}<div class="effg"><div><div class="fig"><canvas id="cEffA" role="img" aria-label="Efficiency against input signal at the selected frequency"></canvas></div></div><div><div class="fig"><canvas id="cEffF" role="img" aria-label="Efficiency against frequency at the selected input"></canvas></div></div></div>${legend([['--acc', 'Efficiency, left scale'], ['--c2', 'Output power, right scale', 1], ['--c4', 'Core loss, right scale', 1], ['--c5', 'Copper loss, right scale', 1]])}<div id="sigEff"></div>` +
    `<p class="note">Left: efficiency against the input at the frequency on the slider. Right: efficiency against frequency at the input on the slider. Load current through R_p(f) + R′_s(f) + R′_L with skin and proximity, magnetizing current through R_p, core loss from Steinmetz at the actual flux swing${sigMode() === 'grid' ? ', and the primary voltage the tube stage produces (with its low-frequency droop)' : ''}. DC copper loss ${S.dc ? 'is included, so efficiency falls to zero at no signal' : 'is zero'}. Efficiency falls at low frequency (flux and core loss rise as 1/f) and at high frequency (R_ac).</p>`));
  out.push(card('Magnetizing current against load current', `${sigControls(r)}<div class="fig"><canvas id="cIm" role="img" aria-label="Magnetizing and load current over one cycle"></canvas></div>${legend([['--c3', (r.isOPT ? 'Load current v_p / Z_aa' : 'Load current, primary-referred') + ', left scale'], ['--acc', 'Magnetizing current (AC part), right scale'], ['--c2', 'Core part H·l_c/N, right', 1], ['--c6', 'Gap part B·l_g/μ₀N, right', 1]])}<div id="sigIm">${sigT.im}</div>` +
    `<p class="note">B(t) is the time integral of the primary voltage${sigMode() === 'grid' ? ' that the tube stage produces at this drive (with the low-frequency droop from the response)' : ''}; i_m(t) follows from the B–H curve and the gap. Design-point harmonics 3, 5, 7: ${[2, 4, 6].map(h => fx(100 * r.wave.harm[h] / r.wave.harm[0], 2) + ' %').join(', ')}.</p>`));
  if (r.scan && S.gapMode !== 'none') out.push(card('Inductance and peak flux versus gap', `<div class="fig"><canvas id="cGap" role="img" aria-label="Inductance and peak flux versus gap length"></canvas></div>${legend([['--acc', 'L_Δ (H)'], ['--c2', 'B peak (T)'], ['--mute', 'Limit and chosen gap', 1]])}<p class="note">DC MMF ${fx(r.Fdc, 1)} A·t. The automatic gap is the largest L whose B peak stays under the limit.</p>`));
  out.push(card('Magnetic circuit', tbl(null, [['Core area A_c / path l_c', `${fx(r.geo.Ac * 1e6, 0)} mm² / ${fx(r.geo.lc * 1e3, 1)} mm`], ['Primary turns / volts per turn', `${r.Np} / ${fx(r.Vp / r.Np, 3)} V`],
    ['B ac / B dc / B peak', `${fx(r.Bac, 3)} / ${fx(r.Bdc, 3)} / ${fx(r.Bpk, 3)} T`], ['Gap / fringing factor', `${fx(r.lg * 1e3, 3)} mm / ${fx(r.Ff, 3)}`], ['DC MMF', fx(r.Fdc, 1) + ' A·t'], ['μ_Δ (incremental)', fx(r.mud, 0)],
    ['Reluctance core / gap', `${SI(r.Rcore, 'A/Wb')} / ${SI(r.Rgap, 'A/Wb')}`], ['Magnetizing inductance', SI(r.Lm, 'H')]])));
  const ids = W.map(w => esc(w.id)), n = W.length;
  const pairRows = W.map((w, a) => [ids[a], ...W.map((v, c) => a === c ? '·' : SI(r.pairs[a * n + c], 'H'))]);
  out.push(card('Leakage inductance', `<p class="note" style="margin-top:0">${r.kNote === 'rogowski' ? `Winding-end correction (Rogowski) ×${fx(r.kLeak, 3)}: K = 1 − (1 − e^(−πh/d))·d/(πh), winding length h, build d.` : r.kNote === 'fixed' ? `Fixed correction ×${fx(r.kLeak, 3)}.` : 'No winding-end correction.'}</p>` + tbl(null, [...(r.out1 >= 0 ? [['All primaries → ' + ids[r.out1] + ' (referred to full primary)', SI(r.Ll, 'H')]] : []), ...r.LlHalf.map(h => [esc(h.id) + ' alone → load (referred to ' + esc(h.id) + ')', SI(h.L, 'H')]), ...r.auxL.map(h => ['Primaries → ' + esc(h.id) + ' (referred to primary)', SI(h.L, 'H')])]) +
    `<h2 style="margin-top:12px">Short-circuit pairs (row driven, column shorted; referred to row)</h2>` + tbl(['', ...ids], pairRows) +
    `<h2 style="margin-top:12px">Leakage matrix L′ relative to ${esc(r.Lref)}</h2>` + tbl(['', ...r.Lothers.map(esc)], r.Lmat.map((row, i) => [esc(r.Lothers[i]), ...row.map(v => SI(v, 'H'))])) +
    `<p class="note">From the field energy ½μ₀∫H²dV in the window with Σ N·i = 0, ${r.geo.type === 'EI' ? 'H = F(z)/window height' : 'H = F/2πr around the toroid'}.</p>`));
  out.push(card('Capacitance', tbl(['Element', 'C', 'Note'], [...r.cap.secC.filter(c => c.m > 1).map(c => [esc(c.w) + ' section', SI(c.C, 'F'), c.m + ' layers']), ...r.cap.intC.map(c => [esc(c.a) + ' ↔ ' + esc(c.b), SI(c.C, 'F'), 'ΔV ' + fx(c.dv, 0) + ' V']), ['Shunt C referred to primary', SI(r.Csh, 'F'), S.Csh !== '' ? 'override' : 'energy estimate'],
      ...(r.CA != null ? [['· across the primary (C_A)', pF(r.CA), 'charged by the windings at the core EMF'], ['· across the load (C_B)', pF(r.CB), 'the response winding\'s own share'], ['· bridging the leakage (C_AB)', pF(r.CAB), 'primary to response winding']] : [])]) +
    `<p class="note">Facing layers' potentials assume each winding starts at its innermost layer; push-pull primaries are centred on the CT. In the response, the magnetizing branch sits at the primary node and the leakage after it, so a layer's charge follows the primary node unless the layer belongs to the loaded response winding: C_sh splits into C_A, C_B and C_AB (C_A + C_B = C_sh).</p>`));
  const cl = r.cl;
  out.push(card('Losses, heat and weight', tbl(null, [['Core loss density (hyst / eddy / excess)', `${fx(cl.ph, 3)} / ${fx(cl.pe, 3)} / ${fx(cl.px, 3)} W/kg`], ['Core loss' + (r.guitar ? ' (clipped drive)' : ''), SI(r.Pcore, 'W')],
    ...(r.PhystJA != null ? [['Hysteresis: loop area (Jiles–Atherton) / Steinmetz', `${SI(r.PhystJA, 'W')} / ${SI(cl.ph * r.massFe, 'W')}`]] : []),
    ['Copper loss ' + (opt ? (r.guitar ? '(full overdrive)' : '(full power)') : '(full load)'), SI(r.Pcu, 'W')], ...(r.guitar ? [['Average heating at ' + fx(100 * r.duty, 0) + ' % overdrive', SI(r.Pavg, 'W')]] : []),
    ['Efficiency' + (r.guitar ? ' (square wave)' : ''), fx(r.eff, 1) + ' %'], ['Temperature rise (surface ' + fx(r.As * 1e4, 0) + ' cm²)', fx(r.dT, 0) + ' °C'], ['Iron / copper mass', `${fx(r.massFe, 2)} / ${fx(r.massCu, 3)} kg`]])));
  const grp = { spec: [], build: [], freq: [], mag: [], par: [] };
  const route = id => /^(design-hierarchy|diagnostics|figures-of-merit)/.test(id) ? 'spec' : /^(winding-window|windings)/.test(id) ? 'build'
    : /^(frequency-response|zobel|distortion|copper-skin|secondary-voltages)/.test(id) ? 'freq' : /^(leakage|capacitance|losses|efficiency)/.test(id) ? 'par' : 'mag';
  out.forEach(hh => { const m = /data-cid="([^"]+)"/.exec(hh); grp[route(m ? m[1] : '')].push(hh); });
  $('#grpSpec').innerHTML = grp.spec.join(''); $('#grpBuild').innerHTML = grp.build.join(''); renderOpt(r);
  $('#grpFreq').innerHTML = grp.freq.join(''); $('#grpMag').innerHTML = grp.mag.join(''); $('#grpPar').innerHTML = grp.par.join('');
  $('#hFreq').textContent = r.isOPT ? 'Frequency response and distortion' : 'Regulation';
  drawCore(r);
  charts.clear(); ro.disconnect();
  draw(r);
}
function draw(r) {
  const m = S.mat, W = r.W;
  tradeDraw();
  chart('cWin', cv => {
    const L = r.b.layers, xmax = Math.max(r.b.build, r.geo.type === 'EI' ? r.geo.w : r.geo.ID / 2) * 1e3;
    const prof = r.profile;
    plot(cv, {
      x: { min: 0, max: xmax, label: 'distance from core (mm)' }, y: { min: 0, max: 1, label: 'layer fill' },
      y2: { label: 'MMF (A·t)' },
      series: [{ x: prof.map(p => p[0] * 1e3), y: prof.map(p => p[1]), c: '--ink', axis: 'y2', w: 2 }],
      under: (g, X, Y) => {
        L.forEach(l => { g.fillStyle = css(WCOL[l.k % 6]); g.globalAlpha = .75; const h = Math.min(1, l.n / l.cap); g.fillRect(X(l.x0 * 1e3), Y(h), Math.max(1, X(l.x1 * 1e3) - X(l.x0 * 1e3) - .5), Y(0) - Y(h)); });
        g.globalAlpha = 1;
        if (r.geo.type === 'EI') { g.strokeStyle = css('--acc'); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(r.geo.w * 1e3), Y(0)); g.lineTo(X(r.geo.w * 1e3), Y(1)); g.stroke(); g.setLineDash([]); }
      }
    });
  });
  // B-H
  chart('cBH', cv => {
    const bv = bhView(), lin = bv.mode === 'lin', Hm = bv.H || bhAuto(r), Hs = [], B = [], J = [], V = [];
    if (lin) { for (let i = -300; i <= 300; i++) { const u = i / 300, H = Hm * Math.sign(u) * Math.pow(Math.abs(u), 1.6); Hs.push(H); } }
    else for (let i = 0; i <= 220; i++) Hs.push(10 ** (-1 + 6 * i / 220));
    Hs.forEach(H => { const j = TX.Jof(H, m); J.push(j); V.push(TX.MU0 * H); B.push(j + TX.MU0 * H); });
    // operating excursion B_dc ± B_ac traced on the curve
    const q = sigNow || { Bmin: r.Bdc - r.Bac, Bmax: r.Bpk }, sw = [], bl = q.Bmin, bh = q.Bmax; for (let i = 0; i <= 80; i++) sw.push(bl + (bh - bl) * i / 80);
    const swH = sw.map(b => TX.HofB(b, m));
    const pts = [{ x: TX.HofB(bh, m), y: bh, c: '--c5', label: fx(bh, 2) + ' T' }];
    if (Math.abs(r.Bdc) > 0.01) pts.push({ x: TX.HofB(r.Bdc, m), y: r.Bdc, c: '--c2', label: 'DC ' + fx(r.Bdc, 2) + ' T' });
    if (lin || bl > 0) pts.push({ x: TX.HofB(bl, m), y: bl, c: '--c5', label: fx(bl, 2) + ' T' });
    const top = lin ? Math.max(Math.abs(TX.BofH(Hm, m)), Math.abs(bh), Math.abs(bl)) * 1.08 : Math.max(m.Js * 1.08, bh * 1.05, 0.2);
    const loop = sigNow && sigNow.Hc && S.mat.hyst ? { x: [...sigNow.Hc, sigNow.Hc[0]], y: [...sigNow.B, sigNow.B[0]] } : null;
    const swSeries = loop ? { ...loop, c: '--c5', w: 3 } : lin ? { x: swH, y: sw, c: '--c5', w: 5 } : { x: swH.filter(h => h > 0), y: sw.filter((b, i) => swH[i] > 0), c: '--c5', w: 5 };
    plot(cv, { x: lin ? { min: -Hm, max: Hm, label: 'H (A/m)' } : { log: true, min: 0.1, max: 1e5, label: 'H (A/m)' }, y: { min: lin ? -top : 0, max: top, label: 'B, J (T)' },
      series: [{ x: Hs, y: V, c: '--c6', w: 1.5 }, { x: Hs, y: J, c: '--c2', w: 2, dash: 1 }, swSeries, { x: Hs, y: B, c: '--acc', w: 2 }], pts,
      ...(lin ? { hl: [{ y: 0 }], vl: [{ x: 0 }] } : {}) });
  });
  chart('cMu', cv => {
    const Bs = [], ma = [], md = []; const top = Math.min(m.Js * 1.15, 2.6);
    for (let i = 1; i <= 160; i++) { const b = top * i / 160; Bs.push(b); const H = TX.HofB(b, m); ma.push(b / (TX.MU0 * H)); const dH = Math.max(H * 1e-3, 1e-4); md.push((TX.BofH(H + dH, m) - TX.BofH(H - dH, m)) / (2 * dH * TX.MU0)); }
    plot(cv, { x: { min: 0, max: top, label: 'B peak (T)' }, y: { log: true, label: 'μ_r' }, series: [{ x: Bs, y: ma, c: '--acc' }, { x: Bs, y: md, c: '--c2', dash: 1 }],
      pts: [{ x: Math.max(r.Bdc, 0.01), y: r.mud, c: '--c4', label: 'μ_Δ ' + fx(r.mud, 0) }] });
  });
  if (r.isOPT && r.resp) {
    const ecache = { t: 0, v: null }, E = () => { const now = performance.now(); if (!ecache.v || now - ecache.t > 30) { ecache.v = effCurves(r); ecache.t = now; } return ecache.v; };
    { const e = E(), t = $('#sigEff'); if (t) t.innerHTML = effTable(e); }
    const W = v => fx(v, 2) + ' W';
    chart('cEffA', cv => { const e = E(), xs = e.byA.map(p => p.a);
      plot(cv, { x: { min: 0, max: e.rg.hi, label: e.rg.label + ' (' + e.rg.u + ') at ' + SI(e.st.f, 'Hz'), cname: 'input', cfmt: v => fx(v, 1) + ' ' + e.rg.u }, y: { min: 0, max: 100, label: 'efficiency (%)' }, y2: { min: 0, label: 'power (W)' }, cursor: true,
        series: [{ x: xs, y: e.byA.map(p => p.Pout), c: '--c2', w: 1.3, dash: 1, axis: 'y2', name: 'Output', fmt: W }, { x: xs, y: e.byA.map(p => p.Pfe), c: '--c4', w: 1.3, dash: 1, axis: 'y2', name: 'Core loss', fmt: W }, { x: xs, y: e.byA.map(p => p.Pcu), c: '--c5', w: 1.3, dash: 1, axis: 'y2', name: 'Copper loss', fmt: W }, { x: xs, y: e.byA.map(p => p.eff), c: '--acc', w: 2.6, name: 'Efficiency', fmt: v => fx(v, 1) + ' %' }],
        vl: [{ x: e.st.a }], pts: [{ x: e.st.a, y: e.cur.eff, label: fx(e.cur.eff, 1) + ' %' }] }); });
    chart('cEffF', cv => { const e = E(), xs = e.byF.map(p => p.f);
      plot(cv, { x: { log: true, min: 10, max: 1e5, label: 'frequency (Hz) at ' + fx(e.st.a, 1) + ' ' + e.rg.u, cname: 'f', cfmt: v => SI(v, 'Hz') }, y: { min: 0, max: 100, label: 'efficiency (%)' }, y2: { min: 0, label: 'power (W)' }, cursor: true,
        series: [{ x: xs, y: e.byF.map(p => p.Pout), c: '--c2', w: 1.3, dash: 1, axis: 'y2', name: 'Output', fmt: W }, { x: xs, y: e.byF.map(p => p.Pfe), c: '--c4', w: 1.3, dash: 1, axis: 'y2', name: 'Core loss', fmt: W }, { x: xs, y: e.byF.map(p => p.Pcu), c: '--c5', w: 1.3, dash: 1, axis: 'y2', name: 'Copper loss', fmt: W }, { x: xs, y: e.byF.map(p => p.eff), c: '--acc', w: 2.6, name: 'Efficiency', fmt: v => fx(v, 1) + ' %' }],
        vl: [{ x: e.st.f }], pts: [{ x: e.st.f, y: e.cur.eff, label: fx(e.cur.eff, 1) + ' %' }] }); });
  }
  chart('cIm', cv => {
    const q = sigNow; if (!q) return; const k = 1e3, th = [...q.th, 360], cl = a => [...a, a[0]].map(v => v * k);
    const big = a => Math.max(1e-9, ...a.map(Math.abs)) * k * 1.12, L = big(q.iL), M = big([...q.im, ...q.core, ...q.gap]), mA = v => fx(v, 2) + ' mA';
    plot(cv, { x: { min: 0, max: 360, label: 'phase of the primary voltage (°)', cname: 'phase', cfmt: v => fx(v, 0) + '°' }, y: { min: -L, max: L, label: 'load current (mA)' }, y2: { min: -M, max: M, label: 'magnetizing current (mA)' }, cursor: true,
      series: [{ x: th, y: cl(q.core), c: '--c2', w: 1.2, dash: 1, axis: 'y2' }, { x: th, y: cl(q.gap), c: '--c6', w: 1.2, dash: 1, axis: 'y2' }, { x: th, y: cl(q.iL), c: '--c3', w: 2.2, name: 'Load', fmt: mA }, { x: th, y: cl(q.im), c: '--acc', w: 2.6, axis: 'y2', name: 'Magnetizing', fmt: mA }], hl: [{ y: 0 }] });
  });
  if (r.scan && S.gapMode !== 'none') chart('cGap', cv => {
    const s = r.scan; plot(cv, { x: { log: true, label: 'total gap (mm)' }, y: { log: true, label: 'L (H)' }, y2: { min: 0, max: Math.max(S.el.Bmax * 1.15, Math.min(3, Math.max(...s.map(p => p.Bpk)))), label: 'B peak (T)' },
      series: [{ x: s.map(p => p.lg * 1e3), y: s.map(p => p.L), c: '--acc' }, { x: s.map(p => p.lg * 1e3), y: s.map(p => Math.min(p.Bpk, 3)), c: '--c2', axis: 'y2', dash: 1 }],
      hl: [{ y: S.el.Bmax, axis: 'y2' }], vl: [{ x: r.lg * 1e3, c: '--acc' }], pts: [{ x: r.lg * 1e3, y: r.Lm, label: fx(r.lg * 1e3, 3) + ' mm' }] });
  });
  const q = r.resp; if (!q) return;
  chart('cResp', cv => {
    const rp = respParts(q), v = rp && rp.st ? respView() : 'tx', cur = v === 'st' ? rp.st : v === 'all' ? rp.all : { mag: q.mag, ph: q.ph, fL: q.fL, fH: q.fH };
    const i1k = q.fr.findIndex(f => f >= 1000), lvl = v === 'tx' ? q.mag[i1k] : 0;
    // the Zobel card's load and network, laid over: the change it makes, added to the curve in view
    let zy = null; if (zobShown() && v !== 'st') { const d = zobData(r), w = d.w || d.base, co = v === 'all' && rp.coupled && w.magX && q.magX, a = co ? w.magX : w.mag, b = co ? q.magX : q.mag; zy = cur.mag.map((m, i) => m + a[i] - b[i]); }
    const yv = cur.mag.map((m, i) => q.fr[i] >= 1000 ? Math.max(m, zy ? zy[i] : m) : -1e9);
    const extra = v === 'all' ? [{ x: q.fr, y: rp.tx.mag, c: '--c3', w: 1.3, dash: 1, name: 'Transformer', unit: ' dB' }, { x: q.fr, y: rp.st.mag, c: '--c6', w: 1.3, dash: 1, name: 'Tube stage', unit: ' dB' }] : [];
    plot(cv, { x: { log: true, min: PL('respFmin', 1), max: PL('respFmax', 2e6), label: 'frequency (Hz)', cname: 'f', cfmt: v => SI(v, 'Hz') }, y: { min: PL('respYmin', -15), max: PL('respYmax', Math.max(3, Math.ceil(Math.max(...yv) + 1))), label: 'dB' }, y2: { min: -180, max: 180, label: 'phase (°)' },
      series: [{ x: q.fr, y: cur.ph, c: '--c2', axis: 'y2', w: 1.2, dash: 1, name: 'Phase', unit: '°' }, ...extra, { x: q.fr, y: cur.mag, c: '--acc', w: 2.5, name: v === 'all' ? 'Combined' : 'Gain', unit: ' dB' }, ...(zy ? [{ x: q.fr, y: zy, c: '--c4', w: 2, name: zobLabel(), unit: ' dB' }] : [])], hl: [{ y: lvl - 3 }], cursor: true,
      pts: [...(cur.fL ? [{ x: cur.fL, y: lvl - 3, label: SI(cur.fL, 'Hz') }] : []), ...(cur.fH ? [{ x: cur.fH, y: lvl - 3, label: SI(cur.fH, 'Hz') }] : [])] });
  });
  if (r.isOPT && q) zobCharts(r);
  chart('cThd', cv => { const d = sigNow && sigNow.thd, cl = v => Math.min(Math.max(v, 1e-4), 100);
    plot(cv, { x: { log: true, min: PL('thdFmin', 10), max: PL('thdFmax', 250), label: 'frequency (Hz)', cname: 'f', cfmt: v => SI(v, 'Hz') }, y: { log: true, min: PL('thdYmin', 1e-4), max: PL('thdYmax', 100), label: 'THD (%)' }, cursor: true,
      series: [{ x: q.tf, y: q.tFull.map(cl), c: '--c2', w: 1.4, dash: 1, name: 'Full power', fmt: v => fx(v, 3) + ' %' }, ...(d ? [{ x: d.f, y: d.y.map(cl), c: '--acc', w: 2.6, name: 'This drive', fmt: v => fx(v, 3) + ' %' }] : [])],
      vl: [{ x: sigNow ? sigNow.f : S.el.f }] }); });
  chart('cRac', cv => {
    const rv = racView(), F0 = PL('racFmin', 100), F1 = PL('racFmax', 1e5), i0 = Math.max(0, q.fr.findIndex(f => f >= F0)), i1 = q.fr.findIndex(f => f > F1 * 1.0001), j = i1 < 0 ? q.fr.length : i1;
    const a0 = rv.xlog ? i0 : 0, fr = q.fr.slice(a0, j), rp = q.rp.slice(a0, j), rs = q.rs.slice(a0, j), top = Math.max(...rp, ...rs);
    plot(cv, { x: rv.xlog ? { log: true, min: F0, max: F1, label: 'frequency (Hz)', cname: 'f', cfmt: v => SI(v, 'Hz') } : { min: 0, max: F1, label: 'frequency (Hz)', cname: 'f', cfmt: v => SI(v, 'Hz') },
      y: rv.ylog ? { log: true, min: 1, max: Math.max(2, top * 1.2), label: 'R ac / R dc' } : { min: 0.9, max: Math.max(1.2, top * 1.08), label: 'R ac / R dc' }, cursor: true,
      series: [{ x: fr, y: rp, c: '--acc', name: 'Primary side', fmt: v => fx(v, 3) + ' ×' }, { x: fr, y: rs, c: '--c2', name: 'Load winding', fmt: v => fx(v, 3) + ' ×' }] }); });
}

// ---------- tube stage UI ----------
const tubeBand = $('#tubeBand');
let tubeRes = null, tubeImg = null, imgKey = null, calMode = 0, calPts = [], plateMap = null, imgRect = null, dragQ = false;
const IMGK = 'txdesign-img-';
function tubeOn() { return S.app === 'OPT' && !!S.tube && S.tube.on; }
function ensureTube() {
  if (S.app !== 'OPT') return; if (!S.tube) S.tube = tubeDefault(S.topo);
  const t = S.tube; if (!(t.Vg2ref > 0)) t.Vg2ref = 250; if (!(t.gstep >= 0)) t.gstep = 0;
  if (!(t.vpk >= 0) && t.vpp >= 0) { t.vpk = +(t.vpp / 2).toFixed(2); delete t.vpp; }
  if (!t.lin) t.lin = { on: false, form: 'thev', method: 'secant', auto: true, srow: 'own' };
  else if (!t.lin.srow) t.lin.srow = t.lin.on || isFinite(parseFloat(t.lin.gm)) ? 'beta' : 'own';   // saved before the screen row had its own partials
  // bias part and input network (values in the units the fields show: Ω, kΩ, µF, pF; '' = automatic)
  const d0 = { bmode: 'fixed', Rk: '', Ck: 100, kshare: 'shared', Vz: '', rz: 5, Cz: 0, Prate: 5, Rd: 10, Cc: 0.1, Rg: 100, Rgs: 1000, Cin: '', Cga: '', RgMax: '' };
  Object.keys(d0).forEach(k => { if (t[k] == null) t[k] = d0[k]; });
  if (!t.tab) t.tab = 'conn';
  if (typeof ensureDrv === 'function') { ensureDrv(); ensurePre(); }
  if (!t.curvesV2) { t.curves = t.curves === 'conn' ? 'conn' : 'vs'; t.curvesV2 = true; }
  if (t.fit && +t.fit.vg2 > 0 && !t.vg2Linked) { t.Vg2ref = +t.fit.vg2; t.vg2Linked = true; }
}
function loadImg() {
  if (imgKey === key) return; imgKey = key; tubeImg = null;
  try { const d = localStorage.getItem(IMGK + key); if (d) { const im = new Image(); im.onload = () => { tubeImg = im; drawPlate(); }; im.src = d; } } catch (e) {}
}
// how the screens are fed: fixed supply (pentode), ultralinear tap (DC from B+), a separate screen winding with its own supply, or triode-connected
const G2MODES = [['pent', 'Fixed screen supply (pentode / beam tetrode)'], ['ul', 'Ultralinear tap on the primary (screen DC from B+)'], ['wind', 'Separate screen winding with its own supply'], ['tri', 'Triode-connected (screen to plate)']];
function g2Mode(t) { if (!t.g2mode) { const x = +t.x || 0; t.g2mode = x >= 0.995 ? 'tri' : x > 0.005 ? (t.sameVs !== false ? 'ul' : 'wind') : 'pent'; } return t.g2mode; }
// the tube's own model, or that model refitted to another family (Koren, Ayumi, Child–Langmuir), kept with the design
const CONV_FAMS = [['koren', 'Koren'], ['ayumi', 'Ayumi'], ['cl', 'Child–Langmuir']];
function effModel(t) {
  const own = famOf(t.model), sel = t.famSel;
  if (!sel || sel === 'own' || sel === own) return t.model;
  const src = JSON.stringify(t.model);
  if (!t.conv || t.conv.fam !== sel || t.conv.src !== src) {
    const at = t.convAt || { Vmax: +t.axV || 600, Vs: TUBE.isTri(t.model) ? 0 : (t.sameVs ? t.Vb : t.Vs) || t.Vb, Imax: +t.axI || 0.3 };
    const c = TUBE.convertModel(t.model, sel, at); if (c.err) return t.model;
    t.conv = { fam: sel, src, M: c.M, rms: c.rms, max: c.max, at };
  }
  return { ...t.conv.M, ...Object.fromEntries(TUBE.LIMIT_KEYS.filter(k => t.model[k] > 0).map(k => [k, t.model[k]])), Pa: t.model.Pa, Pg2: t.model.Pg2, Vh: t.model.Vh, Ih: t.model.Ih, ...(t.model.notice ? { notice: t.model.notice } : {}), name: (t.model.name || '') + ' (' + (CONV_FAMS.find(q => q[0] === sel) || [0, sel])[1] + ' fit)' };
}
function tubeParamsFull(st = S) {
  const S = st, t = S.tube, pp = S.topo === 'PP', tri = TUBE.isTri(t.model), cd = t.conn === 'cd' && !pp;
  const Raa = t.loadMode === 'Vpmax' ? Math.max(50, (pp ? 2 : 1) * (t.Vpmax - t.Vb) / Math.max(t.Iq, 1e-4)) : t.Raa;
  const md = g2Mode(t), Vs = tri ? 0 : md === 'ul' || md === 'tri' || t.sameVs ? t.Vb : t.Vs, x = tri || md === 'pent' ? 0 : md === 'tri' ? 1 : t.x;
  // cathode-driven: no cathode winding on the output transformer and no cathode bias part (the cathode returns through R_is)
  const bm = cd ? 'fixed' : t.bmode || 'fixed';
  return { model: effModel(t), topo: S.topo, Vb: t.Vb, Vs, Iq: t.Iq, Raa, x, scrCu: !tri && (md === 'ul' || md === 'tri'), c: cd ? 0 : t.c, drive: t.drive ?? 1, vpk: t.vpk, vfull: t.vmax >= 0 ? t.vmax : null,
    bmode: bm, Rk: bm === 'cath' && +t.Rk > 0 ? +t.Rk : null, Vz: bm === 'zener' && +t.Vz > 0 ? +t.Vz : null, kshare: t.kshare };
}
// linearized tube: μ (or g_m) and r_p with an offset, an optional knee line through the origin; extracted from the full model at Q or typed
const LIN_KEYS = ['gm', 'rp', 'mus', 'Vco', 'Rk', 'k2', 'V2r'], LIN_SCR = ['gms', 'gsp', 'gss', 'Vcs'];
let linMemo = '';
const linOwn = (L, tri) => !tri && L.srow === 'own';   // designs saved without the choice keep constant β
// the tube model the stored values describe
function linFrom(L, M, tri) {
  const own = linOwn(L, tri);
  return { type: 'lin', tri, gm: +L.gm, rp: +L.rp, mu: L.gm * L.rp, mus: +L.mus, Vco: +L.Vco, Rk: +L.Rk, k2: +L.k2, V2r: +L.V2r,
    ...(tri ? {} : { srow: own ? 'own' : 'beta' }), ...(own ? { gms: +L.gms, gsp: +L.gsp, gss: +L.gss, Vcs: +L.Vcs } : {}), Pa: M.Pa, Pg2: M.Pg2 };
}
function linModel() {
  const t = S.tube, L = t.lin, P = tubeParamsFull(), tri = TUBE.isTri(t.model);
  const need = !LIN_KEYS.every(k => isFinite(+L[k])) || L.tri !== tri, needS = linOwn(L, tri) && !LIN_SCR.every(k => isFinite(parseFloat(L[k])));
  if (L.auto || need || needS) {
    const key = JSON.stringify([P.model, P.topo, P.Vb, P.Vs, P.Iq, P.Raa, P.x, P.c, L.method, L.srow, P.bmode, P.Rk, P.Vz, P.kshare]);
    if (key !== linMemo || need || needS) { try { const X = TUBE.extractLin(P, L.method || 'secant', L.srow || 'beta'); if (L.auto || need) LIN_KEYS.forEach(k => L[k] = X[k]); if (linOwn(L, tri)) LIN_SCR.forEach(k => L[k] = X[k]); L.tri = tri; linMemo = key; } catch (e) { console.error(e); } }
  }
  return linFrom(L, t.model, tri);
}
// fields of the linear model, in SI units: stored values and the ones derived from them
function linGet(L, k) {
  const gps = L.gm / L.mus;
  return k === 'mu' ? L.gm * L.rp : k === 'gps' ? gps : k === 'mups' ? gps * L.rp : k === 'rs' ? 1 / L.gss : k === 'musg' ? L.gms / L.gss : k === 'musp' ? L.gsp / L.gss : k === 'gmV' ? +L.gm : +L[k];
}
// typing one value keeps the others of the form shown: conductances in the current-source form, the μ's in the voltage-source form
function linSet(L, k, v, own) {
  const thev = L.form !== 'nort', gps = L.gm / L.mus, setGps = g => { L.mus = L.gm / Math.max(g, L.gm * 1e-12); };
  if (['mu', 'gm', 'rp', 'rs'].includes(k) && !(v > 0)) return false;
  if (own && ['gps', 'mups', 'gms', 'musg'].includes(k) && !(v >= 0)) return false;
  if (k === 'mu') { L.gm = v / L.rp; if (own) setGps(gps); }
  else if (k === 'gm') { L.gm = v; if (own) setGps(gps); }
  else if (k === 'rp') { const mu = L.gm * L.rp; L.rp = v; if (thev) L.gm = mu / v; }
  else if (k === 'gps') setGps(v);
  else if (k === 'mups') setGps(v / L.rp);
  else if (k === 'rs') { const a = L.gms / L.gss, b = L.gsp / L.gss; L.gss = 1 / v; if (thev) { L.gms = a * L.gss; L.gsp = b * L.gss; } }
  else if (k === 'musg') L.gms = v * L.gss;
  else if (k === 'musp') L.gsp = v * L.gss;
  else L[k] = v;
  return true;
}
const linShow = (L, k, sc, d) => { const v = linGet(L, k) / sc; return isFinite(v) ? +v.toPrecision(d) : ''; };
function tubeParams() { const P = tubeParamsFull(), L = S.tube.lin; return L && L.on ? { ...P, model: linModel() } : P; }
// datasheet values for the built-in tubes: input capacitance g1 to all but the plate, g1–plate capacitance (pF), and the
// largest grid-circuit resistance (kΩ) with fixed and with cathode bias. Typical published values: check your own datasheet.
// voltage and current maximums live in TUBE.limitsFor
const TUBE_DATA = [[/^(EL34|6CA7)/i, 15.2, 1.1, 500, 700], [/^6L6/i, 10, 0.6, 100, 500], [/^6V6/i, 9, 0.7, 100, 500], [/^KT88/i, 16, 1.2, 220, 470], [/^6550/i, 14, 0.85, 50, 250], [/^300B/i, 9, 15, 50, 250], [/^2A3/i, 7.5, 16.5, 50, 500]];
function tubeData(t) { const nm = (t.model && t.model.name) || ''; const r = TUBE_DATA.find(([re]) => re.test(nm)); return r ? { Cin: r[1], Cga: r[2], RgF: r[3], RgK: r[4] } : null; }
const numOr = (v, d) => v !== '' && v != null && isFinite(+v) && +v >= 0 ? +v : d;
function stageVals(t) {
  const d = tubeData(t), fixed = (t.bmode || 'fixed') === 'fixed';
  return { d, Cin: numOr(t.Cin, d ? d.Cin : null), Cga: numOr(t.Cga, d ? d.Cga : null), RgMax: numOr(t.RgMax, d ? (fixed ? d.RgF : d.RgK) : null) };
}
// the small-signal network around the stage: driver, coupling, grid leak, stopper, Miller input capacitance, cathode part
function stageNet(r) {
  const t = S.tube, P = r.P, v = stageVals(t), A = Math.abs(r.ss.gain), pp = P.topo === 'PP', bm = (r.bp && r.bp.bm) || 'fixed';
  const CinM = ((v.Cin || 0) + (v.Cga || 0) * (1 + A)) * 1e-12;
  const k = bm === 'fixed' ? { bm } : { bm, Rk: r.bp.Rk || 0, C: (bm === 'zener' ? +t.Cz : +t.Ck) * 1e-6, rz: +t.rz || 0, shared: pp && t.kshare !== 'each', np: pp ? 2 : 1, mu: r.ss.gf / Math.max(r.ss.G, 1e-12), kk: r.bp.kk || 1 };
  const zd = drvOn() ? drvZout() : null;
  return { ...k, Rd: zd != null ? zd : numOr(t.Rd, 0) * 1e3, RdFromDrv: zd != null, Cc: numOr(t.Cc, 0) * 1e-6, Rg: numOr(t.Rg, 0) * 1e3, Rgs: numOr(t.Rgs, 0), Cin: CinM, CinM, A, v, Rsrc: r.ss.Rsrc, RL: P.Raa };
}
const RESP_FR = Array.from({ length: 261 }, (_, i) => Math.pow(10, 6.3 * i / 260));
function cross3(fr, mag) {
  const i1k = fr.findIndex(f => f >= 1000), th = mag[i1k] - 3;
  const go = dir => { for (let i = i1k; i >= 0 && i < fr.length; i += dir) if (mag[i] < th) { const j = i - dir, u = (th - mag[j]) / (mag[i] - mag[j]); return Math.pow(10, Math.log10(fr[j]) + u * (Math.log10(fr[i]) - Math.log10(fr[j]))); } return null; };
  return { fL: go(-1), fH: go(1), peak: Math.max(...mag.slice(i1k)) - mag[i1k] };
}
function stageCurve(r, fr = RESP_FR) {
  const o = stageNet(r), dr = drvOn() ? drvRun() : null;
  // the stages ahead of the output stage: driver, and the preamp with its coupling into the driver
  const cm = (a, b) => ({ r: a.r * b.r - a.i * b.i, i: a.r * b.i + a.i * b.r });
  let Hd = dr ? TUBE.drvResp(dr.D, dr, fr) : null;
  if (dr && dr.pre) { const Hp = TUBE.preResp(dr.pre.D, dr.pre, fr); Hd = Hd.map((h, i) => cm(h, Hp[i])); }
  const H0 = TUBE.stageResp(o, fr), H = Hd ? H0.map((h, i) => ({ r: h.r * Hd[i].r - h.i * Hd[i].i, i: h.r * Hd[i].i + h.i * Hd[i].r })) : H0, i1k = fr.findIndex(f => f >= 1000), m0 = 20 * Math.log10(Math.hypot(H[i1k].r, H[i1k].i));
  const mag = H.map(h => 20 * Math.log10(Math.max(1e-30, Math.hypot(h.r, h.i))) - m0), ph = H.map(h => Math.atan2(h.i, h.r) * 180 / Math.PI);
  const Hi = fr.map((f, i) => { const h = TUBE.inputNet(o, f); return Hd ? { r: h.r * Hd[i].r - h.i * Hd[i].i, i: h.r * Hd[i].i + h.i * Hd[i].r } : h; }), m1 = 20 * Math.log10(Math.hypot(Hi[i1k].r, Hi[i1k].i));
  return { fr, mag, ph, inMag: Hi.map(h => 20 * Math.log10(Math.max(1e-30, Math.hypot(h.r, h.i))) - m1), inPh: Hi.map(h => Math.atan2(h.i, h.r) * 180 / Math.PI), ...cross3(fr, mag), o };
}
// the three responses on the transformer's frequency grid, each relative to its 1 kHz level. Combined: the transformer driven
// through the cathode network's source impedance (coupled, when the stage feeds the transformer) times the input network.
function respParts(q) {
  if (!q) return null; const i1k = q.fr.findIndex(f => f >= 1000), rel = a => a.map(v => v - a[i1k]), wrap = a => a.map(v => ((v + 540) % 360) - 180);
  const tx = { mag: rel(q.mag), ph: q.ph, fL: q.fL, fH: q.fH };
  if (!tubeOn() || !tubeRes || isCd()) return { tx };   // the cathode-driven stage has no grid network model yet: the transformer alone
  const sc = stageCurve(tubeRes, q.fr), coupled = !!(q.magX && S.tube.link);
  const base = coupled ? rel(q.magX) : tx.mag, bph = coupled ? q.phX : q.ph, m = base.map((v, i) => v + (coupled ? sc.inMag[i] : sc.mag[i]));
  const all = { mag: rel(m), ph: wrap(bph.map((v, i) => v + (coupled ? sc.inPh[i] : sc.ph[i]))) };
  return { tx, st: { mag: sc.mag, ph: sc.ph, fL: sc.fL, fH: sc.fH }, all: { ...all, ...cross3(q.fr, all.mag) }, coupled };
}
function respView() { const v = S.respView; return ['tx', 'st', 'all'].includes(v) ? v : 'all'; }
function runTube() {
  if (!tubeOn()) { tubeRes = null; return null; }
  let P = tubeParams();
  try { tubeRes = { ...TUBE.run(P), P, key }; } catch (e) { console.error(e); tubeRes = null; }
  // the maximum drive: older designs used the grid-current onset as full drive; a maximum held at the onset follows it when B+, I_q, the load, V_s or the windings change
  const tt_ = S.tube;
  if (tubeRes && (!(tt_.vmax >= 0) || (tt_.snap && tt_.atOnset && Math.abs(tt_.vmax - tubeRes.Vmax) > 0.005))) {
    const first = !(tt_.vmax >= 0); tt_.vmax = +tubeRes.Vmax.toFixed(2); if (first) { tt_.vmax = Math.max(tt_.vmax, +(+tt_.vpk || 0).toFixed(2)); tt_.atOnset = tt_.vmax === +tubeRes.Vmax.toFixed(2); tt_.snap = tt_.atOnset; }
    if (tt_.vpk > tt_.vmax) tt_.vpk = tt_.vmax;
    P = { ...P, vfull: tt_.vmax, vpk: tt_.vpk };
    try { tubeRes = { ...TUBE.run(P), P, key }; } catch (e) { console.error(e); }
  }
  if (tubeRes && (!(S.tube.axV > 0) || !(S.tube.axI > 0))) { const a = autoAxes(); S.tube.axV = a.V; S.tube.axI = a.I; ['axV', 'axI'].forEach(k => { const n = document.getElementById('ts_' + k), m = document.getElementById('tn_' + k), d = sliders().find(q => q[0] === k); if (d) { const v = S.tube[k] / d[5]; if (n) n.value = v; if (m) m.value = +v.toPrecision(5); } }); }
  if (tubeRes && !(S.tube.vpk >= 0)) S.tube.vpk = +tubeRes.Vd.toFixed(2);
  return tubeRes;
}
// the output stage as the transformer sees it (task 006). Grid-driven: the tube stage's own run, unchanged. Cathode-driven:
// the composite at its maximum drive: P_o there, R'_L, Z_o as the source, the output tube's idle and plate currents. The copper
// share inside the cathode feedback is not modelled (phi = 1). null when the composite cannot be solved.
const isCd = () => !!S.tube && S.tube.conn === 'cd' && S.topo !== 'PP';
let soMemo = { L: null, tr: null, o: null };
function stageOut() {
  if (!tubeRes || !isCd()) return tubeRes;
  const L = typeof kdLarge === 'function' ? kdLarge() : null; if (!L) return null;
  if (soMemo.L === L.Lmax && soMemo.tr === tubeRes) return soMemo.o;
  const X = L.Lmax, R = L.r, D = L.D, N = X.ip.length, m = X.ip_.mean, ac = Math.sqrt(X.ip.reduce((p, i) => p + (i - m) * (i - m), 0) / N);
  const pl = { dc: m, ac }, Zo = R.ss.Zo;
  // a pentode or tetrode output: plate and screen currents apart, as the grid-driven stage gives them to the windings
  const acDc = a => { const q = a.reduce((p, i) => p + i, 0) / N; return { dc: q, ac: Math.sqrt(a.reduce((p, i) => p + (i - q) * (i - q), 0) / N) }; };
  const wind = X.scr ? { plate: pl, screen: acDc(X.ig2), screenPart: acDc(X.ip.map((i, k) => i + X.ig2[k])), cath: { dc: 0, ac: 0 } } : { plate: pl, screen: { dc: 0, ac: 0 }, screenPart: pl, cath: { dc: 0, ac: 0 } };
  const o = { ...tubeRes, cd: true, P1max: X.Po, P: { ...tubeRes.P, Raa: D.out.RL, c: 0 }, ss: { ...tubeRes.ss, Rsrc: Zo, phi: 1 }, ssP: { ...tubeRes.ssP, Rsrc: Zo, phi: 1 },
    Iq: R.o.I, Idc: R.o.I, condMax: 360 * X.ip.filter(i => i > 1e-6).length / N, Vmax: L.vmax, Vf: L.vmax,
    wind, phiNote: 'copper share inside the cathode feedback not modelled' };
  soMemo = { L: X, tr: tubeRes, o }; return o;
}
function linkTube() {
  if (!tubeRes || !S.tube.link) return;
  const r = stageOut(), el = S.el; if (!r) return;
  el.Raa = Math.round(r.P.Raa); el.P = +r.P1max.toPrecision(4); el.Rsrc = Math.round(r.ss.Rsrc); el.cuK = r.ss.phi != null ? +r.ss.phi.toFixed(4) : 1; el.Idc = +(r.Iq ?? r.P.Iq).toFixed(4); el.ppClass = r.condMax < 300 ? 'B' : 'A';
  ['P', 'Raa', 'Rsrc', 'Idc', 'ppClass'].forEach(k => { const n = document.getElementById('f_el_' + k); if (n) n.value = el[k]; });
  if (r.cd) { el.kSrc = null; return; }
  try { const o = stageNet(r); el.kSrc = o.bm !== 'fixed' && !o.shared ? { bm: o.bm, Rk: o.Rk, C: o.C, rz: o.rz, np: o.np, mu: o.mu, kk: o.kk } : null; } catch (e) { el.kSrc = null; }
}
const onsetPk = () => tubeRes ? tubeRes.Vmax : null;
const vmaxHi = () => tubeRes ? Math.max(5, Math.ceil(3 * tubeRes.Vmax), Math.ceil(+S.tube.vmax || 0)) : 100;   // range of the maximum-drive slider
const vpkMax = () => S.tube && S.tube.vmax >= 0 ? Math.max(0.05, S.tube.vmax) : tubeRes ? Math.max(5, Math.ceil(1.5 * tubeRes.Vmax)) : 100;   // the drive level runs from 0 to the maximum
function snapVmax(v) { const o = onsetPk(); if (S.tube.snap && o != null && Math.abs(v - o) < 0.025 * vmaxHi()) return +o.toFixed(2); return v; }
function onsetUI(prefix) {
  const o = onsetPk(); return `<datalist id="${prefix}Onset">${o != null ? `<option value="${o.toFixed(2)}"></option>` : ''}</datalist>`;
}
function syncDrive(src) {
  // one drive value: the tube-stage slider and the signal sliders of the B–H and magnetizing cards
  const t = S.tube; if (!t || !(t.vpk >= 0)) return; const v = t.vpk, o = onsetPk(), mx = vpkMax();
  ['ts_vpk', 'tn_vpk'].forEach(id => { const n = document.getElementById(id); if (n && n !== src) { n.value = +v.toFixed(2); if (n.type === 'range') n.max = mx; } });
  ['ts_vmax', 'tn_vmax'].forEach(id => { const n = document.getElementById(id); if (n && n !== src) { n.value = +(+t.vmax).toFixed(2); if (n.type === 'range') n.max = vmaxHi(); } });
  if (sigMode() === 'grid') document.querySelectorAll('[data-sig="a"]').forEach(n => { if (n !== src) { n.max = mx; n.value = v; } });
  { const b = document.getElementById('tSnap'); if (b && b.getAttribute('aria-pressed') !== String(!!t.snap)) { b.setAttribute('aria-pressed', String(!!t.snap)); b.style.cssText = t.snap ? 'background:var(--ink);color:var(--bg)' : ''; } }
  const vm = +t.vmax, dB = a => a > 0 && o > 0 ? 20 * Math.log10(a / o) : NaN;
  document.querySelectorAll('[data-onset]').forEach(n => n.textContent = o == null ? '' : `bias ${fx(tubeRes.bias - (tubeRes.Vk || 0), 1)} V · grid-current onset ${fx(o, 1)} V pk · maximum ${Math.abs(vm - o) < 0.006 ? 'at the onset' : `${fx(Math.abs(dB(vm)), 1)} dB ${vm > o ? 'past it (class A2)' : 'below it'}`} · this drive ${v > 0 ? `${fx(20 * Math.log10(v / Math.max(vm, 1e-9)), 1)} dB re maximum` : 'none'}`);
  document.querySelectorAll('datalist[id$="Onset"] option').forEach(n => { if (o != null) n.value = o.toFixed(2); });
}
function setDrive(v, src) {
  S.tube.vpk = Math.min(vpkMax(), Math.max(0, v));
  onFrame('drive', () => { runTube(); updateTubeView(); syncDrive(src); if (typeof sigUpdateNow === 'function') sigUpdateNow(); save(); });
}
// the maximum drive sets everything the transformer and the diagnostics see; the level is clamped under it
function setDriveMax(v, src) {
  const t = S.tube; t.vmax = Math.min(vmaxHi(), Math.max(0, snapVmax(v)));
  { const o = onsetPk(); t.atOnset = !!t.snap && o != null && Math.abs(t.vmax - +o.toFixed(2)) < 0.006; if (!t.atOnset) t.snap = false; const b = document.getElementById('tSnap'); if (b) { b.setAttribute('aria-pressed', String(!!t.snap)); b.style.cssText = t.snap ? 'background:var(--ink);color:var(--bg)' : ''; } }
  if (t.vpk > t.vmax) t.vpk = t.vmax;
  onFrame('drivemax', () => { runTube(); linkTube(); updateTubeView(); syncDrive(src); if (typeof sigUpdateNow === 'function') sigUpdateNow(); schedule(); save(); });
}
function sliders() { return sliders0().map(slR('tube.')); }
function sliders0() {
  const t = S.tube, pp = S.topo === 'PP', tri = TUBE.isTri(t.model);
  return [['Vb', pp ? 'B+ at the centre tap = V_q' : 'B+ = V_q', 100, 900, 5, 1, 'V'],
    ['Iq', 'Idle plate current I_q, per tube', 1, 300, 1, 1e-3, 'mA'],
    t.loadMode === 'Vpmax' ? ['Vpmax', 'Class-A cutoff V_p,max', 100, 2000, 5, 1, 'V'] : ['Raa', pp ? 'Plate-to-plate load Z_aa' : 'Plate load Z_a', 300, 40000, 25, 1, 'Ω'],
    ['vmax', 'Maximum drive: the design point' + (S.tube.c > 0 ? ' (grid to ground)' : ' (per grid)'), 0, vmaxHi(), 0.05, 1, 'V pk'],
    ['vpk', 'Drive level, 0 to the maximum', 0, vpkMax(), 0.05, 1, 'V pk'],
    ...(tri || t.sameVs || !['pent', 'wind'].includes(g2Mode(t)) ? [] : [['Vs', 'Screen supply V_s', 50, 900, 5, 1, 'V']]),
    ...(tri || !['ul', 'wind'].includes(g2Mode(t)) ? [] : [g2Mode(t) === 'ul' ? ['x', 'Screen tap x, from B+ along the ' + (pp ? 'half ' : '') + 'primary', 0, 100, 1, 0.01, '%'] : ['x', 'Screen winding ratio x = N_g2 / N_' + (pp ? 'half-primary' : 'primary'), 0, 150, 1, 0.01, '%']]),
    ['c', 'Cathode winding c, of the ' + (pp ? 'half ' : '') + 'primary', 0, 60, 1, 0.01, '%'],
    ['axV', 'Plate-voltage axis', 100, 2000, 10, 1, 'V'], ['axI', 'Current axis', 10, 1500, 5, 1e-3, 'mA']];
}
const isAx = k => k === 'axV' || k === 'axI';
function tubeOptsHTML(t) {
  const libL = libAll(), libHit = libL.some(e => 'lib:' + e.id === t.key);
  return `<optgroup label="Presets">` + Object.entries(TUBE.PRESETS).map(([k, m]) => `<option value="${k}" ${t.key === k ? 'selected' : ''}>${m.name}</option>`).join('') + `</optgroup>` +
    (libL.length ? `<optgroup label="Your library">` + libL.map(e => `<option value="lib:${esc(e.id)}" ${t.key === 'lib:' + e.id ? 'selected' : ''}>${esc(e.name)}${(() => { const fn = e.fam && e.fam !== 'koren' ? labName(e.fam) : (FAM_NAME[e.family] || e.family); return e.name.includes(fn) ? '' : ' · ' + esc(fn); })()}</option>`).join('') + `</optgroup>` : '') +
    `<option value="custom" ${t.key === 'custom' || (String(t.key).startsWith('lib:') && !libHit) ? 'selected' : ''}>${t.key === 'custom' ? TR('Custom (edited)') : TR('Custom:') + ' ' + esc(t.model.name || TR('edited'))}</option>`;
}
function renderTube() {
  ensureTube();
  if (S.app !== 'OPT') { tubeBand.hidden = true; return; }
  tubeBand.hidden = false; loadImg();
  const t = S.tube, pp = S.topo === 'PP', tri = TUBE.isTri(t.model);
  const tab0 = ['conn', 'op', 'pre', 'drv', 'gain', 'fit', 'lib', 'ana'].includes(t.tab) ? t.tab : 'conn';
  // test layout (set only by the automated checks): Connection, Load line and Analysis rendered together
  let ALL = false; try { ALL = localStorage.getItem('txdesign-test-alltabs') === '1' && ['conn', 'op', 'ana'].includes(tab0); } catch (e) {}
  const tab = ALL ? 'op' : tab0;
  tubeBand.dataset.cid = 'band-tube'; tubeBand.classList.toggle('closed', isClosed('band-tube'));
  const head = `<div class="thead">${bandHead('band-tube', 'Tube stage')}${t.on ? `<div class="seg ttabs" role="group" aria-label="Tube stage views" style="flex-wrap:wrap"><button data-ttab="conn" aria-pressed="${tab === 'conn'}">Connection</button><button data-ttab="op" aria-pressed="${tab === 'op'}">Load line and quiescent point</button><button data-ttab="pre" aria-pressed="${tab === 'pre'}">Preamp</button><button data-ttab="drv" aria-pressed="${tab === 'drv'}">Voltage driver</button><button data-ttab="gain" aria-pressed="${tab === 'gain'}">Voltage gain</button><button data-ttab="fit" aria-pressed="${tab === 'fit'}">Interpolation lab</button><button data-ttab="lib" aria-pressed="${tab === 'lib'}">Tube library (${libAll().length})</button><button data-ttab="ana" aria-pressed="${tab === 'ana'}">Analysis</button></div>` : ''}<label class="chk"><input type="checkbox" id="tOn" ${t.on ? 'checked' : ''}> Use a tube stage</label></div>`;
  if (!t.on) { tubeBand.innerHTML = head; return; }
  if (tab === 'fit') { tubeBand.innerHTML = head + fitHTML(); fitMount(); return; }
  if (tab === 'lib') { tubeBand.innerHTML = head + `<div id="libBox" style="padding:0 14px 14px">${libHTML()}</div>`; return; }
  if (tab === 'conn') { tubeBand.innerHTML = head + `<div class="tgrid sgrid"><div id="schemCtl">${schemCtlHTML()}</div><div id="schemFig">${schemFigHTML()}</div></div>`; tubeBand.dataset.skey = schemKey(); return; }
  if (tab === 'ana') { tubeBand.innerHTML = head + `<div class="tgrid tgop"><div class="tread" id="tRead"></div></div>`; if (tubeRes) updateTubeView(); return; }
  if (tab === 'pre') { ensureDrv(); ensurePre(); tubeBand.innerHTML = head + preTabHTML(); drawPre(); return; }
  if (tab === 'drv') { ensureDrv(); tubeBand.innerHTML = head + drvTabHTML(); drawDrv(); return; }
  if (tab === 'gain') { ensureDrv(); tubeBand.innerHTML = head + `<div id="gainBox">${gainHTML()}</div>`; return; }
  // cathode-driven: the Load line card is the composite's (output tube, drive tube, interaction)
  if (tab === 'op' && isCd()) { ensureDrv(); ensureCd(); tubeBand.innerHTML = head + `<div id="cdOp">${cdOpHTML()}</div>`; if (ALL) { tubeBand.insertAdjacentHTML('beforeend', `<div class="tgrid sgrid"><div id="schemCtl">${schemCtlHTML()}</div><div id="schemFig">${schemFigHTML()}</div></div><div class="tgrid tgop"><div class="tread" id="tRead"></div></div>`); tubeBand.dataset.skey = schemKey(); } cdDraw(); if (tubeRes) updateTubeView(); return; }
  const pOpts = tubeOptsHTML(t);
  if ((!(t.axV > 0) || !(t.axI > 0)) && tubeRes && tubeRes.key === key) { const a = autoAxes(); t.axV = a.V; t.axI = a.I; }
  const slHTML = list => list.map(([k, l, mn, mx, st, sc, u]) => { const v = (t[k] ?? 0) / sc; return `<div class="sl"><label for="ts_${k}">${l}</label><div class="slr"><input type="range" id="ts_${k}" data-tk="${k}" data-sc="${sc}" min="${mn}" max="${mx}" step="${st}" value="${v}" ${k === 'vmax' ? 'list="tOnset"' : ''}><input class="sv" id="tn_${k}" data-tk="${k}" data-sc="${sc}" inputmode="decimal" autocomplete="off" value="${+v.toPrecision(5)}" aria-label="${l} (${u})"><span class="svu">${u}</span></div>${k === 'vmax' ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px"><button class="btn" id="tSnap" aria-pressed="${!!t.snap}" style="${t.snap ? 'background:var(--ink);color:var(--bg)' : ''}" title="When on, the maximum snaps to the grid-current onset and follows it as the operating point changes">Hold maximum at grid-current onset</button></div>${onsetUI('t')}` : ''}${k === 'vpk' ? '<p class="note" data-onset style="margin:4px 0 0"></p>' : ''}</div>`; }).join('');
  const slK = (...ks) => slHTML(sliders().filter(q => ks.includes(q[0])));
  const mp = (k, l) => `<label>${l}<input data-tm="${k}" inputmode="decimal" autocomplete="off" value="${t.model[k]}"></label>`;
  const tt = (k, l, sc = 1) => `<label>${l}<input data-tt="${k}" data-sc="${sc}" inputmode="decimal" autocomplete="off" value="${+(t[k] / sc).toPrecision(6)}"></label>`;
  const cal = t.img && t.img.cal;
  tubeBand.innerHTML = head + `<div class="tgrid tgop"><div class="ttop"><div class="tctl">
    <p class="note" style="margin:0 0 8px">${esc(TR(M_NAME({ model: t.model }) || ''))} · ${TR(pp ? 'push-pull' : 'single-ended')} · ${TR(BIAS_NAME[t.bmode || 'fixed'])}. ${TR('Tube, connection and bias are set in the Connection tab.')}</p>
    <h4 class="fgrp" style="margin-top:0">Supply and idle</h4>
    ${slK('Vb', 'Iq')}
    ${(t.bmode || 'fixed') !== 'fixed' && ((t.bmode === 'cath' && +t.Rk > 0) || (t.bmode === 'zener' && +t.Vz > 0)) ? `<p class="note" style="margin:-2px 0 8px">${TR(t.bmode === 'cath' ? 'The idle current follows the R_k you set; moving I_q here makes it the target again and R_k follows.' : 'The idle current follows the V_z you set; moving I_q here makes it the target again and V_z follows.')}</p>` : ''}
    ${slK('Vs')}
    <h4 class="fgrp">Load</h4>
    <label class="blk">Load set by<select id="tLoad"><option value="Raa" ${t.loadMode === 'Raa' ? 'selected' : ''}>${pp ? 'Z_aa' : 'Z_a'} directly</option><option value="Vpmax" ${t.loadMode === 'Vpmax' ? 'selected' : ''}>V_p,max (class-A cutoff point)</option></select></label>
    ${slK('Raa', 'Vpmax')}
    <h4 class="fgrp">Drive</h4>
    ${slK('vmax', 'vpk')}
    <h4 class="fgrp">Output transformer</h4>
    <label class="chk" style="margin:0 0 6px"><input type="checkbox" id="tLink" ${t.link ? 'checked' : ''}> Feed the transformer specification live (power, load, DC, source R)</label>
    <div style="padding-top:4px"><button class="btn pri" id="tApply">Rebuild the windings from this stage</button></div>
    <p class="note" id="tApplyMsg">One-off: splits the primary at an ultralinear tap, or adds separate screen windings, adds cathode windings, and copies each winding's AC and DC current. It replaces the windings table.</p>
    <h4 class="fgrp">Plot</h4>
    <label class="blk">Curves drawn<select id="tCurves">${tri ? '' : `<option value="vs" ${t.curves === 'vs' ? 'selected' : ''}>Static curves at your screen supply V_s</option>`}<option value="sheet" ${t.curves === 'sheet' || (tri && t.curves === 'vs') ? 'selected' : ''}>${tri ? 'Static plate curves' : 'Datasheet screen voltage (shared with the fit tab)'}</option><option value="conn" ${t.curves === 'conn' ? 'selected' : ''}>This connection: screen feed and cathode winding included</option></select></label>
    <div class="fields" style="padding:0 0 6px">${tri || t.curves !== 'sheet' ? '' : tt('Vg2ref', 'Datasheet V_g2 (V)')}${tt('gstep', 'V_g1k step (V, 0 = auto)')}</div>
    ${slK('axV', 'axI')}<button class="btn" id="tFitAx" style="margin:2px 0 6px">Fit the axes to the load line</button>
    <details ${t.img ? 'open' : ''}><summary>Datasheet curves underneath</summary><div class="fields">
      <label class="full">Image of the plate curves<input type="file" id="tImg" accept="image/*"></label>
      <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="tCal">Calibrate: click 2 points</button><button class="btn" id="tImgClr">Remove</button></div>
      ${cal ? `<label>Point 1 voltage (V)<input data-tc="V1" inputmode="decimal" value="${cal.V1}"></label><label>Point 1 current (mA)<input data-tc="I1" inputmode="decimal" value="${cal.I1}"></label><label>Point 2 voltage (V)<input data-tc="V2" inputmode="decimal" value="${cal.V2}"></label><label>Point 2 current (mA)<input data-tc="I2" inputmode="decimal" value="${cal.I2}"></label>` : ''}
      ${t.img ? `<label class="full">Image opacity <b class="num" data-pctof="tOp">${Math.round(100 * t.img.op)} %</b><input type="range" id="tOp" min="0.1" max="1" step="0.05" value="${t.img.op}"></label>` : ''}
    </div></details>

  </div>
  <div class="tplot"><div class="fig plate"><canvas id="cPlate" role="img" aria-label="Plate characteristics with load line; drag Q to move the operating point"></canvas></div>
    <div class="legend" id="tLegend"></div><p class="note" id="tMsg">Drag Q to move the operating point.</p></div>
  </div></div>`;
  if (ALL) { tubeBand.insertAdjacentHTML('beforeend', `<div class="tgrid sgrid"><div id="schemCtl">${schemCtlHTML()}</div><div id="schemFig">${schemFigHTML()}</div></div><div class="tgrid tgop"><div class="tread" id="tRead"></div></div>`); tubeBand.dataset.skey = schemKey(); }
  const cv = $('#cPlate'); charts.delete(cv);
  tro.observe(cv);
  if (tubeRes) updateTubeView();
}
const tro = new ResizeObserver(() => drawPlate());
function linSVG(form, tri) {
  // equivalent circuit: the plate port between P and K and, for a pentode, the screen port between S and K
  const st = 'stroke="currentColor" stroke-width="1.6" fill="none"', tx = (x, y, s, a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="12" fill="currentColor">${s}</text>`;
  const sb = (a, b) => `${a}<tspan dy="3" font-size="9">${b}</tspan><tspan dy="-3">&#8203;</tspan>`;
  const res = (x, y0, y1) => { let d = `M${x} ${y0} v8`; const n = 6, h = (y1 - y0 - 16) / n; for (let i = 0; i < n; i++) d += ` l${i % 2 ? -7 : 7} ${h / 2} l${i % 2 ? 7 : -7} ${h / 2}`; return `<path d="${d} v8" ${st}/>`; };
  const dot = (x, y, s, ly) => `<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/>${tx(x, ly, s)}`;
  const thev = form === 'thev', ports = tri ? [{ end: 'P', r: 'p' }] : [{ end: 'P', r: 'p', t: [['pg', 'mp', 'gk'], ['ps', 'ps', 'sk']] }, { end: 'S', r: 's', t: [['sg', 'ms', 'gk'], ['sp', 'sp', 'pk']] }];
  const term = (p, j) => { const [mu, g, v] = p.t[j]; return `${j ? '+ ' : ''}${thev ? sb('μ', mu) : sb('g', g)}·${sb('v', v)}`; }, single = thev ? `μ·${sb('v', 'gk')}` : `${sb('g', 'm')}·${sb('v', 'gk')}`;
  let body = '', last = 0;
  ports.forEach((p, n) => {
    if (thev) {
      const x0 = 20 + 180 * n, x = x0 + 50; last = x;
      body += `${dot(x0, 16, p.end, 10)}<path d="M${x0} 16 H${x}" ${st}/>${res(x, 16, 74)}<circle cx="${x}" cy="100" r="16" ${st}/>${tx(x, 96, '−')}${tx(x, 111, '+')}<path d="M${x} 74 V84 M${x} 116 V146" ${st}/>${tx(x + 22, 48, sb('r', p.r), 'start')}${tri ? tx(x + 22, 104, single, 'start') : tx(x + 22, 97, term(p, 0), 'start') + tx(x + 22, 114, term(p, 1), 'start')}`;
    } else {
      const x0 = 14 + 188 * n, xa = x0 + 26, xb = x0 + 128; last = xb;
      body += `${dot(x0, 16, p.end, 10)}<path d="M${x0} 16 H${xb} M${xa} 16 V64 M${xa} 98 V146 M${xb} 16 V40 M${xb} 122 V146" ${st}/><circle cx="${xa}" cy="81" r="16" ${st}/><path d="M${xa} 70 V92 M${xa - 6} 86 L${xa} 92 L${xa + 6} 86" ${st}/>${res(xb, 40, 122)}${tri ? tx(xa + 22, 84, single, 'start') : tx(xa + 21, 76, term(p, 0), 'start') + tx(xa + 21, 93, term(p, 1), 'start')}${tx(xb + 12, 85, sb('r', p.r), 'start')}`;
    }
  });
  const k = thev ? 20 : 14, w = tri ? (thev ? 150 : 180) : (thev ? 362 : 376);
  const label = tri ? (thev ? 'Voltage source mu times v_gk in series with r_p' : 'Current source g_m times v_gk in parallel with r_p') : (thev ? 'Plate and screen, each a voltage source with grid and cross terms in series with its resistance' : 'Plate and screen, each a current source with grid and cross terms in parallel with its resistance');
  return `<svg viewBox="0 0 ${w} 170" width="${w}" height="170" style="max-width:100%;height:auto" role="img" aria-label="${esc(TR(label))}">${body}<path d="M${k} 146 H${last}" ${st}/>${dot(k, 146, 'K', 163)}</svg>`;
}
function linUI(t, tri) {
  const L = t.lin, on = !!L.on, own = linOwn(L, tri);
  const own0 = famOf(t.model), sel = !t.famSel || t.famSel === own0 ? 'own' : t.famSel;
  const fb = (k, l) => `<button data-fam="${k}" aria-pressed="${!on && sel === k}">${l}</button>`;
  const cv = !on && sel !== 'own' && t.conv && t.conv.fam === sel ? `<p class="note" style="margin:4px 0 0">Fitted to the tube's ${esc(FAM_NAME[own0] || own0)} model over 0–${fx(t.conv.at.Vmax, 0)} V and up to ${fx(t.conv.at.Imax * 1e3, 0)} mA${t.conv.at.Vs ? `, screen ${fx(t.conv.at.Vs, 0)} V` : ''}: RMS difference ${fx(t.conv.rms * 1e3, 1)} mA, worst ${fx(t.conv.max * 1e3, 0)} mA. <button class="btn" id="tRefit">Refit at the current screen voltage and axes</button></p>` : '';
  const seg = `<div class="blk">Tube model<div class="seg" style="align-self:flex-start;flex-wrap:wrap">${fb('own', esc(FAM_NAME[own0] || own0))}${CONV_FAMS.filter(([k]) => k !== own0).map(([k, l]) => fb(k, l)).join('')}<button data-lin="lin" aria-pressed="${on}">Linear</button></div>${cv}</div>`;
  if (!on) return seg;
  const lf = (k, l, sc = 1, d = 4) => `<label>${l}<input data-tl="${k}" data-sc="${sc}" data-d="${d}" inputmode="decimal" autocomplete="off" value="${linShow(L, k, sc, d)}"></label>`;
  const ld = (k, l, sc = 1, d = 4) => `<label>${l}<input disabled data-ld="${k}" data-sc="${sc}" data-d="${d}" value="${linShow(L, k, sc, d)}"></label>`;
  const nort = L.form === 'nort', head = h => `<div class="full linhead">${h}</div>`, fields = h => `<div class="fields" style="padding:0 0 6px">${h}</div>`;
  const knee = lf('Rk', tri ? 'Knee line R_knee (Ω, 0 = none)' : 'Knee line R_knee (Ω): i_p ≤ v_pk / R_knee');
  const body = own ? fields(head('Plate row') + (nort
      ? lf('gm', 'g_mp, grid to plate (mA/V)', 1e-3) + lf('gps', 'g_ps, screen to plate (µA/V)', 1e-6) + lf('rp', 'r_p = 1/g_pp (kΩ)', 1e3) + ld('mu', 'μ_pg = g_mp·r_p') + ld('mups', 'μ_ps = g_ps·r_p')
      : lf('mu', 'μ_pg, grid to plate') + lf('mups', 'μ_ps, screen to plate') + lf('rp', 'r_p = 1/g_pp (kΩ)', 1e3) + ld('gmV', 'g_mp = μ_pg/r_p (mA/V)', 1e-3) + ld('gps', 'g_ps = μ_ps/r_p (µA/V)', 1e-6))
    + head('Screen row') + (nort
      ? lf('gms', 'g_ms, grid to screen (mA/V)', 1e-3) + lf('gsp', 'g_sp, plate to screen (µA/V)', 1e-6) + lf('rs', 'r_s = 1/g_ss (kΩ)', 1e3) + ld('musg', 'μ_sg = g_ms·r_s') + ld('musp', 'μ_sp = g_sp·r_s')
      : lf('musg', 'μ_sg, grid to screen') + lf('musp', 'μ_sp, plate to screen') + lf('rs', 'r_s = 1/g_ss (kΩ)', 1e3) + ld('gms', 'g_ms = μ_sg/r_s (mA/V)', 1e-3) + ld('gsp', 'g_sp = μ_sp/r_s (µA/V)', 1e-6))
    + head('Offsets and knee') + lf('Vco', 'Plate cutoff offset V_co (V)') + lf('Vcs', 'Screen cutoff offset V_cs (V)') + knee)
    : fields((nort ? lf('gm', 'g_m (mA/V)', 1e-3) + ld('mu', 'μ = g_m·r_p') : lf('mu', 'μ') + ld('gmV', 'g_m = μ/r_p (mA/V)', 1e-3))
    + lf('rp', 'r_p (kΩ)', 1e3) + lf('Vco', 'Cutoff offset V_co (V)') + knee + (tri ? '' : lf('mus', 'Screen μ_s (g2 to plate effect)') + lf('k2', 'Screen current I_g2 / I_p', 1, 3)));
  const note = tri ? "i_p = g_m (v_g1k − V_co) + v_pk/r_p, never below 0 and never above the knee line v_pk/R_knee. The two circuits are the same tube: μ = g_m·r_p. Large-signal extraction aims the V_g1k = 0 line at the full model's peak current, so power matches; small-signal gives the textbook g_m, r_p, μ at Q."
    : own ? "i_p = g_mp (v_g1k − V_co) + g_ps (v_g2k − V_g2,ref) + g_pp v_pk, never below 0 and never above the knee line v_pk/R_knee. i_s = g_ms (v_g1k − V_cs) + g_ss (v_g2k − V_g2,ref) + g_sp v_pk, never below 0, and 0 when the plate row is cut off. The knee does not move current to the screen. A screen winding of ratio x gives, per tube, G = g_pp + x (g_ps + g_sp) + x² g_ss and g_f = g_mp + x g_ms. All six slopes come from the full model at Q; large-signal extraction stretches g_mp and g_ms by one factor, so the V_g1k = 0 line reaches the full model's peak plate current."
    : "Constant k_2: i_s = k_2·i_p with k_2 = I_S / I_P at Q, so the screen row is k_2 times the plate row, knee included. i_p = g_m (v_g1k − V_co + (v_g2k − V_g2,ref)/μ_s) + v_pk/r_p, never below 0 and never above the knee line v_pk/R_knee. Large-signal extraction aims the V_g1k = 0 line at the full model's peak current, so power matches.";
  return seg + `<div class="linbox">
    <div class="blk">Equivalent circuit<div class="seg" style="align-self:flex-start;flex-wrap:wrap"><button data-linf="thev" aria-pressed="${!nort}">${tri ? 'Voltage source μ, r_p in series' : 'Voltage sources, resistances in series'}</button><button data-linf="nort" aria-pressed="${nort}">${tri ? 'Current source g_m, r_p in parallel' : 'Current sources, resistances in parallel'}</button></div></div>
    <div class="linsvg">${linSVG(nort ? 'nort' : 'thev', tri)}</div>
    ${tri ? '' : fields(`<label class="full">Screen row<select id="tLinS"><option value="own" ${own ? 'selected' : ''}>Own slopes</option><option value="beta" ${own ? '' : 'selected'}>Constant k_2 × plate</option></select></label>`)}
    ${body}
    <div class="fields" style="padding:0 0 6px"><label class="full">Extract from the full model<select id="tLinM"><option value="secant" ${L.method !== 'tangent' ? 'selected' : ''}>Large signal: Q to peak</option><option value="tangent" ${L.method === 'tangent' ? 'selected' : ''}>Small signal: slopes at Q</option></select></label>
      <label class="chk full"><input type="checkbox" id="tLinAuto" ${L.auto ? 'checked' : ''}> Re-extract when the operating point moves</label></div>
    <button class="btn" id="tLinX" style="margin:0 0 8px">Extract now</button>
    <p class="note" style="margin:0 0 8px">${note}</p></div>`;
}
function autoAxes() {
  const r = tubeRes; if (!r) return null; const pp = r.P.topo === 'PP', P = { ...r.P, Vb: r.P.Vb - (r.Vk || 0), Iq: r.Iq ?? r.P.Iq };
  const niceCeil = v => { const st = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(q => v / q <= 8) || 1000; return Math.ceil(v / st) * st; };
  const VpA = pp ? P.Vb + P.Iq * P.Raa / 2 : P.Vb + P.Iq * P.Raa, top = pp ? 4 * P.Vb / P.Raa : P.Iq + P.Vb / P.Raa;
  return { V: Math.min(2000, niceCeil(Math.max(VpA, P.Vb * 1.25) * 1.03)), I: Math.min(1.5, niceCeil(Math.max(r.tA.ipk, (r.tF || r.tA).ipk, Math.min(top, r.tA.ipk * 1.5), P.Iq * 2) * 1.1e3) / 1e3) };
}
function niceStep(b) { return [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100].find(s => b * 1.6 / s <= 9) || 100; }
// maximum-rating lines on a load-line plot: V_a vertical, I_k horizontal (solid DC, dashed peak). Axes in V and mA.
// a pentode strapped as a triode has its screen on the plate: the lower voltage maximum applies
const strapped = (L, strap) => strap && L.Vg2 > 0 && !(L.Va > 0 && L.Va < L.Vg2) ? { ...L, Va: L.Vg2 } : L;
function limitLines(model, Vmax, Imax, strap) {
  const L = strapped(TUBE.limitsFor(model), strap), series = [], tags = [], off = [], names = [];
  const add = (v, max, text, line, dash, vert) => { if (!(v > 0)) return; if (v > max) { off.push(text); return; } series.push({ ...line, c: '--c3', w: 1.8, dash }); tags.push({ v, text, vert }); names.push(text); };
  add(L.Va, Vmax, TR(`V_a max ${L.Va} V`), { x: [L.Va, L.Va], y: [0, Imax] }, 0, true);
  add(L.Vap, Vmax, TR(`V_a max peak ${L.Vap} V`), { x: [L.Vap, L.Vap], y: [0, Imax] }, 1, true);
  add(L.Ik, Imax, TR(`I_k max DC ${L.Ik} mA`), { x: [0, Vmax], y: [L.Ik, L.Ik] }, 0);
  add(L.Ikp, Imax, TR(`I_k max peak ${L.Ikp} mA`), { x: [0, Vmax], y: [L.Ikp, L.Ikp] }, 1);
  // each tag takes the first of a few spots along its line that covers no point label or earlier tag
  const over = (g, X, Y, b) => {
    g.font = '500 11px Geist, sans-serif';
    const used = [...(b.boxes || [])], hit = r => used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]);
    tags.forEach(t => {
      const w = g.measureText(t.text).width, h = b.y0 - b.y1, spots = [];
      if (t.vert) { const xr = X(t.v) + 5, xl = X(t.v) - 5 - w; [0.3, 0.12, 0.55, 0.78].forEach(f => { if (xr + w + 3 <= b.x1) spots.push([xr, b.y1 + f * h]); spots.push([xl, b.y1 + f * h]); }); }
      else { const above = Y(t.v) - 5, below = Y(t.v) + 13; [b.x1 - w - 6, b.x0 + 8, b.x0 + (b.x1 - b.x0 - w) / 2].forEach(x => [above, below].forEach(y => { if (y - 11 >= b.y1 && y + 4 <= b.y0) spots.push([x, y]); })); }
      const box = ([x, y]) => [x - 3, y - 11, x + w + 3, y + 4], at = spots.find(p => !hit(box(p))) || spots[0] || [b.x1 - w - 6, b.y1 + 11];
      used.push(box(at)); g.fillStyle = css('--panel'); g.fillRect(at[0] - 3, at[1] - 11, w + 6, 15); g.fillStyle = css('--ink'); g.textAlign = 'left'; g.fillText(t.text, at[0], at[1]);
    });
  };
  const legendItems = [...(names.length ? [['--c3', TR('Maximum ratings (solid: DC, dashed: peak)')]] : []), ...(off.length ? [['--c3', TR('Beyond this scale:') + ' ' + off.join(', '), 1]] : []), ...(!(L.Ik > 0) || !(L.Ikp > 0) ? [['--rule', TR(!(L.Ik > 0) && !(L.Ikp > 0) ? 'No cathode current rating on file' : !(L.Ikp > 0) ? 'No peak cathode current rating on file' : 'No DC cathode current rating on file')]] : [])];
  return { L, series, over, legendItems };
}
function drawPlate() {
  const cv = $('#cPlate'); if (!cv || !tubeRes || !tubeOn()) return;
  // cathode bias lifts the cathode by V_k: the plot is in plate-to-cathode volts, so Q sits at B+ − V_k and datasheet curves stay valid
  const r = tubeRes, t = S.tube, pp = r.P.topo === 'PP', M = r.P.model, Vk = r.Vk || 0, P0 = { ...r.P, Vk }, P = { ...r.P, Vb: r.P.Vb - Vk, Vs: r.P.Vs ? r.P.Vs - Vk : r.P.Vs, Iq: r.Iq ?? r.P.Iq };
  // the tube's own frame: plate-to-cathode volts whenever the cathode moves (bias part or cathode winding), so the datasheet
  // family, the V_g1k = 0 boundary, the P_a hyperbola and the locus all share one axis. A cathode winding c moves the cathode by
  // c·v_t, so plate-to-cathode swings by (1 + c)·v_t: the plate swing v_t at plate-to-cathode u is (B+ − V_k − u)/(1 + c).
  const cw = +P.c || 0, kf = Vk > 0 || cw > 0.001, vtU = u => (r.P.Vb - Vk - u) / (1 + cw), toU = x => P.Vb - (1 + cw) * (P.Vb - x);
  const vkA = (r.bp && r.bp.VkA) || Vk;
  const VpA = pp ? P.Vb + P.Iq * P.Raa / 2 : P.Vb + P.Iq * P.Raa;
  const vEnd = Math.max(0, Math.min(r.tA.vmin - vkA, pp ? P.Vb - P.Iq * P.Raa / 2 : P.Vb));
  const ideal0 = pp ? [[VpA, 0], [P.Vb - P.Iq * P.Raa / 2, 2 * P.Iq], [vEnd, 4 * (P.Vb - vEnd) / P.Raa]] : [[VpA, 0], [vEnd, P.Iq + (P.Vb - vEnd) / P.Raa]];
  if (pp && P.Vb - P.Iq * P.Raa / 2 < vEnd) ideal0.splice(1, 2, [vEnd, P.Iq + 2 * (P.Vb - vEnd) / P.Raa]);
  const ideal = ideal0.map(([x, y]) => [toU(x), y]);
  // axes: rounded up to round numbers so they only change in steps, never on every slider tick
  const niceCeil = v => { const st = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(q => v / q <= 8) || 1000; return Math.ceil(v / st) * st; };
  // the scale is set only by its own sliders (or the Fit button), never by the operating point
  const Vmax = t.axV > 0 ? t.axV : 700, Imax = (t.axI > 0 ? t.axI : 0.3) * 1e3;
  const tri = TUBE.isTri(M), mode = t.curves || 'vs', sheet = mode !== 'conn';
  // static family: at the screen supply V_s (default) or at the datasheet screen voltage (shared with the fit tab)
  const Vg2r = mode === 'vs' ? (P.Vs || P.Vb) : (+t.Vg2ref > 0 ? +t.Vg2ref : 250);
  // grid step from the tube's cutoff (≈ V_g2/μ or V_p/μ), not from the bias
  const lin = M.type === 'lin', cut = lin ? Math.abs(M.Vco) * 1.02 + (M.tri ? Vmax / Math.max(M.mu, 0.5) : 0) : (tri ? Vmax : (sheet ? Vg2r : (P.Vs || P.Vb))) / M.mu;
  const step = +t.gstep > 0 ? +t.gstep : niceStep(cut / 1.6), grids = [];
  for (let g = 0; g >= -cut * 1.05 - 1e-9 && grids.length < 16; g -= step) grids.push(+g.toFixed(3));
  const Vs = [], n = 140; for (let i = 0; i <= n; i++) Vs.push(Vmax * i / n);
  const sheetI = (g, v) => TUBE.currents(M, g, Vg2r, v)[0] * 1e3;
  const fam = grids.map(g => ({ g, y: Vs.map(v => sheet ? sheetI(g, v) : TUBE.state(P0, vtU(v), g + Vk).ip * 1e3) }));
  const fb = P.x > 0 || P.c > 0;
  const series = [];
  const VsSup = P.Vs || P.Vb;
  if (!sheet && fb && !tri) grids.forEach(g => series.push({ x: Vs, y: Vs.map(v => TUBE.currents(M, g, VsSup, v)[0] * 1e3), c: '--rule', w: 1 }));
  fam.forEach(f => series.push({ x: Vs, y: f.y, c: '--mute', w: 1.1 }));
  series.push({ x: Vs, y: Vs.map(v => TUBE.state(P0, vtU(v), r.bias).ip * 1e3), c: '--ink', w: 2 });
  // the real A1/A2 boundary: V_g1k = 0 with this connection (screen at the tap, cathode on its winding)
  const zero = Vs.map(v => { const vt = vtU(v); return TUBE.state(P0, vt, cw * vt + Vk).ip * 1e3; });
  series.push({ x: Vs, y: zero, c: '--c4', w: 2.2, dash: 1 });
  const hyp = Vs.map(v => { const vpk = kf ? v : (1 + cw) * v - cw * P.Vb; return vpk > 1 ? M.Pa / vpk * 1e3 : NaN; });
  series.push({ x: Vs, y: hyp, c: '--c5', w: 2 });
  series.push({ x: ideal.map(p => p[0]), y: ideal.map(p => p[1] * 1e3), c: '--c2', w: 2.5 });
  if (M.type === 'lin' && M.Rk > 0) series.push({ x: [0, Math.min(Vmax, Imax / 1e3 * M.Rk)], y: [0, Math.min(Imax, Vmax / M.Rk * 1e3)], c: '--c6', w: 2, dash: 1 });
  if (r.simF && r.simF !== r.sim) { const B = r.simF.A; series.push({ x: [...B.map(a => a.vpk), B[0].vpk], y: [...B.map(a => a.ip * 1e3), B[0].ip * 1e3], c: '--acc', w: 1.5, dash: 1 }); }
  const A = r.sim.A; series.push({ x: [...A.map(a => a.vpk), A[0].vpk], y: [...A.map(a => a.ip * 1e3), A[0].ip * 1e3], c: '--acc', w: 3 });
  const imin = A.reduce((a, b) => b.vg1k > a.vg1k ? b : a);
  const lim = limitLines(t.model, Vmax, Imax, !TUBE.isTri(t.model) && g2Mode(t) === 'tri'); series.push(...lim.series);
  plateMap = plot(cv, {
    x: { min: 0, max: Vmax, label: kf ? 'plate-to-cathode voltage (V)' : 'plate voltage to ground (V)' }, y: { min: 0, max: Imax, label: 'plate current (mA)' }, series,
    pts: [{ x: P.Vb, y: P.Iq * 1e3, c: '--acc', label: 'Q ' + fx(P.Vb, 0) + ' V, ' + fx(P.Iq * 1e3, 0) + ' mA' }, { x: imin.vpk, y: imin.ip * 1e3, c: '--c4', label: TR(`V_g1k ${fx(Math.abs(imin.vg1k) < 0.05 ? 0 : imin.vg1k, 1)} V here (${fx(imin.vpk, 0)} V, ${fx(imin.ip * 1e3, 0)} mA)`) }],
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
      lim.over(g, X, Y, b);
    }
  });
  $('#tLegend').innerHTML = legend([['--mute', sheet ? `${tri ? 'Plate curves' : mode === 'vs' ? 'Static curves at the screen supply' : 'Static curves at the datasheet screen voltage'}, V_g1k step ${step} V${tri ? '' : `, V_g2 = ${fx(Vg2r, 0)} V${mode === 'vs' && t.sameVs ? ' (= B+)' : ''}`}` : `This connection at B+ = ${P.Vb} V${tri ? '' : ({ pent: `, screens at V_s = ${fx(P.Vs, 0)} V`, ul: `, screens on the ${fx(100 * P.x, 0)} % tap`, wind: `, screens on their own winding (x =${fx(100 * P.x, 0)} %, V_s = ${fx(P.Vs, 0)} V)`, tri: ', triode-connected' })[g2Mode(t)]}, V_g1 to ground, step ${step} V`], ['--ink', `Static curve through Q, this connection (${Vk > 0 ? 'V_g1k = −' + fx(Vk, 1) : fx(r.bias, 1)} V)`], ['--c4', 'V_g1k = 0 with this connection: the A1 / A2 boundary'], ...(!sheet && fb && !tri ? [['--rule', `Static curves at V_g2 = ${fx(VsSup, 0)} V`]] : []), ...(M.type === 'lin' ? [['--c6', M.Rk > 0 ? `Knee line i_p = v_pk / ${SI(M.Rk, 'Ω')} (low-voltage V_g1k = 0 limit)` : 'No knee line']] : []), ['--c5', `P_a = ${M.Pa} W`], ['--c2', pp ? 'Ideal class A → class B load line' : 'Ideal load line'], ['--acc', 'Actual locus at this drive, one tube, full cycle (dashed: at maximum drive)'], ...lim.legendItems]).replace('class="legend"', 'style="display:contents"');
}
function gainSummary() {
  const c = gainChain(); if (!c) return ''; const sens = c.vin / Math.SQRT2, tgt = +(S.tube.drv && S.tube.drv.sens) || 1, m = 20 * Math.log10(tgt / sens);
  return `<div class="tblk"><h3>${TR('Voltage gain')}</h3>${tbl(null, [[TR('Input sensitivity for full power'), fx(sens, 3) + ' V rms'], [TR('Target'), fx(tgt, 2) + ' V rms'], [m >= 0 ? TR('Gain to spare (for feedback)') : TR('Gain missing'), fx(Math.abs(m), 1) + ' dB'], [TR('Input to speaker'), fx(20 * Math.log10(c.Vspk / c.vin), 1) + ' dB']])}</div>`;
}
// bias part and input network, with the tube stage's own response
function biasTable(r) {
  const t = S.tube, b = r.bp || { bm: 'fixed' }, pp = r.P.topo === 'PP', n = stageNet(r), sc = stageCurve(r), v = n.v;
  const T2 = (title, rows) => `<div class="tblk"><h3>${title}</h3>${tbl(['', 'This drive', 'Maximum'], rows)}</div>`, T = (title, rows) => `<div class="tblk"><h3>${title}</h3>${tbl(null, rows)}</div>`;
  const rows = b.bm === 'fixed' ? [] : [
    ['Idle current I_q, per tube', fx(r.Iq * 1e3, 1) + ' mA' + (b.from === 'part' ? ` (${TR(b.bm === 'cath' ? 'set by R_k' : 'set by V_z')})` : ''), ''],
    ...(b.bm === 'cath' ? [['R_k' + (pp ? ', ' + TR(b.n === 2 ? 'shared' : 'one per tube') : ''), SI(b.Rk, 'Ω') + (b.from === 'Iq' ? ' (' + TR('from I_q') + ')' : ''), ''], ['Bypass corner 1/(2πR_kC_k)', +t.Ck > 0 ? SI(1 / (2 * Math.PI * b.Rk * t.Ck * 1e-6), 'Hz') : TR('unbypassed'), '']] : [['Zener current', fx(b.Ik * 1e3, 0) + ' mA', '']]),
    [b.bm === 'cath' ? 'R_k dissipation (idle ' + fx(b.P.idle, 2) + ' W)' : 'Zener dissipation (idle ' + fx(b.P.idle, 2) + ' W)', fx(b.P.A, 2) + ' W', fx(b.P.F, 2) + ' W'],
    ['Plate-to-cathode supply B+ − V_k', fx(r.P.Vb - b.Vk, 0) + ' V', '']];
  const fc = n.Rgs > 0 && n.CinM > 0 ? 1 / (2 * Math.PI * n.Rgs * n.CinM) : null, fcc = n.Cc > 0 ? 1 / (2 * Math.PI * (n.Rd + n.Rg) * n.Cc) : null;
  const inRows = [['C_in (g1) + C_ga × (1 + |A|), Miller', `${v.Cin != null ? fx(v.Cin, 1) : '?'} + ${v.Cga != null ? fx(v.Cga, 2) : '?'} × ${fx(1 + n.A, 1)} = ${fx(n.CinM * 1e12, 0)} pF`],
    ['Grid stopper corner 1/(2πR_gs C_in)', fc ? SI(fc, 'Hz') : '—'], ['Coupling corner 1/(2π(R_d + R_g)C_c)', fcc ? SI(fcc, 'Hz') : TR('direct')],
    ['R_g against the datasheet maximum', `${SI(n.Rg, 'Ω')} / ${v.RgMax != null ? SI(v.RgMax * 1e3, 'Ω') : '?'}`],
    ['Tube stage −3 dB, low / high', `${sc.fL ? SI(sc.fL, 'Hz') : '< 1 Hz'} / ${sc.fH ? SI(sc.fH, 'Hz') : '> 2 MHz'}`]];
  return (rows.length ? T2(TR(BIAS_NAME[b.bm] || 'Bias').replace(/^./, c => c.toUpperCase()), rows) : '') + T('Input network', inRows);
}
function syncLinFields() {
  const L = S.tube.lin; if (!L || !L.on) return;
  document.querySelectorAll('[data-tl],[data-ld]').forEach(i => { if (i === document.activeElement) return; i.value = linShow(L, i.dataset.tl || i.dataset.ld, +i.dataset.sc, +i.dataset.d); });
}
// "Linear model in use": both rows in both source forms, and what a screen winding makes of them
function linRows(M, P) {
  const tri = TUBE.isTri(M), ext = ['Extraction', S.tube.lin.auto ? (S.tube.lin.method === 'tangent' ? 'small signal at Q, follows Q' : 'large signal, follows Q') : 'typed values'];
  const knee = ['Knee line', M.Rk > 0 ? `i_p ≤ v_pk / ${SI(M.Rk, 'Ω')}` : 'none'];
  if (tri) return [['Voltage-source form', `μ ${fx(M.mu, 1)} in series with r_p ${SI(M.rp, 'Ω')}`], ['Current-source form', `g_m ${fx(M.gm * 1e3, 2)} mA/V in parallel with r_p ${SI(M.rp, 'Ω')}`], ['Cutoff offset V_co', fx(M.Vco, 1) + ' V'], knee, ext];
  const q = TUBE.linPorts(M), own = M.srow === 'own', rs = q.gss > 0 ? SI(1 / q.gss, 'Ω') : '∞', per = g => q.gss > 0 ? g / q.gss : 0, mA = g => fx(g * 1e3, 3) + ' mA/V', uA = g => fx(g * 1e6, Math.abs(g) < 1e-5 ? 3 : 1) + ' µA/V', k = P.x;
  return [['Plate, voltage form: μ_pg, μ_ps, r_p', `${fx(q.gmp * M.rp, 1)}, ${fx(q.gps * M.rp, 2)}, ${SI(M.rp, 'Ω')}`],
    ['Plate, current form: g_mp, g_ps', `${mA(q.gmp)}, ${uA(q.gps)}`],
    ['Screen, voltage form: μ_sg, μ_sp, r_s', `${fx(per(q.gms), 2)}, ${fx(per(q.gsp), 4)}, ${rs}`],
    ['Screen, current form: g_ms, g_sp', `${mA(q.gms)}, ${uA(q.gsp)}`],
    [(own ? 'Offsets V_co, V_cs' : 'Offset V_co') + ' at V_g2 = ' + fx(M.V2r, 0) + ' V', own ? `${fx(M.Vco, 1)} V, ${fx(M.Vcs, 1)} V` : fx(M.Vco, 1) + ' V'], knee,
    ['Screen row', own ? 'own slopes' : `constant k_2 = ${fx(M.k2, 4)}`],
    ...(k > 0 ? [['Screen winding x',fx(k, 2)], ['Per tube with the winding: source G', fx((q.gpp + k * (q.gps + q.gsp) + k * k * q.gss) * 1e6, 1) + ' µS'], ['Per tube with the winding: g_f', mA(q.gmp + k * q.gms)]] : []), ext];
}
// cathode current (plate + screen) of one tube over the cycle, beside its ratings
function cathodeRows(r) {
  const L = TUBE.limitsFor(S.tube.model), ik = s => s.A.map(a => (a.ip + (a.ig2 || 0)) * 1e3), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  const A = ik(r.sim), F = ik(r.simF || r.sim);
  return [[L.Ik ? `Cathode current, average (DC rating ${L.Ik} mA)` : 'Cathode current, average', fx(avg(A), 0) + ' mA', fx(avg(F), 0) + ' mA'],
    [L.Ikp ? `Cathode current, peak (rating ${L.Ikp} mA)` : 'Cathode current, peak', fx(Math.max(...A), 0) + ' mA', fx(Math.max(...F), 0) + ' mA']];
}
function updateTubeView() {
  if (!tubeOn()) return;
  syncLinFields();
  if (tubeRes) syncDrive();
  if (tubeRes) drawPlate();
  const el = $('#tRead'); if (!el) return;
  const r = tubeRes; if (!r) { el.innerHTML = '<p class="fatal">The tube stage could not be solved with these values.</p>'; return; }
  if (isCd()) { el.innerHTML = cdAnaHTML(r); return; }
  const pp = r.P.topo === 'PP', P = { ...r.P, Iq: r.Iq ?? r.P.Iq }, M = P.model, tri = TUBE.isTri(M);
  const out = S.W.find(w => w.role === 'out'), Z = out && out.spec === 'Z' ? +out.val : 8;
  const hs = r.hs, h = k => fx(100 * hs[k - 1] / hs[0], 2);
  const cls = t => t.cond >= 359 ? 'class A' : t.cond > 185 ? 'class AB' : 'class B', hF = k => fx(100 * r.hsF[k - 1] / r.hsF[0], 2);
  const T = (title, rows) => `<div class="tblk"><h3>${title}</h3>${tbl(null, rows)}</div>`;
  const T2 = (title, rows) => `<div class="tblk"><h3>${title}</h3>${tbl(['', 'This drive', 'Maximum'], rows)}</div>`;
  const VpA = pp ? P.Vb + P.Iq * P.Raa / 2 : P.Vb + P.Iq * P.Raa, tF = r.tF, dBo = v => v > 0 && r.Vmax > 0 ? 20 * Math.log10(v / r.Vmax) : -Infinity;
  const rel = v => !(v > 0) ? 'no drive' : Math.abs(v - r.Vmax) < 0.006 ? 'at the onset' : `${fx(Math.abs(dBo(v)), 1)} dB ${v > r.Vmax ? 'past (A2)' : 'below'}`;
  el.innerHTML = (r.warn.length ? `<ul class="warns">${r.warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : '') +
    T2('Power and distortion', [['Output power (fundamental)', SI(r.P1, 'W'), SI(r.P1max, 'W')], ['THD, no global feedback', fx(r.thd, 2) + ' %', fx(r.thdF, 2) + ' %'], ['H2 / H3 / H5 (%)', `${h(2)} / ${h(3)} / ${h(5)}`, `${hF(2)} / ${hF(3)} / ${hF(5)}`], ['Efficiency, plate + screen supply', fx(r.eff, 0) + ' %', fx(r.effF, 0) + ' %']]) +
    T2('Grid drive', [['Drive per grid, peak', fx(r.Vd, 2) + ' V', fx(r.Vf, 2) + ' V'], ['Against the grid-current onset (' + fx(r.Vmax, 1) + ' V)', rel(r.Vd), rel(r.Vf)],
      ['Highest V_g1k reached', fx(Math.max(...r.sim.A.map(a => a.vg1k)), 2) + ' V', fx(Math.max(...r.simF.A.map(a => a.vg1k)), 2) + ' V'], ...(r.bp && r.bp.bm !== 'fixed' ? [['Cathode voltage V_k (bias −V_k)', fx(r.bp.VkA, 1) + ' V', fx(r.bp.VkF, 1) + ' V']] : [['Grid bias, to ground', fx(r.bias, 1) + ' V', '']])]) +
    biasTable(r) + (drvOn() ? preTable(preOn() ? (drvRun() || {}).pre : null) + drvTable(drvRun()) + gainSummary() : '') +
    T2('Plate and screen', [['Plate dissipation (idle ' + fx(r.q.ip * r.q.vpk, 1) + ' W)', fx(r.tA.Pa, 1) + ' W', fx(tF.Pa, 1) + ' W'], ...(tri ? [] : [['Screen dissipation', fx(r.tA.Pg2, 2) + ' W', fx(tF.Pg2, 2) + ' W']]),
      ['Peak plate current', fx(r.tA.ipk * 1e3, 0) + ' mA', fx(tF.ipk * 1e3, 0) + ' mA'], ...cathodeRows(r), [(v => v ? `Highest plate-to-cathode voltage (peak rating ${v} V)` : 'Highest plate-to-cathode voltage')(TUBE.limitsFor(S.tube.model).Vap), fx(Math.max(...r.sim.A.map(a => a.vpk)), 0) + ' V', fx(Math.max(...(r.simF || r.sim).A.map(a => a.vpk)), 0) + ' V'], ['Lowest plate voltage', fx(r.tA.vmin, 0) + ' V', fx(tF.vmin, 0) + ' V'], ['Conduction per tube', `${fx(r.tA.cond, 0)}° ${cls(r.tA)}`, `${fx(tF.cond, 0)}° ${cls(tF)}`]]) +
    T('Load', [[(pp ? 'Z_aa' : 'Z_a') + ' / V_p,max', `${SI(P.Raa, 'Ω')} / ${fx(VpA, 0)} V`], ['Turns ratio for ' + Z + ' Ω', fx(Math.sqrt(P.Raa / Z), 2) + ' : 1'],
      ['Straight-line output / dissipation per tube', `${SI(r.id.Pout, 'W')} / ${fx(r.id.Pd, 1)} W`], ...(pp ? [['Class-A share of the swing', fx(100 * r.id.classA, 0) + ' %'], ['α = v̂/V_q,  α* = I_q Z_aa / (2 V_q)', `${fx(r.id.alpha, 3)},  ${fx(r.id.lambda, 3)}`]] : [])]) +
    T('What the transformer sees (small signal at Q)', [['g_m / r_p / μ (g1 to plate)', `${fx(r.ss.gm * 1e3, 2)} mA/V / ${SI(r.ss.rp, 'Ω')} / ${fx(r.ss.mu, 1)}`],
      ['Source R ' + (pp ? 'plate to plate' : 'at the plate') + ', this connection', SI(r.ss.Rsrc, 'Ω')], [tri ? 'Same without cathode winding' : 'Same tube as a plain pentode', SI(r.ssP.Rsrc, 'Ω')],
      ['Gain, grid to ' + (pp ? 'plate-to-plate' : 'plate'), fx(r.ss.gain, 2) + ' ×'], ['Local feedback from the windings', fx(20 * Math.log10(r.ssP.gain / r.ss.gain), 1) + ' dB'],
      ['Low −3 dB, this source / ' + (tri ? 'no cathode winding' : 'pentode source'), S.tube.link ? `${r.fL ? SI(r.fL, 'Hz') : '< 1 Hz'} / ${r.fLP ? SI(r.fLP, 'Hz') : '< 1 Hz'}` : 'turn on "Feed the transformer"']]) +
    (M.type === 'lin' ? T('Linear model in use', linRows(M, P)) : '');
}
// ---------- connection schematic band: the stage's connection options beside a live drawing ----------
const schemBand = $('#schemBand'); if (schemBand) schemBand.hidden = true;   // the schematic now lives in the tube stage's Connection tab
const SCH_KEYS = ['x', 'c'];
const BIAS_NAME = { fixed: 'fixed bias', cath: 'cathode bias', zener: 'zener cathode bias' };
const fmtR = v => !(v > 0) ? '0' : v >= 1e6 ? +(v / 1e6).toPrecision(3) + 'M' : v >= 1e3 ? +(v / 1e3).toPrecision(3) + 'k' : +v.toPrecision(3) + '';
const fmtC = v => !(v > 0) ? '' : v >= 1e-6 ? +(v * 1e6).toPrecision(3) + 'µ' : v >= 1e-9 ? +(v * 1e9).toPrecision(3) + 'n' : +(v * 1e12).toPrecision(3) + 'p';
function schemKey() { const t = S.tube; return [S.topo, isCd() ? 'cd' : 'ge', TUBE.isTri(t.model) ? 'tri' : g2Mode(t), !!t.sameVs, t.key, t.bmode, t.kshare, !!(t.lin && t.lin.on), t.famSel || ''].join('|'); }
function schemCtlHTML() {
  const t = S.tube, pp = S.topo === 'PP', tri = TUBE.isTri(t.model), md = tri ? 'tri' : g2Mode(t), bm = t.bmode || 'fixed', r = tubeRes, v = stageVals(t);
  const slF = keys => sliders().filter(q => keys.includes(q[0])).map(([k, l, mn, mx, st, sc, u]) => { const val = (t[k] ?? 0) / sc;
    return `<div class="sl"><label for="ss_${k}">${l}</label><div class="slr"><input type="range" id="ss_${k}" data-sk="${k}" min="${mn}" max="${mx}" step="${st}" value="${val}"><input class="sv" id="sn_${k}" data-sk="${k}" inputmode="decimal" autocomplete="off" value="${+val.toPrecision(5)}" aria-label="${l}"><span class="u">${u}</span></div></div>`; }).join('');
  const sl = slF(SCH_KEYS);
  const g2F = () => `<label class="blk">Screen feed<select id="sG2">${G2MODES.map(([k, l]) => `<option value="${k}" ${md === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${['pent', 'wind'].includes(md) ? `<label class="chk" style="margin:4px 0 8px"><input type="checkbox" id="sSameVs" ${t.sameVs ? 'checked' : ''}> Screen supply = B+</label>` : ''}`;
  const mp = (k, l) => `<label>${l}<input data-tm="${k}" inputmode="decimal" autocomplete="off" value="${t.model[k]}"></label>`;
  const lim = TUBE.limitsFor(t.model), ml = (k, l) => `<label>${l}<input data-tm="${k}" inputmode="decimal" autocomplete="off" value="${lim[k] || ''}" placeholder="—"></label>`;
  // a field of the bias part or the input network; auto fields show what the design uses as the placeholder
  const f = (k, l, ph) => `<label>${l}<input data-sb="${k}" inputmode="decimal" autocomplete="off" value="${t[k] ?? ''}"${ph != null ? ` placeholder="${ph}" data-auto="${k}"` : ''}></label>`;
  const autoRk = r && r.bp && r.bp.Rk ? fx(r.bp.Rk, 0) : '', autoVz = r && r.bp && r.bp.bm === 'zener' ? fx(r.bp.Vk, 1) : '';
  const sep = t.kshare === 'each', shareTxt = { fixed: ['One bias supply for both grids', 'Separate bias adjustment for each tube'], cath: ['One R_k ∥ C_k shared by both tubes', 'Separate R_k ∥ C_k for each tube'], zener: ['One zener shared by both tubes', 'Separate zener for each tube'] }[bm];
  const share = pp ? `<div class="blk">${TR('Bias part')}<div class="seg" role="group" aria-label="${TR('Bias part')}"><button type="button" data-ksh="shared" aria-pressed="${!sep}">${TR('Shared')}</button><button type="button" data-ksh="each" aria-pressed="${sep}">${TR('Separate for each tube')}</button></div><p class="note" style="margin:4px 0 0">${TR(shareTxt[sep ? 1 : 0])}${bm === 'fixed' ? '' : '. ' + TR(sep ? 'Each tube degenerates on its own below the bypass corner; the bias still shifts with drive.' : 'The signal currents cancel in the shared part, so it does not degenerate the push-pull signal.')}</p></div>` : '';
  const biasF = bm === 'cath' ? `${f('Rk', 'R_k (Ω, blank = from I_q)', autoRk)}${f('Ck', 'Bypass C_k (µF)')}${f('Prate', 'R_k power rating (W)')}`
    : bm === 'zener' ? `${f('Vz', 'V_z (V, blank = from I_q)', autoVz)}${f('rz', 'Zener dynamic r_z (Ω)')}${f('Cz', 'Capacitor across it (µF, 0 = none)')}${f('Prate', 'Zener power rating (W)')}` : '';
  const dsNote = v.d ? TR('Blank capacitances and the R_g limit use typical datasheet values for this tube; check yours.') : TR('This tube has no built-in capacitances: enter C_in and C_ga from its datasheet, or the grid-stopper roll-off is left out.');
  const cd = isCd(), topoSeg = `<div class="blk">Topology<div class="seg" role="group" aria-label="Topology" style="flex-wrap:wrap"><button type="button" data-stopo="SE" aria-pressed="${!pp && !cd}">Single-ended</button><button type="button" data-stopo="PP" aria-pressed="${pp}">Push-pull</button><button type="button" data-stopo="CD" aria-pressed="${cd}">Single-ended, cathode-driven</button></div></div>`;
  // cathode-driven: output tube and its model, the screen feed and where it is decoupled, then the composite's own fields
  if (cd) return `<div class="tctl">${topoSeg}
    <label class="blk">${TR('Output tube')}<select id="sPreset">${tubeOptsHTML(t)}</select></label>
    <details><summary>${TR('Model and ratings')}: ${esc(FAM_NAME[famOf(t.model)] || t.model.type)}</summary><div class="fields">
      ${famOf(t.model) === 'koren' ? `${mp('mu', 'μ')}${mp('ex', 'Exponent')}${mp('kg1', 'k_G1')}${tri ? '' : mp('kg2', 'k_G2')}${mp('kp', 'k_P')}${mp('kvb', 'k_VB')}` : `<p class="note full" style="margin:0">${famDescribe(t.model)} Refit it in the interpolation lab to change it.</p>`}
      ${mp('Pa', 'Plate rating (W)')}${tri ? '' : mp('Pg2', 'Screen rating (W)')}${ml('Va', 'Plate voltage max, DC (V)')}${ml('Vap', 'Plate voltage max, peak (V)')}${tri ? '' : ml('Vg2', 'Screen voltage max (V)')}${ml('Ik', 'Cathode current max, DC (mA)')}${ml('Ikp', 'Cathode current max, peak (mA)')}${mp('Vh', 'Heater (V)')}${mp('Ih', 'Heater current (A)')}
    </div></details>
    ${tri ? '' : g2F() + slF(['Vs', 'x']) + cdG2RefHTML(md)}
    ${cdConnHTML(f)}</div>`;
  return `<div class="tctl">
    ${topoSeg}
    <label class="blk">Tube<select id="sPreset">${tubeOptsHTML(t)}</select></label>
    <details><summary>${TR('Model and ratings')}: ${esc(FAM_NAME[famOf(t.model)] || t.model.type)}</summary><div class="fields">
      ${famOf(t.model) === 'koren' ? `${mp('mu', 'μ')}${mp('ex', 'Exponent')}${mp('kg1', 'k_G1')}${tri ? '' : mp('kg2', 'k_G2')}${mp('kp', 'k_P')}${mp('kvb', 'k_VB')}` : `<p class="note full" style="margin:0">${famDescribe(t.model)} Refit it in the interpolation lab to change it.</p>`}
      ${mp('Pa', 'Plate rating (W)')}${tri ? '' : mp('Pg2', 'Screen rating (W)')}${ml('Va', 'Plate voltage max, DC (V)')}${ml('Vap', 'Plate voltage max, peak (V)')}${tri ? '' : ml('Vg2', 'Screen voltage max (V)')}${ml('Ik', 'Cathode current max, DC (mA)')}${ml('Ikp', 'Cathode current max, peak (mA)')}${mp('Vh', 'Heater (V)')}${mp('Ih', 'Heater current (A)')}
      <p class="note full" style="margin:0">${TR('Blank maximums: no published value on file. The others come from TDSL and manufacturer datasheets; check your own tube’s.')}</p>
    </div></details>
    ${linUI(t, tri)}
    <h4 class="fgrp">Screen and windings</h4>
    ${tri ? '<p class="note" style="margin:0 0 8px">A triode: no screen grid to feed.</p>' : g2F()}
    ${sl}
    <h4 class="fgrp">Bias</h4>
    <label class="blk">Bias<select id="sBias"><option value="fixed" ${bm === 'fixed' ? 'selected' : ''}>${TR('Fixed bias (negative grid supply)')}</option><option value="cath" ${bm === 'cath' ? 'selected' : ''}>${TR('Cathode bias: R_k bypassed by C_k')}</option><option value="zener" ${bm === 'zener' ? 'selected' : ''}>${TR('Zener in the cathode')}</option></select></label>
    ${share}${biasF ? `<div class="fields">${biasF}</div>` : ''}
    <h4 class="fgrp">Input network</h4>
    <div class="fields">${drvOn() && drvZout() != null ? `<label>${TR('Driver output resistance (kΩ)')}<input disabled value="${fx(drvZout() / 1e3, 1)}" title="${TR('from the Driver tab')}"></label>` : f('Rd', 'Driver output resistance (kΩ)')}${f('Cc', 'Coupling C_c (µF, 0 = direct)')}${f('Rg', 'Grid leak R_g (kΩ)')}${f('Rgs', 'Grid stopper R_gs (Ω)')}
      ${f('Cin', 'C_in, g1 to all but plate (pF)', v.d ? v.d.Cin : '?')}${f('Cga', 'C_ga, g1 to plate (pF)', v.d ? v.d.Cga : '?')}${f('RgMax', 'Datasheet R_g max (kΩ)', v.d ? (bm === 'fixed' ? v.d.RgF : v.d.RgK) : '?')}</div>
    <p class="note" style="margin:0 0 6px">${dsNote}</p>
    <p class="note" style="margin:6px 0 0">Same settings as the tube stage: a change here changes the design.</p></div>`;
}
function schemFigHTML() {
  if (isCd()) return cdSchemHTML();
  const r = tubeRes; if (!r) return '<p class="fatal">The tube stage could not be solved with these values.</p>';
  const P = r.P, tri = TUBE.isTri(P.model), t = S.tube, md = tri ? 'tri' : g2Mode(t), bm = (r.bp && r.bp.bm) || 'fixed', pp = P.topo === 'PP';
  const out = S.W.find(w => w.role === 'out'), Z = out && out.spec === 'Z' ? +out.val : 8;
  const feed = TR({ pent: 'fixed screen supply', ul: `ultralinear tap ${fx(100 * P.x, 0)} %`, wind: `separate screen winding x =${fx(100 * P.x, 0)} %`, tri: 'triode-connected' }[md] || '');
  const n = stageNet(r);
  const svg = SCHEM.draw({ topo: P.topo, triode: tri, mode: md, x: +P.x || 0, c: +P.c || 0, Vb: Math.round(P.Vb), Vs: Math.round(P.Vs || P.Vb), bias: r.bias, label: esc(TR(M_NAME(P) || '')), out: Z + ' Ω',
    bm, share: pp && t.kshare !== 'each', biasShared: pp && t.kshare !== 'each', Rk: r.bp && r.bp.Rk ? fmtR(r.bp.Rk) + 'Ω' : '', Ck: +t.Ck > 0 ? fmtC(+t.Ck * 1e-6) + 'F' : 0, Vz: r.bp && r.bp.Vk ? fx(r.bp.Vk, 1) + ' V' : '', Cz: +t.Cz > 0 ? fmtC(+t.Cz * 1e-6) + 'F' : 0,
    Rg: fmtR(n.Rg) + 'Ω', Rgs: n.Rgs > 0 ? fmtR(n.Rgs) + 'Ω' : 0, Cc: n.Cc > 0 ? fmtC(n.Cc) + 'F' : 0 });
  const sc = stageCurve(r);
  const biasTxt = bm === 'fixed' ? TR('Fixed bias: each grid returns to the bias supply through R_g.') : TR(`Cathode at ${fx(r.bp.Vk, 1)} V`) + ` (${bm === 'cath' ? 'R_k ' + SI(r.bp.Rk, 'Ω') : TR('zener')}${pp ? ', ' + TR(t.kshare !== 'each' ? 'shared' : 'one per tube') : ''})` + TR(`: the grids return to ground and the plates see B+ minus ${fx(r.bp.Vk, 1)} V.`);
  const inTxt = TR(`Input: C_in with Miller ${fx(n.CinM * 1e12, 0)} pF`) + '; ' + TR('tube stage −3 dB') + ` ${sc.fL ? SI(sc.fL, 'Hz') : '< 1 Hz'} – ${sc.fH ? SI(sc.fH, 'Hz') : '> 2 MHz'}.`;
  return `<div class="schembox">${svg}</div><p class="note">${TR(P.topo === 'PP' ? 'Push-pull' : 'Single-ended')}${tri ? ', ' + TR('triode') : ', ' + feed}${+P.c > 0.001 ? ', ' + TR(`${fx(100 * P.c, 0)} % cathode winding`) : ''}. ${TR('Orange: transformer windings.')} ${biasTxt} ${inTxt}</p>`;
}
function syncSchemSliders() {
  SCH_KEYS.forEach(k => { const def = sliders().find(q => q[0] === k); if (!def) return; const v = S.tube[k] / def[5];
    const a = $('#ss_' + k), b = $('#sn_' + k); if (a && document.activeElement !== a) a.value = v; if (b && document.activeElement !== b) b.value = +v.toPrecision(5); });
  const r = tubeRes; if (!r || !r.bp) return;
  const rk = document.querySelector('[data-auto="Rk"]'), vz = document.querySelector('[data-auto="Vz"]');
  if (rk && r.bp.Rk) rk.placeholder = fx(r.bp.Rk, 0); if (vz && r.bp.bm === 'zener') vz.placeholder = fx(r.bp.Vk, 1);
}
function renderSchemBand(full) {
  const ctl = $('#schemCtl'), fig = $('#schemFig'); if (!ctl || !fig || !tubeOn()) return;
  const k = schemKey();
  if (full || tubeBand.dataset.skey !== k) { ctl.innerHTML = schemCtlHTML(); tubeBand.dataset.skey = k; } else syncSchemSliders();
  fig.innerHTML = schemFigHTML();
}
tubeBand.addEventListener('input', e => {
  const tg = e.target, t = S.tube;
  if (tg.dataset.sk) {
    const k = tg.dataset.sk, def = sliders().find(q => q[0] === k); let n = parseFloat(tg.value); if (!isFinite(n) || !def) return;
    n = Math.min(def[3], Math.max(def[2], n)); setTube(k, n * def[5]); syncSlider(k); syncSchemSliders(); quickTube();
  } else if (tg.dataset.sb) {
    const k = tg.dataset.sb, raw = tg.value.trim(), n = parseFloat(raw);
    if (raw === '' ? !['Rk', 'Vz', 'Cin', 'Cga', 'RgMax'].includes(k) : !(isFinite(n) && n >= 0)) return;
    t[k] = raw === '' ? '' : n; quickTube();
  }
});
tubeBand.addEventListener('change', e => {
  const tg = e.target, t = S.tube;
  if (tg.dataset.sk) { syncSchemSliders(); return; }
  if (tg.id === 'sG2') setG2Mode(t, tg.value);
  else if (tg.id === 'sSameVs') { t.sameVs = tg.checked; if (t.sameVs) t.Vs = t.Vb; }
  else if (tg.id === 'sPreset') { if (!setPreset(t, tg.value)) return; }
  else if (tg.id === 'sBias') { t.bmode = tg.value; }
  else return;
  quickTube(); renderTube();
});
tubeBand.addEventListener('click', e => {
  // the cathode-driven stage is a single-ended design with conn = 'cd' (the transformer stays single-ended)
  const b = e.target.closest('[data-stopo]');
  if (b) { const want = b.dataset.stopo, cd = want === 'CD', topo = cd ? 'SE' : want;
    if (topo !== S.topo) switchTo(S.app, topo, S.core);
    if (topo === 'SE' && S.tube && (S.tube.conn === 'cd') !== cd) { S.tube.conn = cd ? 'cd' : 'ge'; ensureCd(); quickTube(); if (cd && kdOutOk() && !S.tube.cd.Iqov) kdSetIdq('minimax'); renderTube(); save(); }
    return; }
  const k = e.target.closest('[data-ksh]'); if (k && S.tube.kshare !== k.dataset.ksh) { S.tube.kshare = k.dataset.ksh; quickTube(); renderSchemBand(true); }
});
const M_NAME = P => { const m = P.model; return (m && (m.name || m.type)) ? (m.name || '') : ''; };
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
{ const rT = renderTube, uT = updateTubeView; renderTube = function () { rT(); renderSchemBand(); }; updateTubeView = function () { uT(); renderSchemBand(); }; }
tubeBand.addEventListener('input', e => {
  const tg = e.target, t = S.tube;
  if (tg.dataset.tk) {
    const k = tg.dataset.tk, def = sliders().find(q => q[0] === k); let n = parseFloat(tg.value); if (!isFinite(n) || !def) return;
    n = Math.min(def[3], Math.max(def[2], n));
    if (k === 'vpk') { setDrive(n, tg); if (S.tube.vpk !== n && tg.type === 'range') tg.value = S.tube.vpk; return; }
    if (k === 'vmax') { setDriveMax(n, tg); if (S.tube.vmax !== n && tg.type === 'range') tg.value = S.tube.vmax; return; }
    setTube(k, n * def[5]); syncSlider(k);
    if (k === 'Iq') { if (t.bmode === 'cath') t.Rk = ''; else if (t.bmode === 'zener') t.Vz = ''; }
    if (isAx(k)) { drawPlate(); save(); } else quickTube();
  }
  else if (tg.dataset.tm) { const n = parseFloat(tg.value), k = tg.dataset.tm; if (TUBE.LIMIT_KEYS.includes(k) && tg.value.trim() === '') delete t.model[k]; else if (!isFinite(n) || n <= 0) return; else t.model[k] = n; t.key = 'custom'; const ps = $('#tPreset') || $('#sPreset'); if (ps) ps.value = 'custom'; quickTube(); }
  else if (tg.dataset.tt) { const n = parseFloat(tg.value); if (!isFinite(n)) return; t[tg.dataset.tt] = n * +tg.dataset.sc; if (tg.dataset.tt === 'Vg2ref' && n > 0) { if (t.fit) t.fit.vg2 = n; t.vg2Linked = true; } quickTube(); }
  else if (tg.dataset.tl) {
    const n = parseFloat(tg.value), k = tg.dataset.tl, L = t.lin; if (!isFinite(n) || !linSet(L, k, n * +tg.dataset.sc, linOwn(L, TUBE.isTri(t.model)))) return;
    L.auto = false; const a = $('#tLinAuto'); if (a) a.checked = false; quickTube();
  }
  else if (tg.dataset.tc) { const n = parseFloat(tg.value); if (!isFinite(n) || !t.img || !t.img.cal) return; t.img.cal[tg.dataset.tc] = n; drawPlate(); save(); }
  else if (tg.id === 'tOp') { t.img.op = +tg.value; drawPlate(); save(); }
});
tubeBand.addEventListener('change', e => {
  const tg = e.target, t = S.tube;
  if (tg.id === 'tOn') { t.on = tg.checked; renderInputs(); compute(); }
  else if (tg.id === 'tLink') { t.link = tg.checked; renderInputs(); compute(); }
  else if (tg.dataset.tk) { const def = sliders().find(q => q[0] === tg.dataset.tk); if (def) tg.value = +(S.tube[tg.dataset.tk] / def[5]).toPrecision(5); }
  else if (tg.id === 'tCurves') { t.curves = tg.value; renderTube(); drawPlate(); save(); }
  else if (tg.id === 'tLinM') { t.lin.method = tg.value; t.lin.auto = true; linMemo = ''; quickTube(); renderTube(); }
  else if (tg.id === 'tLinS') { t.lin.srow = tg.value; linMemo = ''; linModel(); quickTube(); renderTube(); }
  else if (tg.id === 'tLinAuto') { t.lin.auto = tg.checked; linMemo = ''; quickTube(); renderTube(); }
  else if (tg.dataset.tl) renderTube();
  else if (tg.id === 'tG2') { setG2Mode(t, tg.value); renderTube(); quickTube(); }
  else if (tg.id === 'tSameVs') { t.sameVs = tg.checked; if (t.sameVs) t.Vs = t.Vb; renderTube(); quickTube(); }
  else if (tg.id === 'tPreset') { if (setPreset(t, tg.value)) { renderTube(); quickTube(); } }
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
function setG2Mode(t, v) {
  const old = g2Mode(t); t.xmem = t.xmem || {}; if (old === 'ul' || old === 'wind') t.xmem[old] = t.x; t.g2mode = v;
  if (v === 'ul' || v === 'wind') t.x = t.xmem[v] ?? (v === 'ul' ? 0.43 : Math.min(1.5, Math.max(0.05, +t.x || 0.3)));
  if (v === 'wind' && t.sameVs) { t.sameVs = false; if (!(t.Vs > 0) || t.Vs === t.Vb) t.Vs = Math.round(t.Vb * 0.85 / 5) * 5; }
  linMemo = '';
}
// returns false when the library loader takes over (it re-renders itself)
function setPreset(t, v) { if (v.startsWith('lib:')) { libUse(v.slice(4), false); return false; } if (TUBE.PRESETS[v]) { t.model = { ...TUBE.PRESETS[v] }; t.key = v; } return true; }
function startCal() { calMode = 1; calPts = []; const m = $('#tMsg'); if (m) m.textContent = 'Calibration: click a point on the image whose voltage and current you know (for example the origin).'; }
tubeBand.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const t = S.tube;
  if (b.dataset.fam) { t.lin.on = false; t.famSel = b.dataset.fam; t.convAt = null; if (t.famSel !== 'own') { b.textContent = 'Fitting…'; setTimeout(() => { linMemo = ''; quickTube(); renderTube(); save(); }, 20); return; } linMemo = ''; quickTube(); renderTube(); save(); return; }
  if (b.id === 'tRefit') { t.convAt = { Vmax: +t.axV || 600, Vs: TUBE.isTri(t.model) ? 0 : (t.sameVs ? t.Vb : t.Vs) || t.Vb, Imax: +t.axI || 0.3 }; t.conv = null; b.textContent = 'Fitting…'; setTimeout(() => { linMemo = ''; quickTube(); renderTube(); save(); }, 20); return; }
  if (b.dataset.lin) { t.lin.on = b.dataset.lin === 'lin'; if (t.lin.on) { t.lin.auto = t.lin.auto !== false; linMemo = ''; } quickTube(); renderTube(); return; }
  if (b.dataset.linf) { t.lin.form = b.dataset.linf; renderTube(); save(); return; }
  if (b.id === 'tLinX') { linMemo = ''; [...LIN_KEYS, ...LIN_SCR].forEach(k => delete t.lin[k]); quickTube(); renderTube(); return; }
  if (b.id === 'tSnap') { t.snap = !t.snap; b.setAttribute('aria-pressed', String(t.snap)); b.style.cssText = t.snap ? 'background:var(--ink);color:var(--bg)' : ''; if (t.snap && onsetPk() != null) setDriveMax(onsetPk()); else t.atOnset = false; return; }
  if (b.id === 'tFitAx') { const a = autoAxes(); if (a) { t.axV = a.V; t.axI = a.I; syncSlider('axV'); syncSlider('axI'); drawPlate(); save(); } return; }
  if (b.dataset.ttab) { t.tab = b.dataset.ttab; renderTube(); if (t.tab === 'op') updateTubeView(); save(); return; }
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
  const qx = plateMap.X(tubeRes.P.Vb - (tubeRes.Vk || 0)), qy = plateMap.Y((tubeRes.Iq ?? tubeRes.P.Iq) * 1e3);
  if (Math.hypot(px - qx, py - qy) < 16) { dragQ = true; e.target.setPointerCapture(e.pointerId); e.preventDefault(); }
});
tubeBand.addEventListener('pointermove', e => {
  if (e.target.id !== 'cPlate' || !plateMap || !tubeRes) return;
  const [px, py] = canvasXY(e);
  if (!dragQ) { e.target.style.cursor = calMode ? 'crosshair' : Math.hypot(px - plateMap.X(tubeRes.P.Vb - (tubeRes.Vk || 0)), py - plateMap.Y((tubeRes.Iq ?? tubeRes.P.Iq) * 1e3)) < 16 ? 'grab' : 'default'; return; }
  const [V, I] = toData(px, py), t = S.tube;
  setTube('Vb', Math.round(Math.min(900, 0.98 * t.axV + (tubeRes.Vk || 0), Math.max(100, V + (tubeRes.Vk || 0))))); t.Iq = Math.round(Math.min(300, 0.98 * t.axI * 1e3, Math.max(1, I))) / 1e3;
  if (t.bmode === 'cath') t.Rk = ''; else if (t.bmode === 'zener') t.Vz = '';
  ['Vb', 'Iq'].forEach(syncSlider); quickTube();
});
const endDrag = () => { if (dragQ) { dragQ = false; schedule(); } };
tubeBand.addEventListener('pointerup', endDrag); tubeBand.addEventListener('pointercancel', endDrag);
function applyWindings() {
  const r = stageOut(); if (!r) return;
  const pp = S.topo === 'PP', x = r.P.x, c = r.P.c, wd = r.wind, f4 = v => +v.toFixed(4);
  const oldP = S.W.find(w => w.role === 'pri') || { d: 0.3 }, d = oldP.d;
  const outs = S.W.filter(w => w.role !== 'pri' && !/^(K[ab]?|G2[ab]?)$/.test(w.id));
  const md = TUBE.isTri(S.tube.model) ? 'pent' : g2Mode(S.tube), sepW = md === 'wind' && x > 0.001;
  const split = md === 'ul' && x > 0.005 && x < 0.995;
  // the primary carries the screen current only when the screen sits on its plate end (triode, or a 100 % tap); at a 0 % tap it comes straight from B+
  const plate = md === 'tri' || (md === 'ul' && x >= 0.995) ? wd.screenPart : wd.plate;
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
  // a separate screen winding: ratio k of the half primary, carrying the screen current, fed from its own supply
  const G2 = (id, sg) => ({ id, role: 'aux', spec: 'ratio', val: +(pp ? x / 2 : x).toFixed(4), d, st: 1, par: false, pol: 1, I: f4(wd.screen.ac), Idc: f4(sg * wd.screen.dc) });
  if (sepW) { if (pp) W.push(G2('G2a', 1), G2('G2b', -1)); else W.push(G2('G2', 1)); }
  W.push(...outs);
  const S0 = (outs.find(w => w.role === 'out') || outs[0] || {}).id || 'S';
  const A = (split ? 'Pa, Sa' : 'Pa') + (sepW ? ', G2a' : '') + (c > 0.001 ? ', Ka' : ''), B = (split ? 'Sb, Pb' : 'Pb') + (sepW ? ', G2b' : '') + (c > 0.001 ? ', Kb' : '');
  const G = (split ? 'P, Sg' : 'P') + (sepW ? ', G2' : '') + (c > 0.001 ? ', K' : '');
  let build = pp ? [A, S0, B, S0, A, S0, B].join(', ') : [G, S0, G, S0, G].join(', ');
  outs.filter(w => w.id !== S0).forEach(w => build += ', ' + w.id);
  S.W = W; S.build = build;
  renderInputs(); compute();
  $('#tApplyMsg').textContent = 'Applied: ' + W.map(w => w.id).join(', ') + '. Build order: ' + build + '. Edit freely below.';
}

// ---------- fit tube from a plot ----------
const FCOL = ['--acc', '--c2', '--c3', '--c4', '--c5', '--c6'];
const FIMGK = 'txdesign-fitimg-';
let fitCmp = null, fitImg = null, fitImgKey = null, fitCal = 0, fitCalPts = [], fitMap = null, fitDrag = null, fitRes = null;
function fitState() {
  const t = S.tube;
  if (t.fit && !t.fit.model) t.fit.model = 'koren';
  if (!t.fit) t.fit = { model: 'koren', kind: 'plate', type: t.model.type, vg2: 250, traces: [], cal: null, op: 0.6, active: 0, Vp0: t.Vb || 250, Vg0: -10, fam: { from: 0, step: -5, count: 6, N: 8 }, fitted: null, view: { x0: 0, x1: 600, y1: 400 } };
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
    const xa = F.kind === 'plate' ? Math.max(0, e.x0) : e.x0, xb = F.kind === 'plate' ? e.x1 : Math.min(0, e.x1);
    const u = i / (N - 1), x = F.kind === 'plate' ? xa + (xb - xa) * (0.02 + 0.95 * Math.pow(u, 1.5)) : xa + (xb - xa) * (0.03 + 0.94 * u);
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
    <label class="blk">Model family<select id="fModel">${LAB_FAMS.map(([k, l]) => `<option value="${k}" ${F.model === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <p class="note" style="margin:-4px 0 8px">${LAB_NOTE[F.model.startsWith('poly') ? 'poly' : F.model]}</p>
    <details open><summary>1 · Image and calibration</summary><div class="fields">
      <label class="full">Datasheet plot image<input type="file" id="fImg" accept="image/*"></label>
      <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="fCal">Calibrate: click 2 points</button><button class="btn" id="fImgClr">Remove image</button></div>
      ${c ? `<label>Point 1 ${plate ? 'V_p' : 'V_g1k'} (V)<input data-fc="V1" inputmode="decimal" value="${c.V1}"></label><label>Point 1 current (mA)<input data-fc="I1" inputmode="decimal" value="${c.I1}"></label><label>Point 2 ${plate ? 'V_p' : 'V_g1k'} (V)<input data-fc="V2" inputmode="decimal" value="${c.V2}"></label><label>Point 2 current (mA)<input data-fc="I2" inputmode="decimal" value="${c.I2}"></label>` : ''}
      ${!c ? `<label>${plate ? 'View V_p max' : 'View V_g1k min'} (V)<input data-fv="${plate ? 'x1' : 'gmin'}" inputmode="decimal" value="${plate ? F.view.x1 : (F.view.gmin || 60)}"></label><label>View I max (mA)<input data-fv="y1" inputmode="decimal" value="${F.view.y1}"></label>` : ''}
      <label class="full">Image opacity <b class="num" data-pctof="fOp">${Math.round(100 * F.op)} %</b><input type="range" id="fOp" min="0.1" max="1" step="0.05" value="${F.op}"></label>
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
    <div style="padding-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="fRun">${TR('Fit:')} ${esc(TR(labName(F.model)))}</button><button class="btn" id="fCmp">Compare all models</button></div>
  </div>
  <div class="tplot"><div class="fig" id="fFig" style="height:480px;touch-action:none;background:var(--panel);border:1px solid var(--rule);border-radius:10px"><canvas id="cFit" role="img" aria-label="Digitizing canvas: datasheet image, draggable trace points and model curves"></canvas></div>
    <div class="legend" id="fLegend"></div><p class="note" id="fMsg">${F.traces.length ? 'Drag the points onto the curves of the image. Dashed lines are the model.' : 'Load an image, calibrate it, then add a family of traces.'}</p><div id="fCmpBox">${cmpHTML()}</div></div>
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
    over: (g, X, Y, Y2, b) => {
      F.traces.forEach((tr, i) => tr.pts.forEach(p => { const px = X(p[0]), py = Y(p[1]); g.fillStyle = css('--panel'); g.strokeStyle = css(FCOL[i % 6]); g.lineWidth = i === F.active ? 2.5 : 1.5; g.beginPath(); g.arc(px, py, i === F.active ? 6 : 4.5, 0, 7); g.fill(); g.stroke(); }));
      g.font = '500 12px Geist, sans-serif'; g.textAlign = 'left';
      F.traces.forEach((tr, i) => { const p = tr.pts.reduce((a, b) => b[0] > a[0] ? b : a); g.fillStyle = css(FCOL[i % 6]); g.fillText((plate ? tr.vg1 + ' V' : tr.vp + ' V') + (tr.q !== 'ip' ? (tr.q === 'ig2' ? ' g2' : ' p+g2') : ''), Math.min(X(p[0]) + 8, b.x1 - 44), Y(p[1]) - 8); });
      if (fitCal) { g.fillStyle = css('--acc'); fitCalPts.forEach(p => { g.beginPath(); g.arc(p.px, p.py, 5, 0, 7); g.fill(); }); }
    }
  });
  $('#fLegend').innerHTML = legend([['--ink', 'Solid: your trace, interpolated (monotone cubic)'], ['--ink', 'Dashed: ' + (F.fitted ? 'fitted model' : 'current tube model'), 1]]).replace('class="legend"', 'style="display:contents"');
}
function fitPoints() {
  const F = fitState(), pts = [];
  F.traces.forEach((tr, i) => tr.pts.forEach(p => { const a = pointArgs(tr, p[0], F.kind); if (isFinite(p[1])) pts.push({ ...a, q: F.type === 'tri' ? 'ip' : tr.q, I: p[1] / 1e3, t: i }); }));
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
  const F = fitState(), cur = S.tube.model, fit = F.fitted, keys = ['mu', 'ex', 'kg1', ...(F.type === 'pent' ? ['kg2'] : []), 'kp', 'kvb'], pv = v => isFinite(+v) ? +(+v).toPrecision(4) : '—';
  const kor = !fit || famOf(fit) === 'koren';
  const nm = { mu: 'μ', ex: 'exponent', kg1: 'k_G1', kg2: 'k_G2', kp: 'k_P', kvb: 'k_VB' };
  const ds = dataSmallSignal(), vg2 = ds ? ds.vg2 : F.vg2, ms = modelSmallSignal(fit || cur, vg2);
  el.innerHTML = `<h3>Model parameters${fit ? ': ' + esc(labName(fitRes && fitRes.fam || F.model)) : ''}</h3>` + (kor ? tbl(['', 'Tube stage now', 'Fitted'], keys.map(k => [nm[k], famOf(cur) === 'koren' ? pv(cur[k]) : '—', fit ? pv(fit[k]) : '—'])) : tbl(['', 'Fitted'], famParams(fit))) +
    (fitRes && !fitRes.err ? `<p class="note">RMS error ${fx(fitRes.rms * 1e3, 2)} mA, worst point ${fx(fitRes.max * 1e3, 2)} mA, over ${fitRes.n} points.</p>` : fitRes && fitRes.err ? `<p class="fatal">${esc(fitRes.err)}</p>` : '') +
    (fit ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0;align-items:flex-end"><button class="btn pri" id="fUse">Use the fitted model in the tube stage</button><label style="display:flex;flex-direction:column;font-size:.85em">Library name<input id="fLibName" value="${esc(F.libName || '')}" placeholder="e.g. EL34 JJ, my curves"></label><button class="btn" id="fLib">Save to the tube library</button></div>` : '') +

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
const LAB_FAMS = [['koren', 'Koren (physical law, 5–6 parameters)'], ['ayumi', 'Ayumi (3/2 law, remote cutoff, diode line; 6–8 parameters)'], ['cl', 'Child–Langmuir (3/2 law; 2 parameters, pentode 5)'], ['pow', 'Power law with knee (4–6 parameters)'], ['poly2', 'Polynomial surface, degree 2'], ['poly3', 'Polynomial surface, degree 3'], ['poly4', 'Polynomial surface, degree 4'], ['table', 'Interpolated table (your traces as drawn)']];
const LAB_NOTE = {
  ayumi: 'Ayumi Nakabayashi’s formulation: the 3/2 law above a shifted grid voltage, a separate power law toward remote cutoff, the diode line limiting current at low plate voltage, and for pentodes a plate/screen split with a knee. Close everywhere for most tubes.',
  cl: 'The Child–Langmuir 3/2 law, I = K·(v_g1 + v_x/μ)^(3/2): the physics of a space-charge-limited diode. Pentodes add a plate share and a knee (the Leach/Rydel form). Few parameters, honest about what it ignores.',
  koren: 'Physical model: smooth, few parameters, and it extrapolates sensibly beyond the traced area. The best default for design work.',
  pow: 'I = K·(v_g1 + v_x/μ + V_0)^x, with a knee factor and plate slope for pentodes. Simple and smooth; weaker near cutoff and at the knee.',
  poly: 'Least-squares surface in the control voltage and V_p. Close inside the traced area; it can bend wrongly outside it, so trace the whole region the load line visits.',
  table: 'No fit: monotone interpolation along and between your plate traces at one screen voltage. Exact on the data and only valid inside the traced grid voltages.' };
const labName = f => (LAB_FAMS.find(q => q[0] === f) || [0, f])[1].replace(/ \(.*\)$/, '');
function labFinish(M0, F, fam) {
  // ratings from the tube now in use; μ (for grid steps and cutoff) estimated where the family has none
  const M = { ...M0 }, cur = S.tube.model; ['Pa', 'Pg2', 'Vh', 'Ih', ...TUBE.LIMIT_KEYS].forEach(k => { if (M[k] == null && cur[k] != null) M[k] = cur[k]; });
  M.fam = fam;
  if (!(M.mu > 0)) {
    const tri = TUBE.isTri(M), vp = +F.Vp0 || 250, vg2 = F.vg2 === 'P' ? vp : (+F.vg2 || 250), g0 = +F.Vg0 || -10, I = (g, v2, p) => TUBE.currents(M, g, v2, p)[0];
    const gm = (I(g0 + 0.1, vg2, vp) - I(g0 - 0.1, vg2, vp)) / 0.2, gx = tri ? (I(g0, vg2, vp + 2) - I(g0, vg2, vp - 2)) / 4 : (I(g0, vg2 + 2, vp) - I(g0, vg2 - 2, vp)) / 4;
    const mu = gm / gx; M.mu = isFinite(mu) && mu > 1 && mu < 300 ? +mu.toPrecision(3) : (M.mus || (tri ? 5 : 10));
  }
  return M;
}
function famDescribe(M) {
  const f = M.type, t = TUBE.isTri(M) ? 'triode' : 'pentode';
  if (f === 'ayumi') return `Ayumi ${t}: C ${(+M.C).toPrecision(4)}, μ ${fx(M.mu, 2)}, grid offset ${fx(M.G0, 3)} V, remote-cutoff exponent ${fx(M.e2, 3)} with μ₂ ${fx(M.mu2, 2)}, diode line K_d ${(+M.Kd).toPrecision(4)}${t === 'pentode' ? `, screen share ${fx(M.Y2, 3)}/${fx(M.Y3, 3)}, E_A ${fx(M.EA, 0)} V` : ''}.`;
  if (f === 'cl') return `Child–Langmuir ${t}: K ${(+M.K).toPrecision(4)} A/V^1.5, μ ${fx(M.mu, 2)}${t === 'pentode' ? `, plate μ_p ${fx(M.mup, 1)}, knee V_sat ${fx(M.Vk, 1)} V, plate share s_p ${fx(M.alpha, 3)}` : ''}.`;
  if (f === 'pow') return `Power-law ${t}: K ${(+M.K).toPrecision(3)}, μ ${fx(M.mu, 2)}, exponent ${fx(M.ex, 3)}, V_0 ${fx(M.V0, 2)} V${M.Vk ? `, knee ${fx(M.Vk, 1)} V, λ ${(+M.lam).toPrecision(3)} /V` : ''}.`;
  if (f === 'poly') return `Degree-${M.deg} polynomial ${t} surface, ${M.c.length} coefficients${t === 'pentode' ? `, screen μ_s ${fx(M.mus, 1)} about ${fx(M.V2r, 0)} V` : ''}; μ ≈ ${fx(M.mu, 1)}.`;
  if (f === 'table') return `Interpolated ${t} table: ${M.tr.length} traces from ${fx(Math.min(...M.tr.map(q => q.g)), 1)} V to ${fx(Math.max(...M.tr.map(q => q.g)), 1)} V${t === 'pentode' ? ` at V_g2 ${fx(M.V2r, 0)} V (μ_s ${fx(M.mus, 1)} for other screen voltages)` : ''}; μ ≈ ${fx(M.mu, 1)}.`;
  if (f === 'lin') return 'Linear model.';
  return 'Koren model.';
}
function famParams(M) {
  const pv = v => isFinite(+v) ? +(+v).toPrecision(4) : '—';
  if (M.type === 'ayumi') return [['C (A/V^1.5)', (+M.C).toExponential(4)], ['μ', pv(M.mu)], ['grid offset V_G0 (V)', pv(M.G0)], ['cutoff exponent e_2', pv(M.e2)], ['μ_2', pv(M.mu2)], ['diode line K_d', (+M.Kd).toExponential(4)], ...(TUBE.isTri(M) ? [] : [['screen share Y_2 / Y_3', `${pv(M.Y2)} / ${pv(M.Y3)}`], ['plate slope E_A (V)', pv(M.EA)]])];
  if (M.type === 'cl') return [['K (A/V^1.5)', (+M.K).toExponential(4)], ['μ', pv(M.mu)], ...(TUBE.isTri(M) ? [] : [['plate μ_p', pv(M.mup)], ['knee V_sat (V)', pv(M.Vk)], ['plate share s_p', pv(M.alpha)]])];
  if (M.type === 'pow') return [['K (A/V^γ)', (+M.K).toExponential(3)], ['μ', pv(M.mu)], ['exponent γ', pv(M.ex)], ['offset V_0 (V)', pv(M.V0)], ...(M.Vk ? [['knee V_sat (V)', pv(M.Vk)], ['plate slope λ (1/V)', pv(M.lam)], ['k_G2', pv(M.kg2)]] : [])];
  if (M.type === 'poly') return [['degree', M.deg], ['coefficients', M.c.length], ['μ (estimated)', pv(M.mu)], ...(TUBE.isTri(M) ? [] : [['screen μ_s', pv(M.mus)], ['reference V_g2 (V)', pv(M.V2r)], ['I_g2 / I_p', pv(M.k2)]])];
  if (M.type === 'table') return [['traces', M.tr.length], ['points', M.tr.reduce((a, q) => a + q.xs.length, 0)], ['grid range (V)', `${pv(Math.min(...M.tr.map(q => q.g)))} to ${pv(Math.max(...M.tr.map(q => q.g)))}`], ['μ (estimated)', pv(M.mu)], ...(TUBE.isTri(M) ? [] : [['reference V_g2 (V)', pv(M.V2r)]])];
  return [];
}
function cmpHTML() {
  if (!fitCmp || fitCmp.key !== key) return '';
  const ok = fitCmp.rows.filter(r => !r.err), best = ok.length ? ok.reduce((a, b) => a.rms <= b.rms ? a : b) : null, bestP = ok.filter(r => r.fam !== 'table').reduce((a, b) => !a || b.rms < a.rms ? b : a, null);
  return `<h3>All models on your points</h3>` + `<div class="scroll"><table class="res cmp"><tr><th></th><th style="text-align:left">Model</th><th>Parameters</th><th>RMS error</th><th>Worst point</th><th></th></tr>` +
    fitCmp.rows.map(r => r.err ? `<tr><td></td><td style="text-align:left">${esc(labName(r.fam))}</td><td colspan="4" class="note">${esc(r.err)}</td></tr>` :
      `<tr><td><button class="btn" data-cmp-use="${r.fam}" aria-pressed="${fitState().model === r.fam}">Use</button></td><td style="text-align:left">${esc(labName(r.fam))}${r === bestP ? '<div class="note">closest fitted model</div>' : ''}${r.fam === 'table' ? '<div class="note">exact on the data, no extrapolation</div>' : ''}</td><td class="num">${r.k}</td><td class="num">${fx(r.rms * 1e3, 2)} mA</td><td class="num">${fx(r.max * 1e3, 2)} mA</td><td><button class="btn" data-cmp-lib="${r.fam}" aria-label="Save ${esc(labName(r.fam))} to the library">Save</button></td></tr>`).join('') + `</table></div>` +
    `<p class="note">A closer fit with more parameters is not always better: compare the curves between and beyond your traces, where the load line also runs. The table is exact on the points by construction.</p>`;
}
function fitStart(F) {
  const start = { ...(F.fitted || S.tube.model) }; if (F.type !== start.type) Object.assign(start, F.type === 'tri' ? { kvb: 300 } : { kvb: 20 });
  return start;
}
function labOne(F, fam, pts) {
  if (fam === 'table' && F.kind !== 'plate') return { err: 'The interpolated table is built from plate-curve traces; switch the plot type to plate curves.' };
  const r = TUBE.fitFamily(fam, F.type, pts, fitStart(F), F.traces);
  return r.err ? r : { ...r, n: pts.length, fam, M: labFinish(r.M, F, fam) };
}
function fitRun() {
  const F = fitState(), pts = fitPoints(), r = labOne(F, F.model, pts);
  fitRes = r; fitCmp = fitCmp && fitCmp.key === key ? fitCmp : null;
  if (!r.err) F.fitted = r.M;
  save(); renderTube();
}
function fitCompare() {
  const F = fitState(), pts = fitPoints();
  fitCmp = { key, rows: LAB_FAMS.map(([fam]) => { try { return labOne(F, fam, pts); } catch (e) { return { err: e.message, fam }; } }).map((r, i) => ({ ...r, fam: LAB_FAMS[i][0] })) };
  save(); renderTube();
}
// events
tubeBand.addEventListener('input', e => {
  const tg = e.target; if (!S.tube || S.tube.tab !== 'fit') return; const F = fitState();
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : null; };
  if (tg.dataset.fc) { const n = num(tg.value); if (n == null || !F.cal) return; F.cal[tg.dataset.fc] = n; fitDraw(); fitTransferDraw(); save(); }
  else if (tg.dataset.fv) { const n = num(tg.value); if (n == null || n === 0) return; F.view[tg.dataset.fv] = Math.abs(n); fitDraw(); save(); }
  else if (tg.dataset.fa) { const n = num(tg.value); if (n == null) return; F.fam[tg.dataset.fa] = n; save(); }
  else if (tg.dataset.fs) { const v = tg.dataset.fs === 'vg2' && /^p$/i.test(tg.value.trim()) ? 'P' : num(tg.value); if (v == null) return; F[tg.dataset.fs] = v; if (tg.dataset.fs === 'vg2' && v !== 'P' && v > 0) { S.tube.Vg2ref = v; S.tube.vg2Linked = true; } if (tg.dataset.fs !== 'vg2') { fitReadoutSoft(); } save(); }
  else if (tg.id === 'fOp') { F.op = +tg.value; fitDraw(); save(); }
  else if (tg.id === 'fLibName') { F.libName = tg.value; save(); }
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
  else if (tg.id === 'fType') { F.type = tg.value; F.fitted = null; fitRes = null; fitCmp = null; renderTube(); save(); }
  else if (tg.id === 'fModel') { F.model = tg.value; const hit = fitCmp && fitCmp.key === key && fitCmp.rows.find(r => r.fam === F.model && !r.err); if (hit) { F.fitted = hit.M; fitRes = hit; } renderTube(); save(); }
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
  else if (b.id === 'fCmp') { const m = $('#fMsg'); if (m) m.textContent = 'Fitting every model family…'; b.disabled = true; setTimeout(fitCompare, 20); }
  else if (b.dataset.cmpUse) { const r = fitCmp && fitCmp.rows.find(q => q.fam === b.dataset.cmpUse); if (r && !r.err) { F.model = r.fam; F.fitted = r.M; fitRes = r; renderTube(); save(); } }
  else if (b.dataset.cmpLib) { const r = fitCmp && fitCmp.rows.find(q => q.fam === b.dataset.cmpLib); if (r && !r.err) { const nm = (($('#fLibName') || {}).value || '').trim() || 'Fitted'; libSave(tubeEntry(nm + ' · ' + labName(r.fam), '', r.M)); } }
  else if (b.id === 'fLib') { if (F.fitted) { const nm = (($('#fLibName') || {}).value || '').trim() || 'Fitted'; libSave(tubeEntry(nm, '', F.fitted)); } }
  else if (b.id === 'fUse') { const t = S.tube, f = F.fitted, keep = {}; ['Pa', 'Pg2', 'Vh', 'Ih', ...TUBE.LIMIT_KEYS].forEach(k => { if (t.model[k] != null) keep[k] = t.model[k]; }); t.model = { ...keep, ...f, name: f.name || 'Fitted' }; t.key = 'custom'; t.tab = 'op'; linMemo = ''; renderTube(); quickTube(); }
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

// ---------- core, bobbin and winding drawing ----------
const coreBand = $('#coreBand');
let coreRes = null, coreHits = [];
const EI_SIZES = [['EI-48', 16], ['EI-57', 19], ['EI-66', 22], ['EI-76', 25.4], ['EI-84', 28], ['EI-96', 32], ['EI-105', 35], ['EI-114', 38], ['EI-120', 40], ['EI-133', 44.45], ['EI-150', 50], ['EI-168', 56], ['EI-192', 64]];
function coreSliders() { return coreSliders0().map(slR('core.')); }
function coreSliders0() {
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
  const sl = coreSliders().map(([p, l0, mn, mx, st]) => { const v = getP(p), um = /\s*\(([^)]+)\)$/.exec(l0), u = um ? um[1] : 'ratio', l = um ? l0.slice(0, um.index) : l0; return `<div class="sl"><label for="cs_${p.replace('.', '_')}">${l}</label><div class="slr"><input type="range" id="cs_${p.replace('.', '_')}" data-cp="${p}" min="${mn}" max="${mx}" step="${st}" value="${v}"><input class="sv" id="cn_${p.replace('.', '_')}" data-cp="${p}" inputmode="decimal" autocomplete="off" value="${v}" aria-label="${l} (${u})"><span class="svu">${u}</span></div></div>`; }).join('');
  coreBand.dataset.cid = 'band-core'; coreBand.classList.toggle('closed', isClosed('band-core'));
  coreBand.innerHTML = `<div class="thead">${bandHead('band-core', 'Core, bobbin and windings to scale')}<span class="note">Hover or tap a winding section for its details. Sliders here and the Core / Wire boxes below are the same settings.</span></div>
  <div class="tgrid"><div class="tctl">${sz}${sl}</div>
  <div class="tplot"><div class="fig" id="cFigCore" style="height:430px;background:var(--panel);border:1px solid var(--rule);border-radius:10px"><canvas id="cCore" role="img" aria-label="Core, bobbin and winding sections drawn to scale"></canvas></div>
    <div class="row" style="padding:8px 0 0"><button class="btn" id="cInsT" aria-pressed="${uiPref.showIns !== false}">${uiPref.showIns !== false ? 'Hide' : 'Show'} bobbin and insulation</button></div>
    <div class="legend" id="cLegend"></div><p class="note" id="cHover">Hover a section.</p></div>
  <div class="tread" id="cRead"></div></div>`;
  const cv = $('#cCore'); if (cv) cro.observe(cv);
  if (coreRes) drawCore(coreRes);
}
const cro = new ResizeObserver(() => { if (coreRes) drawCore(coreRes); });
coreBand.addEventListener('click', e => { const b = e.target.closest('#cInsT'); if (!b) return; uiPref.showIns = uiPref.showIns === false; saveUI(); b.setAttribute('aria-pressed', String(uiPref.showIns)); b.textContent = (uiPref.showIns ? 'Hide' : 'Show') + ' bobbin and insulation'; if (coreRes) drawCore(coreRes); });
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
  const showI = uiPref.showIns !== false, steel = css('--c6'), bg = css('--panel'), bob = showI ? css('--bob') : bg, insC = showI ? css('--insu') : bg;
  // insulation: wrap over the last section, between sections, between layers (front view rectangles / plan view rings)
  const gaps = []; secs.forEach((s, i) => { if (i) gaps.push([secs[i - 1].x1 * mm, s.x0 * mm]); s.layers.forEach((L, q) => { if (q) gaps.push([s.layers[q - 1].x1 * mm, L.x0 * mm]); }); });
  if (secs.length) gaps.push([secs[secs.length - 1].x1 * mm, build]);
  coreHits = [];
  const narrow = W < 640, pad = 46, fig = $('#cFigCore');
  if (narrow && fig.clientHeight < 600) { fig.style.height = '660px'; return; }
  if (!narrow && fig.clientHeight > 500) { fig.style.height = '430px'; return; }
  const T = 46, L = 58, G = 100, R = narrow ? 104 : 76;
  const colOf = k => css(WCOL[k % 6]);
  g.font = '12px Geist, sans-serif';
  if (geo.type === 'EI') {
    const a = geo.a * mm, w = geo.w * mm, h = geo.h * mm, Sd = geo.S * mm, marg = S.ins.marg;
    const fw = 2 * a + 2 * w, fh = h + a, pw = fw, ph = Sd + 2 * build;
    const availW = narrow ? W - L - R : (W - L - G - R) / 2, availH = narrow ? (H - 2 * T - 80) / 2 : H - T - 56;
    const sc = narrow ? Math.min(availW / fw, availH / fh, availH / ph) : Math.min(availW / fw, availH / Math.max(fh, ph));
    const fx0 = L, fy0 = T, px0 = narrow ? L : L + availW + G, py0 = narrow ? T + fh * sc + 46 + T : T;
    // front view: x from centre of the centre leg, y downwards from top of the lamination
    const FX = x => fx0 + (x + a + w) * sc, FY = y => fy0 + (fh - y) * sc;
    g.fillStyle = ink; g.textAlign = 'left'; g.font = '500 13px Geist, sans-serif'; g.fillText(TR('Front view (lamination)'), fx0, fy0 - 28); g.font = '12px Geist, sans-serif';
    g.globalAlpha = 0.35; g.fillStyle = steel; g.fillRect(FX(-a - w), FY(fh), fw * sc, fh * sc); g.globalAlpha = 1;
    [[-a / 2 - w, -a / 2], [a / 2, a / 2 + w]].forEach(([x1, x2]) => { g.fillStyle = bg; g.fillRect(FX(x1), FY(a / 2 + h), (x2 - x1) * sc, h * sc); });
    g.strokeStyle = ink; g.lineWidth = 1.2; g.strokeRect(FX(-a - w), FY(fh), fw * sc, fh * sc);
    [[-a / 2 - w, -a / 2], [a / 2, a / 2 + w]].forEach(([x1, x2]) => g.strokeRect(FX(x1), FY(a / 2 + h), (x2 - x1) * sc, h * sc));
    g.setLineDash([4, 3]); g.beginPath(); g.moveTo(FX(-a - w), FY(a / 2)); g.lineTo(FX(a + w), FY(a / 2)); g.stroke(); g.setLineDash([]);
    // bobbin and sections in both windows
    [1, -1].forEach(sd => {
      const X = d => FX(sd * (a / 2 + d));
      g.globalAlpha = showI ? 0.85 : 0; g.fillStyle = bob;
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
        if (showI) s.layers.forEach((L, q) => { if (!q) return; const p0 = s.layers[q - 1].x1 * mm, p1 = L.x0 * mm; g.fillStyle = insC; g.fillRect(Math.min(X(p0), X(p1)), FY(y1), Math.max(1, Math.abs(X(p1) - X(p0))), (y1 - y0) * sc); });
        coreHits.push({ s, i, x: Math.min(X(x0), X(x1)), y: FY(y1), w: Math.abs(X(x1) - X(x0)), h: (y1 - y0) * sc });
      });
      if (showI) { const yA = a / 2 + Math.min(marg, 1.5), yB = a / 2 + h - Math.min(marg, 1.5);
        gaps.forEach(([p0, p1], gi) => { const isWrap = gi === gaps.length - 1, inLayer = !isWrap && secs.some(s => s.layers.some((L, q) => q && Math.abs(L.x0 * mm - p1) < 1e-6));
          if (inLayer) return; g.fillStyle = insC; g.fillRect(Math.min(X(p0), X(p1)), FY(yB), Math.max(1, Math.abs(X(p1) - X(p0))), (yB - yA) * sc); }); }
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
    g.fillStyle = ink; g.textAlign = 'left'; g.font = '500 13px Geist, sans-serif'; g.fillText(TR('Plan section through the window'), px0, py0 - 28); g.font = '12px Geist, sans-serif';
    [[-a - w, -a / 2 - w], [-a / 2, a / 2], [a / 2 + w, a + w]].forEach(([x1, x2]) => { g.globalAlpha = 0.35; g.fillStyle = steel; g.fillRect(PX(x1), PY(Sd / 2), (x2 - x1) * sc, Sd * sc); g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = 1.2; g.strokeRect(PX(x1), PY(Sd / 2), (x2 - x1) * sc, Sd * sc); });
    const ring = (d, fill) => { roundRect(g, PX(-a / 2 - d), PY(Sd / 2 + d), (a + 2 * d) * sc, (Sd + 2 * d) * sc, d * sc); g.fillStyle = fill; g.fill(); };
    ring(build, insC);
    for (let i = secs.length - 1; i >= 0; i--) { const s = secs[i]; g.globalAlpha = 0.8; ring(s.x1 * mm, colOf(s.k)); g.globalAlpha = 1; ring(s.x0 * mm, i ? insC : bg);
      if (showI) s.layers.forEach((L, q) => { if (!q) return; const p0 = s.layers[q - 1].x1 * mm, p1 = L.x0 * mm, d = (p0 + p1) / 2; roundRect(g, PX(-a / 2 - d), PY(Sd / 2 + d), (a + 2 * d) * sc, (Sd + 2 * d) * sc, d * sc); g.strokeStyle = insC; g.lineWidth = Math.max(1, (p1 - p0) * sc); g.stroke(); });
      coreHits.push({ s, i, ring: true, cx0: PX(-a / 2), cy0: PY(Sd / 2), cw: a * sc, ch: Sd * sc, d0: s.x0 * mm * sc, d1: s.x1 * mm * sc }); }
    if (secs.length) ring(secs[0].x0 * mm, bg);
    g.globalAlpha = showI ? 0.85 : 1; ring(tb, bob); g.globalAlpha = 1; ring(0, bg);
    g.globalAlpha = 0.35; g.fillStyle = steel; g.fillRect(PX(-a / 2), PY(Sd / 2), a * sc, Sd * sc); g.globalAlpha = 1; g.strokeStyle = ink; g.strokeRect(PX(-a / 2), PY(Sd / 2), a * sc, Sd * sc);
    dimLine(g, PX(a + w) + 10, PY(Sd / 2), PX(a + w) + 10, PY(-Sd / 2), 'S ' + fx(Sd, 1), 1);
    dimLine(g, PX(a + w) + (narrow ? 66 : 50), PY(ph / 2), PX(a + w) + (narrow ? 66 : 50), PY(-ph / 2), fx(ph, 1), 1);
    dimLine(g, PX(a / 2), PY(-ph / 2) + 14, PX(a / 2 + build), PY(-ph / 2) + 14, 'build ' + fx(build, 1));
  } else {
    const OD = geo.OD * mm, ID = geo.ID * mm, HT = geo.HT * mm, ro = OD / 2, ri = ID / 2;
    const tw = OD + 2 * build, availW = narrow ? W - L - R : (W - L - G - R) / 2, availH = narrow ? (H - 2 * T - 80) / 2 : H - T - 56;
    const cw = ro + build + 2, chh = HT + 2 * build;
    const sc = Math.min(availW / tw, availH / tw), sc2 = Math.min(availW / cw, availH / chh);
    const cx = L + availW / 2, cy = T + tw * sc / 2;
    g.fillStyle = ink; g.textAlign = 'left'; g.font = '500 13px Geist, sans-serif'; g.fillText('Top view', L, T - 28); g.font = '12px Geist, sans-serif';
    const disc = (rad, fill) => { g.beginPath(); g.arc(cx, cy, Math.max(0, rad) * sc, 0, 7); g.fillStyle = fill; g.fill(); };
    disc(ro + build, insC);
    for (let i = secs.length - 1; i >= 0; i--) { const s = secs[i]; g.globalAlpha = 0.8; disc(ro + s.x1 * mm, colOf(s.k)); g.globalAlpha = 1; disc(ro + s.x0 * mm, i ? insC : bg); }
    if (showI) { disc(ro + tb, bob); }
    disc(ro, bg); g.globalAlpha = 0.35; disc(ro, steel); g.globalAlpha = 1; if (showI) { disc(ri, bob); disc(ri - tb, bg); } else disc(ri, bg);
    for (let i = 0; i < secs.length; i++) { const s = secs[i]; g.globalAlpha = 0.8; disc(ri - s.x0 * mm, colOf(s.k)); g.globalAlpha = 1; disc(ri - s.x1 * mm, i < secs.length - 1 ? insC : (showI ? insC : bg)); }
    if (showI && secs.length) disc(ri - build, bg);
    g.strokeStyle = ink; g.lineWidth = 1.2; [ro, ri].forEach(rad => { g.beginPath(); g.arc(cx, cy, rad * sc, 0, 7); g.stroke(); });
    dimLine(g, cx - ro * sc, cy + tw * sc / 2 + 14, cx + ro * sc, cy + tw * sc / 2 + 14, 'OD ' + fx(OD, 1));
    dimLine(g, cx - ri * sc, cy, cx + ri * sc, cy, 'ID ' + fx(ID, 1));
    dimLine(g, cx - Math.max(0, ri - build) * sc, cy + 18, cx + Math.max(0, ri - build) * sc, cy + 18, 'hole ' + fx(Math.max(0, ID - 2 * build), 1));
    // radial cross-section: x = distance from the axis
    const x0 = narrow ? L : L + availW + G, y0 = narrow ? T + tw * sc + 46 + T + chh * sc2 / 2 : T + chh * sc2 / 2;
    const X = rr => x0 + rr * sc2, Y = z => y0 - z * sc2;
    g.fillStyle = ink; g.textAlign = 'left'; g.font = '500 13px Geist, sans-serif'; g.fillText(`Cross-section, axis at left${sc2 / sc > 1.05 ? ' (enlarged ×' + fx(sc2 / sc, 1) + ')' : ''}`, x0, Y(chh / 2) - 28); g.font = '12px Geist, sans-serif';
    g.strokeStyle = css('--mute'); g.setLineDash([6, 4]); g.beginPath(); g.moveTo(X(0), Y(chh / 2 + 4)); g.lineTo(X(0), Y(-chh / 2 - 4)); g.stroke(); g.setLineDash([]);
    const ring = (d, fill) => { roundRect(g, X(ri - d), Y(HT / 2 + d), (ro - ri + 2 * d) * sc2, (HT + 2 * d) * sc2, d * sc2); g.fillStyle = fill; g.fill(); };
    ring(build, insC);
    for (let i = secs.length - 1; i >= 0; i--) { const s = secs[i]; g.globalAlpha = 0.8; ring(s.x1 * mm, colOf(s.k)); g.globalAlpha = 1; ring(s.x0 * mm, i ? insC : bg);
      if (showI) s.layers.forEach((L, q) => { if (!q) return; const p0 = s.layers[q - 1].x1 * mm, p1 = L.x0 * mm, d = (p0 + p1) / 2; roundRect(g, X(ri - d), Y(HT / 2 + d), (ro - ri + 2 * d) * sc2, (HT + 2 * d) * sc2, d * sc2); g.strokeStyle = insC; g.lineWidth = Math.max(1, (p1 - p0) * sc2); g.stroke(); });
      coreHits.push({ s, i, ring: true, cx0: X(ri), cy0: Y(HT / 2), cw: (ro - ri) * sc2, ch: HT * sc2, d0: s.x0 * mm * sc2, d1: s.x1 * mm * sc2 }); }
    if (secs.length) ring(secs[0].x0 * mm, bg);
    g.globalAlpha = showI ? 0.85 : 1; ring(tb, bob); g.globalAlpha = 1; ring(0, bg);
    g.globalAlpha = 0.35; g.fillStyle = steel; g.fillRect(X(ri), Y(HT / 2), (ro - ri) * sc2, HT * sc2); g.globalAlpha = 1; g.strokeStyle = ink; g.strokeRect(X(ri), Y(HT / 2), (ro - ri) * sc2, HT * sc2);
    dimLine(g, X(0), Y(-chh / 2) + 34, X(Math.max(0, ri - build)), Y(-chh / 2) + 34, 'hole r ' + fx(Math.max(0, ri - build), 1));
    dimLine(g, X(ri), Y(-chh / 2) + 14, X(ro), Y(-chh / 2) + 14, fx(ro - ri, 1));
    dimLine(g, X(ro + build) + 10, Y(HT / 2), X(ro + build) + 10, Y(-HT / 2), 'HT ' + fx(HT, 1), 1);
  }
  const used = [...new Set(secs.map(s => s.k))];
  $('#cLegend').innerHTML = legend([...used.map(k => [WCOL[k % 6], esc(r.W[k].id)]), ...(showI ? [['--bob', geo.type === 'EI' ? `Bobbin ${fx(tb, 2)} mm` : `Core wrap ${fx(tb, 2)} mm`], ['--insu', `Insulation: layers ${fx(S.ins.tl, 2)}, sections ${fx(S.ins.ts, 2)}, outer wrap ${fx(S.ins.to, 2)} mm`]] : []), ['--c6', 'Core steel']]).replace('class="legend"', 'style="display:contents"');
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

// ---------- notes ----------
$('#notes').innerHTML = `
<p><b>Assumptions.</b> Quasi-static Maxwell (no displacement current), uniform B over the core section, uniform H along each path segment. Consumer convention: v<sub>k</sub> = R<sub>k</sub>i<sub>k</sub> + dλ<sub>k</sub>/dt, Σ N<sub>k</sub>i<sub>k</sub> = H<sub>c</sub>l<sub>c</sub> + B l<sub>g</sub>/(μ₀F<sub>f</sub>).</p>
<p><b>Flux.</b> B<sub>ac</sub> = √2·V/(ωN<sub>p</sub>A<sub>c</sub>) at the lowest full-power frequency (output) or line frequency (power). DC bias B<sub>dc</sub> solves Σ N<sub>k</sub>I<sub>dc,k</sub> = H(B)l<sub>c</sub> + B l<sub>g</sub>/(μ₀F<sub>f</sub>). Fringing F<sub>f</sub> = 1 + (g/√A<sub>c</sub>)·ln(2G/g), g = l<sub>g</sub>/2.</p>
<p><b>Material.</b> B = μ₀H + J(H), J = μ₀M = J<sub>s</sub>·u/(1+u<sup>p</sup>)<sup>1/p</sup>, u = χ(H)μ₀H/J<sub>s</sub>, χ(H) = χ<sub>m</sub> − (χ<sub>m</sub>−χ<sub>i</sub>)e<sup>−|H|/H<sub>r</sub></sup>. So N i<sub>m</sub> = (B/μ₀)(l<sub>c</sub>+l<sub>g</sub>/F<sub>f</sub>) − M l<sub>c</sub>: the vacuum term minus what the material supplies.</p>
<p><b>Incremental permeability (empirical).</b> μ<sub>Δ</sub> = μ<sub>rev</sub> + (μ<sub>a</sub>(B<sub>ac</sub>) − μ<sub>i</sub>)·e<sup>−H<sub>dc</sub>/H<sub>r</sub></sup>, μ<sub>rev</sub> = 1 + (μ<sub>i</sub>−1)(1 − (J<sub>dc</sub>/J<sub>s</sub>)²). Without DC it equals the amplitude permeability μ<sub>a</sub> = B/μ₀H. L = N²/(l<sub>c</sub>/(μ₀μ<sub>Δ</sub>A<sub>c</sub>) + l<sub>g</sub>/(μ₀F<sub>f</sub>A<sub>c</sub>)).</p>
<p><b>Lamination eddy currents.</b> Diffusion across a sheet of thickness d gives μ<sub>eff</sub> = μ·tanh(Γ<sub>e</sub>)/Γ<sub>e</sub>, Γ<sub>e</sub> = (1+j)d/2δ, δ = √(2ρ/ωμ₀μ). Used in the frequency response; its low-frequency limit is the classical loss π²σd²f²B²/6 per m³.</p>
<p><b>Core loss.</b> P = k<sub>h</sub> f B<sup>β</sup> + π²d²f²B²/(6ρ·density) + k<sub>ex</sub>(fB)<sup>1.5</sup> W/kg, sinusoidal flux.</p>
<p><b>Leakage.</b> F(z) = ampere-turns enclosed from the core outward; W = ½μ₀∫F(z)²·g(z)dz with g = MLT(z)/window height (EI) or g = (1/2π)[h/r<sub>i</sub> + h/r<sub>o</sub> + 2ln(r<sub>o</sub>/r<sub>i</sub>)] (toroid); L = 2W/i². Parallel sections are assumed to share current equally.</p>
<p><b>Copper.</b> R<sub>dc</sub> = ρ(T)·N·MLT/A. Per layer: P = (R<sub>layer</sub>/n²)·Δ[(F<sub>a</sub>²+F<sub>b</sub>²)G₁ − 4F<sub>a</sub>F<sub>b</sub>G₂], Δ = (h/δ)√η, h = (√π/2)d, η = h/pitch, G₁ = (sinh2Δ+sin2Δ)/(cosh2Δ−cos2Δ), G₂ = (sinhΔcosΔ+coshΔsinΔ)/(cosh2Δ−cos2Δ). Reduces to Dowell for F<sub>a</sub> = (m−1)NI, F<sub>b</sub> = mNI, and includes proximity loss in idle windings.</p>
<p><b>Capacitance.</b> Layer pair C = ε₀ε<sub>r</sub>A/t; section of m layers 4C<sub>l</sub>(m−1)/(3m²); referred to the primary by stored energy, C·(ΔV/V<sub>p</sub>)².</p>
<p><b>Response.</b> R<sub>src</sub> + R<sub>p</sub>(f) → [Z<sub>m</sub>(f) ∥ R<sub>h</sub>] → L<sub>leak</sub> → [C<sub>sh</sub>] → R′<sub>s</sub>(f) + R′<sub>L</sub>, normalized to the resistive midband gain. <b>THD</b>: harmonics of i<sub>m</sub>(t) on the anhysteretic curve × (R<sub>src</sub>+R<sub>p</sub>) ∥ (R′<sub>s</sub>+R′<sub>L</sub>). <b>Heat</b>: ΔT ≈ 450·(P/A<sub>surface</sub>[cm²])<sup>0.826</sup> °C.</p>
<p><b>Tube stage.</b> Koren models: pentode E₁ = (V<sub>g2k</sub>/k<sub>P</sub>)ln(1+e<sup>k<sub>P</sub>(1/μ+V<sub>g1k</sub>/V<sub>g2k</sub>)</sup>), I<sub>p</sub> = 2E₁<sup>γ</sup>/k<sub>G1</sub>·atan(V<sub>pk</sub>/k<sub>VB</sub>), I<sub>g2</sub> = (V<sub>g1k</sub>+V<sub>g2k</sub>/μ)<sup>γ</sup>/k<sub>G2</sub>; triode E₁ = (V<sub>pk</sub>/k<sub>P</sub>)ln(1+e<sup>k<sub>P</sub>(1/μ+V<sub>g1k</sub>/√(k<sub>VB</sub>+V<sub>pk</sub>²))</sup>). With v the voltage across a half primary (plate swings down by v): V<sub>p</sub> = B+ − v, V<sub>g2</sub> = V<sub>s</sub> − x·v, V<sub>k</sub> = c·v. The windings share one core, so MMF balance referred to the half primary is I<sub>eff</sub> = I<sub>p</sub> + x·I<sub>g2</sub> + c(I<sub>p</sub>+I<sub>g2</sub>); push-pull solves I<sub>eff,A</sub>(v) − I<sub>eff,B</sub>(−v) = 4v/Z<sub>aa</sub>, single-ended I<sub>eff</sub>(v) − I<sub>eff,Q</sub> = v/Z<sub>a</sub>, at 96 points per cycle. Source resistance at the transformer: G = −∂I<sub>eff</sub>/∂v at fixed grid, R = 2/G plate to plate (1/G single-ended); gain = g<sub>f</sub>/(G + 2/Z<sub>aa</sub>). Drive limit: V<sub>g1k</sub> ≤ 0. Koren's screen current ignores plate voltage, so screen dissipation near the knee is underestimated.</p>
<p><b>Hysteresis.</b> Jiles–Atherton with α = 0, driven by B: M = (1−c<sub>JA</sub>)M<sub>irr</sub> + c<sub>JA</sub>·M<sub>an</sub>(H), dM<sub>irr</sub>/dH = (M<sub>an</sub> − M<sub>irr</sub>)/(δk<sub>JA</sub>) when δ(M<sub>an</sub> − M<sub>irr</sub>) &gt; 0. M<sub>an</sub> is the material's own curve J(H)/μ₀. For each swing, k is set so the loop energy follows W(B̂) = k<sub>h</sub>·ρ<sub>m</sub>·B̂<sup>β</sup>·B̂/(B̂+B<sub>R</sub>)·(B<sub>ref</sub>+B<sub>R</sub>)/B<sub>ref</sub>: Steinmetz at medium flux, Rayleigh (∝B̂³) below B<sub>R</sub>. Used for the magnetizing current, its distortion and the B–H loop; the small-signal inductance still uses μ<sub>Δ</sub>.</p>
<p><b>Leakage, winding ends.</b> Rogowski factor K = 1 − (1 − e<sup>−πh/d</sup>)·d/(πh) (h winding length, d radial build) on every leakage value; or a fixed factor. Wolpert's own measured/calculated ratio was about 0.87.</p>
<p><b>Guitar rating.</b> The output stage is driven past clipping: v = clip(a·sin ωt) with the peak of the rated sine, a = 10^(dB/20). Relative to that sine, the flux per half cycle grows by k_f = mean|v| / (2/π) (π/2 for a square wave), rms currents by k_I = √(2·mean v²) (√2), output by k_I² (2P); eddy loss by mean v² / (k_f²/2) (0.81) and excess loss by mean|v|^1.5 / (k_f^1.5·mean|sin|^1.5) (0.913), with hysteresis per cycle unchanged. 6 dB gives k_f 1.31 and 1.56P; 12 dB gives 1.44 and 1.79P; 20 dB gives 1.52 and 1.92P. Heating = time at full overdrive × full-overdrive losses + DC copper loss; wire sized on the time-averaged current.</p>
<p><b>Compare core sizes.</b> For each standard size and stack, the turns are raised until the window fill or the temperature limit stops them; the lowest frequency that the core then carries at full power within B_ac follows from f·B_ac(f) = constant. Plotting that against weight shows the trade directly. The low −3 dB corner hardly ever decides the size of an ungapped push-pull output transformer: the turns the flux needs already give far more inductance than f_L asks for.</p>
<p><b>Not yet modelled.</b> Unequal current sharing in parallel sections, rectifier current waveforms (enter the rms), class-B half-primary commutation transients.</p>`;

// ---------- power stage → power transformer: B+ current, HV, heaters, rectifier ----------
const RECT = { 'ss-ct': { name: 'Solid state, centre-tapped full wave', drop: 1, kI: 1.2, ct: true }, 'ss-br': { name: 'Solid state bridge', drop: 2, kI: 1.8, ct: false },
  gz34: { name: 'GZ34 / 5AR4 tube, centre-tapped', drop: 17, kI: 1.2, ct: true, Vf: 5, If: 1.9 }, '5u4': { name: '5U4GB tube, centre-tapped', drop: 45, kI: 1.2, ct: true, Vf: 5, If: 3 } };
let stageMemo = { k: '', v: null };
function stageFromOPT() {
  const k = keyOf('OPT', proj.topo, proj.cores.OPT || 'EI'); if (!stores[k]) stores[k] = template('OPT', proj.topo, proj.cores.OPT || 'EI');
  const o = stores[k]; if (!o.tube || !o.tube.on) return { k, off: true };
  const P = tubeParamsFull(o), L = o.tube.lin; if (L && L.on && ['gm', 'rp', 'Vco'].every(q => isFinite(+L[q]))) { const tri = TUBE.isTri(o.tube.model), m = linFrom(L, o.tube.model, tri);
    if (m.srow === 'own' && !LIN_SCR.every(q => isFinite(parseFloat(L[q])))) m.srow = 'beta';
    P.model = { ...m, mus: m.mus || 1e6, Rk: m.Rk || 0, k2: m.k2 || 0, V2r: m.V2r || P.Vs }; }
  P.vpk = null; P.drive = 1;
  const mk = JSON.stringify(P); if (stageMemo.k === mk) return stageMemo.v;
  let r; try { r = TUBE.run(P); } catch (e) { return { k, off: true }; }
  const n = proj.topo === 'PP' ? 2 : 1, M = o.tube.model;
  const v = { k, n, Vb: P.Vb, Idc: n * r.wind.cath.dc, Iidle: n * (r.q.ip + r.q.ig2), Vh: M.Vh || 6.3, Ih: n * (M.Ih || 1.5), name: M.name || o.tube.key, P1: r.P1max };
  stageMemo = { k: mk, v }; return v;
}
function linkPT() {
  if (S.app !== 'PT') return; const el = S.el; if (el.stageLink === undefined) el.stageLink = true; if (!el.rect) el.rect = 'ss-ct'; if (!(el.IdcX >= 0)) el.IdcX = 10; if (!(el.IhX >= 0)) el.IhX = 0.9;
  if (!el.stageLink) return null;
  const st = stageFromOPT(); if (!st || st.off) return st;
  const R = RECT[el.rect] || RECT['ss-ct'], Idc = st.Idc + el.IdcX / 1000, Vac = (st.Vb + R.drop) / (Math.SQRT2 * 0.92);
  const ensure = (id, mk) => { let w = S.W.find(x => x.id === id); if (!w) { w = mk(); S.W.push(w); S.build = S.build + ', ' + id; } return w; };
  const drop = id => { const i = S.W.findIndex(x => x.id === id); if (i >= 0) { S.W.splice(i, 1); S.build = S.build.split(/[\s,;/]+/).filter(t => t && t !== id).join(', '); } };
  const mkW = (id, V, I, d) => () => ({ id, role: 'out', spec: 'V', val: V, d, st: 1, par: false, pol: -1, I, Idc: '' });
  const hv = ensure('HV', mkW('HV', 300, 0.2, 0.35)); hv.role = 'out'; hv.spec = 'V'; hv.val = +((R.ct ? 2 : 1) * Vac).toFixed(1); hv.I = +(R.kI * Idc).toFixed(4);
  const six = st.Vh === 6.3 ? st.Ih + el.IhX : el.IhX, h = ensure('H', mkW('H', 6.3, 1, 1.0)); h.spec = 'V'; h.val = 6.3; h.I = +six.toFixed(3);
  if (st.Vh !== 6.3) { const f = ensure('F', mkW('F', st.Vh, st.Ih, 1.0)); f.spec = 'V'; f.val = st.Vh; f.I = +st.Ih.toFixed(3); } else drop('F');
  if (R.Vf) { const rr = ensure('R', mkW('R', 5, 2, 1.0)); rr.spec = 'V'; rr.val = R.Vf; rr.I = R.If; } else drop('R');
  st.R = R; st.IdcT = Idc; st.Vac = Vac; return st;
}
// ---------- efficiency of the transformer against signal level and frequency ----------
let effMemo = { r: null, tr: null, key: '', list: null };
function effAt(r, base, f) {
  const q = r.resp, el = S.el, mode = sigMode(), N = base.length, w = 2 * Math.PI * f;
  const k = mode === 'grid' && q.va ? interpLog(q.fr, q.va, f) : 1;
  let s2 = 0, c = 0, lo = Infinity, hi = -Infinity;
  for (let i = 0; i < N; i++) { const v = base[i] * k; s2 += v * v; c += 0.5 * (v + base[(i + N - 1) % N] * k) * (2 * Math.PI / N) / w; if (c < lo) lo = c; if (c > hi) hi = c; }
  const V = Math.sqrt(s2 / N), Ba = (hi - lo) / 2 / (r.Np * r.geo.Ac);
  const Rp = q.Rp0 * interpLog(q.fr, q.rp, f), Rs = q.Rs0 * interpLog(q.fr, q.rs, f), RL = q.RL;
  const I = V / (Rp + Rs + RL), Im = V / (w * r.Lm);
  const Pout = I * I * RL, PcuDC = r.rows.reduce((a, x) => a + x.Rdc * (x.Idc || 0) ** 2, 0), Pcu = I * I * (Rp + Rs) + Im * Im * Rp + PcuDC;
  const Pfe = Ba > 1e-6 ? TX.coreLossWkg(f, Ba, S.mat).t * r.massFe : 0;
  return { V, Ba, Pout, Pcu, PcuDC, Pfe, eff: Pout > 0 ? 100 * Pout / (Pout + Pcu + Pfe) : 0 };
}
function effCurves(r) {
  const st = sigState(r), rg = sigRange(r), key = [st.a, rg.lo, rg.hi, sigMode(), S.tube && S.tube.vpk].join('|');
  if (!(effMemo.r === r && effMemo.tr === tubeRes && effMemo.lo === rg.lo && effMemo.hi === rg.hi)) {
    const list = []; for (let i = 1; i <= 28; i++) { const a = rg.lo + (rg.hi - rg.lo) * i / 28; list.push({ a, base: sigBase(r, a, 64) }); }
    effMemo = { r, tr: tubeRes, lo: rg.lo, hi: rg.hi, list };
  }
  const base = sigBase(r, st.a, 64), cur = effAt(r, base, st.f);
  const byA = effMemo.list.map(p => ({ a: p.a, ...effAt(r, p.base, st.f) }));
  const byF = []; for (let i = 0; i <= 60; i++) { const f = Math.pow(10, 1 + 4 * i / 60); byF.push({ f, ...effAt(r, base, f) }); }
  return { st, rg, cur, byA, byF };
}
function effTable(e) {
  const c = e.cur; return tbl(null, [['At ' + SI(e.st.f, 'Hz') + ', this drive', `${SI(c.Pout, 'W')} out, ${fx(c.eff, 1)} % efficient`], ['Copper loss (AC + magnetizing + DC)', `${SI(c.Pcu, 'W')}${c.PcuDC > 1e-4 ? ` (DC ${SI(c.PcuDC, 'W')})` : ''}`], ['Core loss at B_ac ' + fx(c.Ba, 3) + ' T', SI(c.Pfe, 'W')]]);
}
// ---------- diagnostics: critical values against good practice, and inputs that make no sense ----------
// five codes: blue = fine with room to spare; green = fine but near the limit; yellow = acceptable, under spec;
// red = significantly under spec; black = hazard, an absolute maximum broken (power, voltage, current or temperature).
// grade(v, [blue, green, yellow], lowerIsBetter, blackLimit): beyond the yellow limit is red; beyond the black limit is black.
// rainbow: a nonsensical read: an input or a result that cannot be physical (or is not a number); it outranks black because
// the other numbers cannot be trusted while it stands
const DIAG_CODES = ['rainbow', 'black', 'red', 'yellow', 'green', 'blue'];
function grade(v, b, hi = true, black) {
  if (typeof v !== 'number' || !isFinite(v)) return 'rainbow';
  const le = (x, y) => hi ? x <= y : x >= y;
  if (black != null && !le(v, black)) return 'black';
  return le(v, b[0]) ? 'blue' : le(v, b[1]) ? 'green' : le(v, b[2]) ? 'yellow' : 'red';
}
function bandText(b, u, hi = true, black) {
  const n = v => (Math.abs(v) >= 100 ? fx(v, 0) : +(+v).toPrecision(3)) + (u || ''), op = hi ? '≤' : '≥', past = hi ? '>' : '<';
  return [`${TR('Blue')} ${op} ${n(b[0])}`, `${TR('Green')} ${op} ${n(b[1])}`, `${TR('Yellow')} ${op} ${n(b[2])}`, black != null ? (black === b[2] ? null : `${TR('Red')} ${op} ${n(black)}`) : `${TR('Red')} ${past} ${n(b[2])}`, ...(black != null ? [`${TR('Black')} ${past} ${n(black)}`] : [])].filter(Boolean).join(' · ');
}
function diagnostics(r) {
  const el = S.el, opt = r.isOPT, q = r.resp, g = r.geo, mm = 1e3, D = [], m = S.mat;
  const add = (grp, lvl, name, val, rule, fix) => D.push({ grp, lvl, name, val, rule, fix: fix || '' });
  // a graded check: value, bands, unit, direction, black limit, and an optional note after the bands
  const chk = (grp, name, v, val, b, u, hi, black, fix, note) => add(grp, grade(v, b, hi, black), name, val, bandText(b, u, hi, black) + (note ? '; ' + TR(note) : ''), fix);
  // inputs that make no sense
  const bad = (cond, name, val, fix) => { if (cond) add('Inputs', 'rainbow', name, val, 'must hold for a physical design', fix); };
  bad(!(m.Js > 0) || !(m.mui > 1) || !(m.mum >= m.mui), 'Material curve', `J_s ${m.Js} T, μ_i ${m.mui}, μ_max ${m.mum}`, 'J_s > 0 and μ_max ≥ μ_i > 1.');
  bad(+m.Blim > +m.Js, 'Usable flux above saturation', `B_lim ${m.Blim} T > J_s ${m.Js} T`, 'Set B_lim below J_s (typically 0.75–0.85 J_s).');
  bad(+el.BacPct > +el.BpkPct, 'AC flux limit above the peak limit', `${el.BacPct} % > ${el.BpkPct} %`, 'B_ac % must not exceed the peak %.');
  if (+el.BpkPct > 100) add('Inputs', 'yellow', 'Peak flux above the material limit', `${el.BpkPct} % of B_lim`, '≤ 100 %', 'Only if you accept saturation on the lowest notes.');
  if (opt) {
    bad(!(el.P > 0) || !(el.Raa > 0), 'Power or load', `${el.P} W, ${el.Raa} Ω`, 'Both must be positive.');
    if (el.Raa > 0 && (el.Raa < 300 || el.Raa > 50000)) add('Inputs', 'yellow', 'Unusual plate load', SI(el.Raa, 'Ω'), '≈ 1–15 kΩ for power tubes', 'Check the units (Ω, not kΩ).');
    if (el.nMode === 'fL' && el.fLt >= el.f) add('Inputs', 'yellow', 'f_L target at or above the full-power frequency', `${el.fLt} Hz ≥ ${el.f} Hz`, 'f_L well below f_pw', 'Lower the f_L target or raise the full-power frequency.');
    if (S.dc && S.topo === 'SE' && S.gapMode === 'none') add('Inputs', 'red', 'Single-ended DC with no gap', 'gap: none', 'SE needs a gap', 'Set the gap to Auto.');
    if (el.rating === 'guitar' && !(el.duty >= 0 && el.duty <= 100)) add('Inputs', 'rainbow', 'Time at full overdrive', el.duty + ' %', '0–100 %');
  } else bad(!(el.Vline > 0), 'Line voltage', el.Vline + ' V', 'Must be positive.');
  bad(!(el.f > 0), 'Frequency', el.f + ' Hz', 'Must be positive.');
  if (S.core === 'EI') { bad(!(S.ei.kst > 0.5 && S.ei.kst <= 1), 'Stacking factor', S.ei.kst, '0.9–0.97 for EI laminations.'); if (S.ins.tb >= g.w * mm) add('Inputs', 'rainbow', 'Bobbin wall fills the window', `${S.ins.tb} mm ≥ w ${fx(g.w * mm, 1)} mm`, 'wall ≪ window', 'Thinner bobbin or larger lamination.'); }
  else { bad(!(S.tor.ID < S.tor.OD), 'Toroid ID not below OD', `${S.tor.ID} / ${S.tor.OD} mm`, 'ID must be smaller than OD.'); bad(!(S.tor.kst > 0.5 && S.tor.kst <= 1), 'Stacking factor', S.tor.kst, '0.9–0.95 for wound toroids.'); }
  ['tl', 'ts', 'to', 'tb'].forEach(k => bad(S.ins[k] < 0, 'Negative insulation', `${k} ${S.ins[k]} mm`, 'Thicknesses must be ≥ 0.'));
  if (S.el.leakCorr === 'fixed' && !(el.leakK > 0.5 && el.leakK <= 1)) add('Inputs', 'yellow', 'Leakage factor', el.leakK, '0.8–0.95 measured', 'A fixed factor outside 0.5–1 is not physical.');
  if (opt && r.Np < 100) add('Inputs', 'yellow', 'Very few primary turns', r.Np, 'hundreds to a few thousand for an OPT', 'Check power, load and core size.');
  if (r.Np > 20000) add('Inputs', 'yellow', 'Very many primary turns', r.Np, '< ≈ 6000 is practical to wind', 'Larger core or higher flux.');
  r.warn.forEach(w => add('Engine', /exceed.*rating/.test(w) ? 'black' : /exceed|saturation|too small|cannot|No gap/.test(w) ? 'red' : 'yellow', 'Calculation warning', '', '', w));
  // results that cannot be physical: a model pushed outside its range, or bad inputs that slipped through
  const insane = [['Efficiency', r.eff, v => v > 0 && v <= 100, '%'], ['Temperature rise', r.dT, v => v >= 0, '°C'], ['Peak flux', r.Bpk, v => v > 0, 'T'], ['Primary inductance', r.Lm, v => v > 0, 'H'], ['Primary turns', r.Np, v => v >= 1, ''],
    ['Copper loss', r.Pcu, v => v >= 0, 'W'], ['Core loss', r.Pcore, v => v >= 0, 'W'], ...(opt && q ? [['Leakage inductance', r.Ll, v => v >= 0, 'H'], ['Insertion loss', -q.ins, v => v >= 0, 'dB']] : []),
    ...(opt && tubeRes && S.tube && S.tube.on && stageOut() ? (so => [['Output power', so.P1max, v => v >= 0, 'W'], ['Idle current', so.Iq ?? so.P.Iq, v => v > 0, 'A'], ...(so.cd ? [] : [['Plate efficiency', so.effF, v => !(v > 100), '%']])])(stageOut()) : [])];
  insane.forEach(([nm, v, ok, u]) => { if (typeof v !== 'number' || !isFinite(v) || !ok(v)) add('Inputs', 'rainbow', 'Result that cannot be physical', `${TR(nm)} = ${typeof v === 'number' && isFinite(v) ? fx(v, 3) : String(v)} ${u}`, 'must hold for a physical design', 'Check the inputs that feed it; a model pushed far outside its range can return nonsense.'); });
  // thermal and efficiency
  const Tg = Math.min(40, el.dTmax);
  chk('Heat and efficiency', 'Temperature rise', r.dT, fx(r.dT, 0) + ' °C' + (r.guitar ? ` (${fx(100 * r.duty, 0)} % overdrive)` : ''), [0.75 * Tg, Tg, 55], ' °C', true, 65, 'Lower J, a larger core, or less copper loss.', '65 °C is the class A (105 °C) insulation limit at 40 °C ambient');
  const Pr = opt ? el.P : r.VA, eLim = Pr >= 20 ? [90, 85] : Pr >= 5 ? [85, 80] : [80, 70];
  chk('Heat and efficiency', 'Efficiency at full power', r.eff, fx(r.eff, 1) + ' %', [eLim[0] + 3, eLim[0], eLim[1]], ' %', false, null, 'Thicker wire (lower J), lower flux, or a larger core.', 'at this power');
  if (opt && q) chk('Heat and efficiency', 'Insertion loss', -q.ins, fx(-q.ins, 2) + ' dB', [0.3, 0.5, 1], ' dB', true, null, 'Lower winding resistance.');
  const ratio = r.Pcu / Math.max(r.Pcore, 1e-9);
  if (ratio > 20 || ratio < 0.05) add('Heat and efficiency', 'yellow', 'Copper / core loss', `${SI(r.Pcu, 'W')} / ${SI(r.Pcore, 'W')} (${fx(ratio, 1)} ×)`, 'efficiency peaks near 1 : 1; OPTs usually run copper-heavy', ratio > 20 ? 'Copper dominates: thicker wire, fewer turns (higher B), or a larger window.' : 'Core loss dominates: lower B or thinner laminations.');
  // windings
  const Jmax = Math.max(...r.rows.map(w => w.J)), Jw = r.rows.find(w => w.J === Jmax);
  chk('Windings', 'Highest current density', Jmax, `${fx(Jmax, 2)} A/mm² (${esc(Jw.id)})`, [2.5, 3, 4.5], ' A/mm²', true, 8, 'Thicker wire or more strands.', 'natural cooling; short duty tolerates more');
  const fill = g.type === 'EI' ? 100 * r.b.build / g.w : 100 * 2 * r.b.build / g.ID;
  chk('Windings', g.type === 'EI' ? 'Window fill (build / width)' : 'Hole used (2 × build / ID)', fill, fx(fill, 0) + ' %', g.type === 'EI' ? [75, 85, 95] : [60, 70, 85], ' %', true, null, 'Larger core, thinner wire, or fewer turns.', g.type === 'EI' ? 'above 100 % it does not fit' : 'leave room for the shuttle');
  const Vt = r.Vp * Math.SQRT2 * (r.kf || 1) / r.Np;
  let worst = null; r.b.sections.forEach(s => s.layers.forEach((L, i) => { if (!i) return; const V = 2 * L.n * Vt, t = S.ins.tl + 2 * (L.dins - L.d) * 1e3 / 2; const e = V / Math.max(t, 1e-3) / 1e3; if (!worst || e > worst.e) worst = { e, V, t, id: r.W[s.k].id }; }));
  if (worst) chk('Windings', 'Layer-to-layer stress', worst.e, `${fx(worst.V, 0)} V pk over ${fx(worst.t, 3)} mm = ${fx(worst.e, 1)} kV/mm (${esc(worst.id)})`, [3, 5, 8], ' kV/mm', true, 12, 'Thicker interlayer insulation or fewer turns per layer (more sections).', 'working stress for film insulation');
  if (opt && tubeRes && S.tube && S.tube.on) { const Vb = tubeRes.P.Vb, Vpk = Vb + (S.topo === 'PP' ? 2 : 1) * Vb, test = 2 * Vpk + 1000; add('Windings', 'info', 'Primary to secondary', `up to ≈ ${fx(Vpk, 0)} V pk (B+ ${fx(Vb, 0)} V plus the swing)`, `hi-pot test ≈ ${fx(test / 1000, 1)} kV (2V + 1 kV)`, `Section insulation ${S.ins.ts} mm.`); }
  // magnetics
  chk('Magnetics', 'Peak flux at the lowest full-power frequency', r.Bpk, `${fx(r.Bpk, 2)} T (B_dc ${fx(r.Bdc, 2)} + B_ac ${fx(r.Bac, 2)})`, [0.9 * el.Bmax, el.Bmax, Math.min(1.1 * el.Bmax, 0.9 * m.Js)], ' T', true, 0.97 * m.Js, 'More turns, larger core area, or a larger gap.', `your limit ${fx(el.Bmax, 2)} T; black is saturation (0.97 J_s): current spikes`);
  if (S.dc && Math.abs(r.Bdc) > 0.05) chk('Magnetics', 'DC flux', r.Bdc / m.Js, `${fx(r.Bdc, 2)} T (${fx(100 * r.Bdc / m.Js, 0)} % of J_s)`, [0.4, 0.6, 0.75], ' J_s', true, null, 'Larger gap or core area.');
  if (r.lg > 0) chk('Magnetics', 'Gap fringing', r.Ff, `gap ${fx(r.lg * mm, 2)} mm, F_f ${fx(r.Ff, 2)}`, [1.15, 1.3, 1.6], '', true, null, 'Larger core area or split the gap in both legs.', 'F_f (gap ≪ √A_c)');
  if (opt) {
    const iL = r.Vp / el.Raa, ratioI = 100 * r.wave.rms / Math.max(iL, 1e-12);
    chk('Magnetics', 'Magnetizing ÷ load current at f_pw', ratioI, fx(ratioI, 0) + ' %', [15, 30, 45], ' %', true, null, 'More inductance: more turns, more core area, or a smaller gap.', 'keeps the tube load line straight at the lowest note');
  } else {
    const Ifl = r.W.filter(w => w.role === 'pri').reduce((a, w) => a + w.Iac, 0), I0 = Math.hypot(r.wave.rms, r.Pcore / r.Vp), pc = 100 * I0 / Math.max(Ifl, 1e-9);
    chk('Magnetics', 'No-load current', pc, `${SI(I0, 'A')} (${fx(pc, 0)} % of full load)`, [5, 10, 18], ' %', true, null, 'Lower B or a better core material.');
    chk('Magnetics', 'Peak flux at +10 % line', r.Bpk * 1.1 / m.Js, `${fx(r.Bpk * 1.1, 2)} T (${fx(110 * r.Bpk / m.Js, 0)} % of J_s)`, [0.85, 0.92, 0.95], ' J_s', true, 1, 'More primary turns.', 'black: saturates on high mains (inrush and overheating)');
    if (r.reg) { const wr = Math.max(...r.reg.filter(Boolean).map(x => x.reg)); chk('Heat and efficiency', 'Worst regulation', wr, fx(wr, 1) + ' %', [6, 10, 15], ' %', true, null, 'Lower winding resistance.'); }
  }
  // response
  if (opt && q) {
    chk('Response', 'Low −3 dB', q.fL ? q.fL / el.f : 0, q.fL ? `${SI(q.fL, 'Hz')} (${fx(q.fL / el.f, 2)} × f_pw)` : '< 1 Hz', [0.35, 0.5, 1], ' × f_pw', true, null, 'More inductance or a lower source resistance.');
    chk('Response', 'High −3 dB', q.fH ? q.fH / 1e3 : 2000, q.fH ? SI(q.fH, 'Hz') : '> 2 MHz', [30, 20, 10], ' kHz', false, null, 'Interleave more, fewer turns, thinner insulation.', '10 kHz is enough for guitar');
    chk('Response', 'HF resonance peak', q.peak, fx(q.peak, 1) + ' dB', [0.5, 1, 3], ' dB', true, null, 'Lower source resistance, less capacitance, or a Zobel on the secondary.', 'above 3 dB it rings');
    const i20 = q.fr.findIndex(f => f >= 2e4), rr = i20 > 0 ? Math.max(q.rp[i20], q.rs[i20]) : 1;
    chk('Response', 'R_ac / R_dc at 20 kHz', rr, fx(rr, 2) + ' ×', [1.2, 1.5, 3], ' ×', true, null, 'Thinner wire in more strands, fewer layers per section.');
  }
  // plate voltage and cathode current of one stage against its maximum ratings, DC and peak; a missing rating is said, not guessed
  const ratingChecks = (grp, nm, L, v) => {
    const one = (name, x, max, shown, unit, fix, note) => {
      if (max > 0) chk(grp, name, 100 * x / max, `${shown} of ${max} ${unit}`, [80, 92, 100], ' %', true, 100, fix, note);
      else add(grp, 'info', name, shown, 'no rating on file', 'If your datasheet gives one, enter it in the Connection tab.');
    };
    one(nm[0], v.Vq, L.Va, `${fx(v.Vq, 0)} V`, 'V', 'Lower B+.', 'idle plate-to-cathode voltage against the datasheet maximum');
    if (L.Vap > 0) one(nm[1], v.Vpk, L.Vap, `${fx(v.Vpk, 0)} V`, 'V', 'Lower B+, less drive, or a smaller plate load.', 'highest plate-to-cathode voltage at full drive against the published peak rating');
    else add(grp, 'info', nm[1], `${fx(v.Vpk, 0)} V`, 'no peak rating on file', 'Datasheets for audio use rarely give one; enter it in the Connection tab if yours does.');
    const dc = Math.max(v.Iq, v.Iavg) * 1e3, d = v.Iq * 1e3 > 20 ? 0 : 1;
    one(nm[2], dc, L.Ik, `${fx(dc, d)} mA`, 'mA', 'Lower idle current, less drive, or a larger load.', 'the larger of the idle and full-drive average cathode current');
    one(nm[3], v.Ipk * 1e3, L.Ikp, `${fx(v.Ipk * 1e3, d)} mA`, 'mA', 'Less drive or a larger load.', 'highest instantaneous cathode current at full drive');
  };
  // tube
  if (opt && tubeRes && S.tube && S.tube.on) { const t = tubeRes, Pa = t.P.model.Pa, tri = TUBE.isTri(t.P.model), PB = [60, 70, 85], dsv = TUBE.limitsFor(S.tube.model), cd = isCd();
    // cathode-driven: the grid-driven run is only the comparison; the stage's own groups come from cdDiag
    if (cd) { const so = stageOut(); add('Inputs', 'info', 'Specification source: cathode-driven stage', so ? `P ${SI(so.P1max, 'W')}, R_src ${SI(so.ss.Rsrc, 'Ω')}` : '—', 'P, R_src, winding currents at maximum drive', 'The output transformer is specified from the composite at its maximum drive; the copper share inside the cathode feedback is not modelled.'); cdDiag(chk, add, ratingChecks, PB, el); }
    if (!cd) {
    chk('Tube stage', 'Plate dissipation at maximum drive', 100 * t.tF.Pa / Pa, `${fx(t.tF.Pa, 1)} W of ${Pa} W`, PB, ' %', true, 100, 'Lower idle current or B+.', '% of the rating');
    chk('Tube stage', 'Plate dissipation idle', 100 * t.q.ip * t.q.vpk / Pa, `${fx(t.q.ip * t.q.vpk, 1)} W of ${Pa} W`, PB, ' %', true, 100, 'Lower idle current.', '% of the rating');
    if (!tri && t.P.model.Pg2 > 0) { const Pg = Math.max(t.tA.Pg2, t.tF.Pg2); chk('Tube stage', 'Screen dissipation', 100 * Pg / t.P.model.Pg2, `${fx(Pg, 2)} W of ${t.P.model.Pg2} W`, PB, ' %', true, 100, 'A screen resistor, lower screen voltage, or less drive into the knee.', '% of the rating'); }
    const strap = !tri && g2Mode(S.tube) === 'tri', L = strapped(dsv, strap), ik = a => (a.ip + (a.ig2 || 0)), A = t.simF.A;
    ratingChecks('Tube stage', ['Plate voltage against the rating', 'Peak plate voltage against the rating', 'Cathode current against the DC rating', 'Peak cathode current against the rating'], L,
      { Vq: t.P.Vb - (t.Vk || 0), Vpk: Math.max(...A.map(a => a.vpk)), Iq: ik(t.q), Iavg: A.reduce((p, a) => p + ik(a), 0) / A.length, Ipk: Math.max(...A.map(ik)) });
    if (dsv.Vg2 > 0 && !tri) { const md = g2Mode(S.tube), Vs = md === 'pent' || md === 'wind' ? (S.tube.sameVs ? t.P.Vb : t.P.Vs) : t.P.Vb, Vsk = Vs - (t.Vk || 0); if (md !== 'tri') chk('Tube stage', 'Screen voltage against the rating', 100 * Vsk / dsv.Vg2, `${fx(Vsk, 0)} V of ${dsv.Vg2} V`, [80, 92, 100], ' %', true, 100, 'A lower screen supply, or a separate screen winding with less voltage.', 'idle screen-to-cathode voltage against the datasheet maximum'); }
    // bias part and input network
    const b = t.bp || { bm: 'fixed' }, n = stageNet(t), v = n.v, sc = stageCurve(t);
    if (b.bm !== 'fixed') {
      const rate = +S.tube.Prate > 0 ? +S.tube.Prate : null, Pw = Math.max(b.P.A, b.P.F), nm = b.bm === 'cath' ? 'R_k dissipation' : 'Zener dissipation';
      if (rate) chk('Tube stage', nm, 100 * Pw / rate, `${fx(Pw, 2)} W of ${rate} W (idle ${fx(b.P.idle, 2)} W)`, [40, 50, 75], ' %', true, 100, b.bm === 'cath' ? 'A higher-rated resistor (or two in parallel).' : 'A higher-rated zener, or share the current with a resistor in parallel.', '% of the part’s rating');
      else add('Tube stage', 'info', nm, `${fx(Pw, 2)} W (idle ${fx(b.P.idle, 2)} W)`, 'enter the part’s rating');
      if (b.bm === 'cath') { const sh = 100 * (b.VkF - b.Vk) / Math.max(b.Vk, 1e-9); chk('Tube stage', 'Bias shift at maximum drive', sh, `V_k ${fx(b.Vk, 1)} → ${fx(b.VkF, 1)} V (+${fx(sh, 0)} %)`, [5, 10, 20], ' %', true, null, 'More idle current (more class A), separate R_k per tube does not help; fixed or zener bias holds the bias.', 'class AB with a bypassed R_k loses power as the bias shifts'); }
    }
    if (v.RgMax != null) chk('Tube stage', 'Grid leak against the datasheet maximum', n.Rg / (v.RgMax * 1e3), `${SI(n.Rg, 'Ω')} of ${SI(v.RgMax * 1e3, 'Ω')}`, [0.7, 1, 1.2], ' × max', true, null, 'A smaller R_g (and a larger C_c to keep the bass).', 'above the maximum, grid current can run the tube away');
    else add('Tube stage', 'info', 'Grid leak against the datasheet maximum', SI(n.Rg, 'Ω'), 'datasheet maximum not known', 'Enter R_g max from the datasheet in the Connection tab.');
    if (v.Cin == null) add('Tube stage', 'info', 'Input capacitance unknown', '?', 'needed for the grid-stopper roll-off', 'Enter C_in and C_ga from the datasheet in the Connection tab.');
    chk('Tube stage', 'Tube stage high −3 dB', sc.fH ? sc.fH / 1e3 : 2000, sc.fH ? SI(sc.fH, 'Hz') : '> 2 MHz', [60, 40, 15], ' kHz', false, null, 'A smaller grid stopper or a lower driver resistance.', 'keep the stopper and Miller C out of the audio band');
    chk('Tube stage', 'Tube stage low −3 dB', sc.fL ? sc.fL / el.f : 0, sc.fL ? `${SI(sc.fL, 'Hz')} (${fx(sc.fL / el.f, 2)} × f_pw)` : '< 1 Hz', [0.35, 0.5, 1], ' × f_pw', true, null, 'A larger coupling capacitor or grid leak, or a larger cathode bypass capacitor.');
    if (q) { const rp = respParts(q); if (rp && rp.all) {
      chk('Response', 'Combined low −3 dB', rp.all.fL ? rp.all.fL / el.f : 0, rp.all.fL ? `${SI(rp.all.fL, 'Hz')} (${fx(rp.all.fL / el.f, 2)} × f_pw)` : '< 1 Hz', [0.35, 0.5, 1], ' × f_pw', true, null, 'Whichever corner is highest: the transformer, the coupling capacitor or the cathode bypass.');
      chk('Response', 'Combined high −3 dB', rp.all.fH ? rp.all.fH / 1e3 : 2000, rp.all.fH ? SI(rp.all.fH, 'Hz') : '> 2 MHz', [30, 20, 10], ' kHz', false, null, 'Whichever corner is lowest: transformer leakage and capacitance, or the grid stopper with the Miller capacitance.', '10 kHz is enough for guitar'); } }
    }
    if (drvOn()) { const dr = drvRun(); if (dr) {
      const pr = dr.pre; if (pr) {
        const ph = 20 * Math.log10(pr.outMax / Math.max(pr.need, 1e-9)), pm = 100 * pr.Pa[0] / pr.D.model.Pa, pt = pr.thd[0] || 0;
        chk('Preamp', 'Preamp headroom', ph, `${fx(pr.outMax, 1)} V pk for ${fx(pr.need, 2)} V pk (${fx(ph, 1)} dB)`, [6, 3, 0], ' dB', false, null, 'More preamp B+, a larger plate load, or a cathode resistor that centres the operating point.', 'above the input the driver needs');
        ratingChecks('Preamp', ['Preamp plate voltage against the rating', 'Preamp peak plate voltage against the rating', 'Preamp cathode current against the DC rating', 'Preamp peak cathode current against the rating'], TUBE.limitsFor(pr.D.model), TUBE.drvStress(pr.D, pr.Q, pr.vinNeed));
        chk('Preamp', 'Preamp plate dissipation', pm, `${fx(pr.Pa[0], 2)} W of ${pr.D.model.Pa} W`, PB, ' %', true, 100, 'A larger plate load or cathode resistor (less current).', '% of the rating');
        chk('Preamp', 'Preamp distortion at full drive', pt, fx(pt, 3) + ' %', [0.5, 1, 3], ' %', true, null, 'Leave R_k unbypassed (local feedback), raise B+, or move the operating point away from grid current and cutoff.', 'guitar amps tolerate more');
        if (pr.Q.Vk > 25 && pr.D.model.Vhk > 0) chk('Preamp', 'Preamp heater–cathode voltage', 100 * pr.Q.Vk / pr.D.model.Vhk, `${fx(pr.Q.Vk, 0)} V of ${pr.D.model.Vhk} V`, [60, 80, 95], ' %', true, 100, 'Elevate the heater supply (a DC offset on the heater winding) or use a tube with a higher rating.', '% of the datasheet heater–cathode maximum');
      }
      const h = 20 * Math.log10(dr.outMax / Math.max(dr.need, 1e-9)), Pm = 100 * Math.max(...dr.Pa) / dr.D.model.Pa, th = Math.max(...dr.thd, 0);
      chk('Driver', 'Driver headroom', h, `${fx(dr.outMax, 1)} V pk for ${fx(dr.need, 1)} V pk (${fx(h, 1)} dB)`, [6, 3, 0], ' dB', false, null, 'More driver B+, a larger plate load, a higher-current operating point, or a topology with more swing (long-tailed pair rather than cathodyne).', 'above the drive the output stage needs');
      ratingChecks('Driver', ['Driver plate voltage against the rating', 'Driver peak plate voltage against the rating', 'Driver cathode current against the DC rating', 'Driver peak cathode current against the rating'], TUBE.limitsFor(dr.D.model), TUBE.drvStress(dr.D, dr.Q, dr.vinNeed));
      chk('Driver', 'Driver plate dissipation', Pm, `${dr.Pa.map(p => fx(p, 2)).join(' / ')} W of ${dr.D.model.Pa} W`, PB, ' %', true, 100, 'A larger plate load or cathode resistor (less current).', '% of the rating');
      chk('Driver', 'Driver distortion at full drive', th, fx(th, 2) + ' %', [0.5, 1, 3], ' %', true, null, 'More headroom (higher B+), local feedback (unbypassed R_k), or a more linear tube.', 'guitar amps tolerate more');
      if (dr.nOut === 2) { const dv = 100 * Math.abs(1 - dr.balance); chk('Driver', 'Driver balance', dv, `${fx(dr.balance, 3)} (${fx(dv, 1)} %)`, [1, 2, 5], ' %', true, null, dr.D.topo === 'ltp' ? 'Raise R_a2 a little against R_a1, or a larger tail resistor (or a current-source tail).' : 'Equal plate and cathode loads; the cathodyne stays balanced only while both outputs see the same load.'); }
      if (dr.Q.Vk > 25 && dr.D.model.Vhk > 0) chk('Driver', 'Driver heater–cathode voltage', 100 * dr.Q.Vk / dr.D.model.Vhk, `${fx(dr.Q.Vk, 0)} V of ${dr.D.model.Vhk} V`, [60, 80, 95], ' %', true, 100, 'Elevate the heater supply (a DC offset on the heater winding) or use a tube with a higher rating.', '% of the datasheet heater–cathode maximum');
      const c = gainChain(); if (c) { const sens = c.vin / Math.SQRT2, tgt = +(S.tube.drv.sens) || 1, mg = 20 * Math.log10(tgt / sens);
        chk('Driver', 'Input sensitivity', mg, `${fx(sens, 3)} V rms for full power (target ${fx(tgt, 2)} V)`, [6, 0, -6], ' dB', false, null, mg >= 0 ? `${fx(mg, 1)} dB to spare for global feedback.` : `Add about ${fx(-mg, 1)} dB of gain: a preamp stage, more preamp gain, or a higher-μ driver.`, 'margin against the target'); }
    } }
    if (t.a2F && !kdOn()) add('Tube stage', 'yellow', 'Maximum drive past grid-current onset', `${fx(t.Vf - t.Vmax, 1)} V (${fx(20 * Math.log10(t.Vf / t.Vmax), 1)} dB) past the onset`, 'class A1 unless the driver supplies grid current', 'Lower the maximum drive, or design the driver for grid current (cathode follower, low-impedance drive); the model ignores grid current.'); }
  return D;
}
const DIAG_ICON = { blue: '✓', green: '✓', yellow: '!', red: '✕', black: '⚠', rainbow: '?', info: 'i' }, DIAG_NAME = { rainbow: 'Rainbow: nonsensical, an input or a result that cannot be physical', info: 'Info: not graded, a value to know (such as the hi-pot test voltage)', blue: 'Blue: fine, room to spare', green: 'Green: fine, near the limit', yellow: 'Yellow: acceptable, under spec', red: 'Red: significantly under spec', black: 'Black: hazard, an absolute maximum broken', info: 'Information' };
let diagOnlyBad = false, lastDiag = [];
function diagHTML(r) {
  const D = diagnostics(r), n = l => D.filter(d => d.lvl === l).length, grps = [...new Set(D.map(d => d.grp))];
  lastDiag = D;
  const rows = d => `<tr class="dg-${d.lvl}" data-di="${D.indexOf(d)}" tabindex="0"><td class="dhl">${DIAG_SEL.some(([re]) => re.test(d.name)) ? `<input type="checkbox" data-dhl="${esc(d.name)}" ${diagHL.has(d.name) ? 'checked' : ''} aria-label="Highlight the inputs for ${esc(d.name)}" title="Highlight the inputs that drive this">` : ''}</td><td><span class="dgi" title="${TR(DIAG_NAME[d.lvl] || d.lvl)}">${DIAG_ICON[d.lvl]}</span></td><td>${esc(d.name)}${d.fix && !['blue', 'green', 'info'].includes(d.lvl) ? `<div class="note">${esc(d.fix)}</div>` : ''}</td><td class="num">${d.val}</td><td class="note">${esc(d.rule)}</td></tr>`;
  const bad = l => l === 'yellow' || l === 'red' || l === 'black' || l === 'rainbow';
  const body = grps.map(gp => { const L = D.filter(d => d.grp === gp && (!diagOnlyBad || bad(d.lvl))).sort((a, b) => DIAG_CODES.indexOf(a.lvl) - DIAG_CODES.indexOf(b.lvl)); return L.length ? `<tr class="dgh"><th colspan="5">${gp}</th></tr>${L.map(rows).join('')}` : ''; }).join('');
  diagSummary(n('black'), n('red'), n('yellow'), n('rainbow'));
  return `<div class="row" style="padding:0 0 8px;flex-wrap:wrap;gap:6px">${DIAG_CODES.map(c => `<span class="dgs dg-${c}" title="${TR(DIAG_NAME[c])}"><span class="dgi">${DIAG_ICON[c]}</span> ${n(c)} ${TR(c[0].toUpperCase() + c.slice(1))}</span>`).join('')}<label class="chk" style="margin-left:auto"><input type="checkbox" id="diagBad" ${diagOnlyBad ? 'checked' : ''}> Only show problems</label></div>
    <div class="scroll"><table class="res diag"><tr class="dgh"><th class="dhl" title="Highlight the inputs that drive a check, in every section">Show inputs</th><th colspan="4"></th></tr>${body || '<tr><td colspan="5">No problems found.</td></tr>'}</table></div><div class="row" style="padding:6px 0 0;gap:10px"><span class="note" id="hlCount">Tick a row to highlight the inputs that drive it, in every section and card.</span><button class="btn" id="hlClear">Clear highlights</button></div>
    <p class="note">${[...DIAG_CODES.slice().reverse(), 'info'].map(c => `<span class="dg-${c}"><span class="dgi" style="width:16px;height:16px;font-size:10px;vertical-align:-3px">${DIAG_ICON[c]}</span></span> ${TR(DIAG_NAME[c])}`).join(' · ')}.</p>
    <p class="note">Rules of thumb from common practice (natural-convection transformers, class A insulation, audio and mains design guides). They flag where to look; a design can break a rule on purpose, such as a guitar transformer that saturates a little on the lowest notes.</p>`;
}
function diagSummary(k, f, w, rb) { const b = $('#diagGo'); if (!b) return; const parts = [rb ? rb + ' 🌈' : '', k ? k + ' ⚠' : '', f ? f + ' ✕' : '', w ? w + ' !' : ''].filter(Boolean); b.textContent = parts.length ? `${TR('Diagnostics')}: ${parts.join(' · ')}` : `${TR('Diagnostics')} ✓`; b.className = 'btn ' + (rb ? 'dg-btn-rainbow' : k ? 'dg-btn-black' : f ? 'dg-btn-red' : w ? 'dg-btn-yellow' : 'dg-btn-ok'); }
$('#out').addEventListener('change', e => { if (e.target.id === 'diagBad') { diagOnlyBad = e.target.checked; if (lastDesign) { const c = $('#diagBox'); if (c) c.innerHTML = diagHTML(lastDesign); } } });
// ---------- settings dialog ----------
const SL_REG = () => [
  ['Tube stage', 'tube.', [['Vb', 'B+ (V)', 100, 900, 5], ['Iq', 'Idle current I_q (mA)', 1, 300, 1], ['Raa', 'Plate load (Ω)', 300, 40000, 25], ['Vpmax', 'Class-A cutoff V_p,max (V)', 100, 2000, 5],
    ['vmax', 'Maximum drive (V pk); default max is 3 × the grid-current onset', 0, null, 0.05], ['vpk', 'Drive level (V pk); its max is the maximum drive', 0, null, 0.05], ['Vs', 'Screen supply V_s (V)', 50, 900, 5], ['x', 'Screen tap x (%)', 0, 100, 1], ['c', 'Cathode winding c (%)', 0, 60, 1],
    ['axV', 'Plate-voltage axis (V)', 100, 2000, 10], ['axI', 'Current axis (mA)', 10, 1500, 5]]],
  ['Core and bobbin', 'core.', [['ei.a', 'EI centre leg a (mm)', 8, 80, 0.1], ['ei.S', 'EI stack S (mm)', 8, 160, 0.5], ['ei.kst', 'Stacking factor', 0.8, 1, 0.01], ['ei.w', 'Custom window width w (mm)', 3, 80, 0.1], ['ei.h', 'Custom window height h (mm)', 8, 200, 0.5],
    ['tor.OD', 'Toroid OD (mm)', 20, 300, 0.5], ['tor.ID', 'Toroid ID (mm)', 8, 250, 0.5], ['tor.HT', 'Toroid height (mm)', 5, 150, 0.5], ['tor.kst', 'Toroid stacking factor', 0.8, 1, 0.01],
    ['ins.tb', 'Bobbin wall / core wrap (mm)', 0, 4, 0.05], ['ins.marg', 'End margin (mm)', 0, 8, 0.1], ['ins.tl', 'Between layers (mm)', 0, 0.6, 0.01], ['ins.ts', 'Between sections (mm)', 0, 3, 0.01], ['ins.to', 'Outer wrap (mm)', 0, 3, 0.05]]]];
const PLOT_REG = [
  ['Frequency response', [['respFmin', 'Frequency from (Hz)', 1], ['respFmax', 'Frequency to (Hz)', 2e6], ['respYmin', 'Gain from (dB)', -15], ['respYmax', 'Gain to (dB), blank = auto', '']]],
  ['Copper: skin and proximity', [['racFmin', 'Frequency from (Hz), log scale', 100], ['racFmax', 'Frequency to (Hz)', 1e5]]],
  ['Distortion versus frequency', [['thdFmin', 'Frequency from (Hz)', 10], ['thdFmax', 'Frequency to (Hz)', 250], ['thdYmin', 'THD from (%)', 1e-4], ['thdYmax', 'THD to (%)', 100]]],
  ['Analysis signal sliders (B–H, magnetizing current, distortion)', [['sigFmin', 'Frequency slider from (Hz)', 1], ['sigFmax', 'Frequency slider to (Hz)', 1000]]],
  ['Core and material comparison', [['cmpStacks', 'EI stacks to compare, × a', '1, 1.25, 1.5, 2', 1], ['cmpPowers', 'THD test powers (W), two values', '0.1, 1', 1]]]];
let setTab = 'display';
function applyDisplay() {
  const s = SET(), de = document.documentElement, b = document.body;
  if (['light', 'dark', 'neon', 'vintage'].includes(s.theme)) de.dataset.theme = s.theme; else delete de.dataset.theme;
  de.style.setProperty('--fs', (15 * (+s.text || 100) / 100).toFixed(2) + 'px');
  de.style.setProperty('--figh', (+s.plotH || 280) + 'px');
  b.classList.toggle('compact', s.density === 'compact'); b.classList.toggle('hide-notes', !s.notes); b.classList.toggle('hide-readout', s.readout === false);
  requestAnimationFrame(() => { charts.forEach(f => f()); try { drawPlate(); } catch (e) {} try { if (coreRes) drawCore(coreRes); } catch (e) {} });
  // switching the subscript style re-renders the text it already typeset
  if (applyDisplay.subs !== undefined && applyDisplay.subs !== (s.subs !== false)) { if (s.subs === false) { document.querySelectorAll('sub.xs').forEach(n => n.replaceWith('_' + n.textContent)); document.querySelectorAll('span.xsw').forEach(n => { const p = n.parentNode; n.replaceWith(...n.childNodes); p.normalize(); }); document.querySelectorAll('option[data-raw]').forEach(o => { o.textContent = o.dataset.raw; delete o.dataset.raw; }); } else subNode(document.body); }
  applyDisplay.subs = s.subs !== false;
}
const sOpt = (k, opts) => `<select data-set="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(SET()[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
function setHTML() {
  const s = SET();
  if (setTab === 'display') return `<h3>${TR('Language and appearance')}</h3><div class="fields">
    <label>${TR('Language')}${sOpt('lang', [['en', 'English'], ['es', 'Español']])}</label>
    <label>Theme${sOpt('theme', [['auto', 'Follow the system'], ['light', 'Light'], ['dark', 'Dark'], ['neon', 'Neon'], ['vintage', 'Vintage']])}</label>
    <label>Text size${sOpt('text', [[85, '85 %'], [100, '100 %'], [115, '115 %'], [130, '130 %']])}</label>
    <label>Density${sOpt('density', [['normal', 'Comfortable'], ['compact', 'Compact']])}</label>
    <label>Plot height${sOpt('plotH', [[220, 'Small'], [280, 'Normal'], [360, 'Large'], [460, 'Extra large']])}</label>
    <label class="chk full"><input type="checkbox" data-set="notes" ${s.notes ? 'checked' : ''}> Show the explanatory notes under each card</label>
    <label class="chk full bootLastLbl"><input type="checkbox" data-set="bootLast" ${s.bootLast ? 'checked' : ''}> Open the last session when the app starts (off: start with the classic design)</label>
    <label class="chk full"><input type="checkbox" data-set="readout" ${s.readout ? 'checked' : ''}> Show the readout strip under the header</label>
    <label class="full">Symbols with subscripts<select data-set="subs"><option value="true" ${s.subs !== false ? 'selected' : ''}>Typeset: V_g1k shows with g1k as a subscript</option><option value="false" ${s.subs === false ? 'selected' : ''}>Plain text: V_g1k as typed</option></select></label></div>
    <h3>Cards</h3><div class="fields"><label>On load${sOpt('cards', [['remember', 'As I left them'], ['open', 'All open'], ['closed', 'All closed']])}</label></div>
    <div class="row" style="padding:8px 0 0"><button class="btn" id="cardsOpen">Open all cards now</button><button class="btn" id="cardsClose">Close all cards now</button></div>
    <h3>Reset</h3><div class="row" style="padding:0"><button class="btn" id="setReset">Reset all settings</button><span class="note">Display, slider ranges and plot scales go back to defaults; your design is not touched.</span></div>`;
  if (setTab === 'sliders') return `<p class="note">Leave a box blank to keep the default. Values are in the units the slider shows. Typed values beyond a slider's range are still accepted in its number box (core sizes up to 1.5 × the maximum).</p>` +
    SL_REG().map(([g, pre, list]) => `<h3>${g}</h3><div class="scroll"><table class="res"><tr><th>Slider</th><th>Default</th><th>Min</th><th>Max</th><th>Step</th></tr>${list.map(([k, l, mn, mx, st]) => { const o = s.ranges[pre + k] || []; return `<tr><td>${l}</td><td class="num note">${mn} … ${mx == null ? 'auto' : mx}, ${st}</td>${[0, 1, 2].map(i => `<td><input data-rng="${pre + k}" data-i="${i}" inputmode="decimal" value="${num0(o[i]) ? o[i] : ''}" placeholder="${[mn, mx == null ? 'auto' : mx, st][i]}" aria-label="${l} ${['min', 'max', 'step'][i]}"></td>`).join('')}</tr>`; }).join('')}</table></div>`).join('') +
    `<div class="row" style="padding:12px 0 0"><button class="btn" id="rngReset">Reset slider ranges</button></div>`;
  if (setTab === 'plots') return `<p class="note">Leave a box blank for the default. Frequencies in Hz (1e5 = 100 kHz).</p>` +
    PLOT_REG.map(([g, list]) => `<h3>${g}</h3><div class="fields">${list.map(([k, l, d, txt]) => `<label>${l}<input data-plt="${k}" ${txt ? '' : 'inputmode="decimal"'} value="${esc(s.plots[k] ?? '')}" placeholder="${d === '' ? 'auto' : d}"></label>`).join('')}</div>`).join('') +
    `<h3>Skin and proximity scales</h3><p class="note">Linear or logarithmic axes are switched with the buttons on that card.</p><div class="row" style="padding:8px 0 0"><button class="btn" id="pltReset">Reset plot scales</button></div>`;
  return filesSetHTML();
}
function setRender() {
  document.querySelectorAll('#setTabs [data-stab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.stab === setTab)));
  $('#setBody').innerHTML = setHTML(); $('#setBody').scrollTop = 0;
}
function openSettings(tab) { if (tab) setTab = tab; setRender(); const d = $('#setDlg'); if (!d.open) d.showModal(); }
const setChanged = what => { saveUI(); if (what === 'lang') { applyDisplay(); if (typeof applyLang === 'function') applyLang(); } else if (what === 'display') applyDisplay(); else { renderInputs(); compute(); } };
$('#setOpen').addEventListener('click', () => openSettings());
const ABOUT_HTML = `
<div class="man">
<p><b>Glass &amp; Iron — Tube Amp Magnetics Workstation.</b> Power tubes, output and power transformers designed from first principles: load lines, flux, gap, leakage, capacitance, losses, frequency response and figures of merit.</p>
<h3>Author</h3>
<p>Leandro Cargnelutti · <a href="mailto:leandrocarg92pr@gmail.com">leandrocarg92pr@gmail.com</a></p>
<h3>Licence</h3>
<p>© 2026 Leandro Cargnelutti. Released under <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/" target="_blank" rel="noopener license">Creative Commons Attribution–NonCommercial–NoDerivatives 4.0 International (CC BY-NC-ND 4.0)</a>.</p>
<ul>
<li><b>Free use.</b> You may use, copy and share the app and its output at no cost.</li>
<li><b>Attribution.</b> Keep this credit and licence notice with it.</li>
<li><b>Non-commercial.</b> Not for commercial use without the author's permission.</li>
<li><b>No derivatives.</b> Share the app as is; do not distribute modified versions without permission.</li>
</ul>
<p class="note">Designs you create with the app are yours; the licence covers the application itself. Nothing here is a warranty — check every design before you build or power it.</p>
<h3>How to cite</h3>
<p>Cargnelutti, L. (2026). <i>Glass &amp; Iron — Tube Amp Magnetics Workstation</i> [software]. Used under CC BY-NC-ND 4.0.</p>
<h3>Credits &amp; methods</h3>
<p>The models and the literature they rest on are listed in the <b>User manual</b>, section 14 (References). Built with the help of Claude (Anthropic).</p>
</div>`;

const ABOUT_HTML_ES = `
<div class="man">
<p><b>Hierro y cristal (Glass &amp; Iron) — Estación de diseño de elementos magnéticos para amplificadores a válvula.</b> Válvulas de potencia, transformadores de salida y de alimentación diseñados desde los principios: rectas de carga, flujo, entrehierro, dispersión, capacitancia, pérdidas, respuesta en frecuencia y figuras de mérito.</p>
<h3>Autor</h3>
<p>Leandro Cargnelutti · <a href="mailto:leandrocarg92pr@gmail.com">leandrocarg92pr@gmail.com</a></p>
<h3>Licencia</h3>
<p>© 2026 Leandro Cargnelutti. Publicado bajo <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es" target="_blank" rel="noopener license">Creative Commons Atribución–NoComercial–SinDerivadas 4.0 Internacional (CC BY-NC-ND 4.0)</a>.</p>
<ul>
<li><b>Uso libre.</b> Puedes usar, copiar y compartir la app y su resultado sin costo.</li>
<li><b>Atribución.</b> Conserva este crédito y aviso de licencia.</li>
<li><b>No comercial.</b> No para uso comercial sin permiso del autor.</li>
<li><b>Sin obras derivadas.</b> Comparte la app tal cual; no distribuyas versiones modificadas sin permiso.</li>
</ul>
<p class="note">Los diseños que creas con la app son tuyos; la licencia cubre la aplicación en sí. Nada aquí es una garantía — verifica cada diseño antes de construirlo o energizarlo.</p>
<h3>Cómo citar</h3>
<p>Cargnelutti, L. (2026). <i>Hierro y cristal — Estación de diseño de elementos magnéticos para amplificadores a válvula</i> (<i>Glass &amp; Iron — Tube Amp Magnetics Workstation</i>) [software]. Usado bajo CC BY-NC-ND 4.0.</p>
<h3>Créditos y métodos</h3>
<p>Los modelos y la literatura en que se apoyan están en el <b>Manual de usuario</b>, sección 14 (Referencias). Construido con la ayuda de Claude (Anthropic).</p>
</div>`;

$('#manOpen').addEventListener('click', () => { const d = $('#manDlg'); if (!d.open) d.showModal(); });
$('#aboutOpen').addEventListener('click', () => { const b = $('#aboutBox'); if (!b.innerHTML) b.innerHTML = aboutHTML(); const d = $('#aboutDlg'); if (!d.open) d.showModal(); });
$('#aboutClose').addEventListener('click', () => $('#aboutDlg').close());
$('#aboutDlg').addEventListener('click', e => { if (e.target.id === 'aboutDlg') e.target.close(); });
$('#manClose').addEventListener('click', () => $('#manDlg').close());
$('#manDlg').addEventListener('click', e => { if (e.target.id === 'manDlg') e.target.close(); });
$('#diagGo').addEventListener('click', () => { const sd = $('#design'); if (sd.classList.contains('closed')) toggleCard(sd, 'sec-design'); const c = document.querySelector('[data-cid="diagnostics"]'); if (!c) return; if (c.classList.contains('closed')) toggleCard(c, 'diagnostics'); c.scrollIntoView({ block: 'start' }); });
$('#setClose').addEventListener('click', () => $('#setDlg').close());
$('#roShow').addEventListener('click', () => { SET().readout = true; saveUI(); applyDisplay(); });
$('#setDlg').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });   // click on the backdrop
$('#setTabs').addEventListener('click', e => { const b = e.target.closest('[data-stab]'); if (b) { setTab = b.dataset.stab; setRender(); } });
$('#setBody').addEventListener('change', e => {
  const t = e.target, s = SET();
  if (t.dataset.set) { const k = t.dataset.set; s[k] = t.type === 'checkbox' ? t.checked : t.value === 'true' ? true : t.value === 'false' ? false : (/^\d+$/.test(t.value) ? +t.value : t.value); setChanged(k === 'cards' ? 'cards' : k === 'lang' ? 'lang' : 'display'); return; }
  if (t.dataset.rng) { const k = t.dataset.rng, o = (s.ranges[k] || ['', '', '']).slice(); o[+t.dataset.i] = num0(t.value) ? +t.value : ''; if (o.every(v => v === '')) delete s.ranges[k]; else s.ranges[k] = o; setChanged('sliders'); return; }
  if (t.dataset.plt) { const k = t.dataset.plt, v = t.value.trim(); if (v === '') delete s.plots[k]; else s.plots[k] = /^[-+]?[\d.]+(e[-+]?\d+)?$/i.test(v) ? +v : v; setChanged('plots'); }
});
$('#setBody').addEventListener('click', e => {
  const t = e.target, s = SET();
  if (t.id === 'cardsOpen' || t.id === 'cardsClose') { const c = t.id === 'cardsClose'; document.querySelectorAll('[data-cid]').forEach(n => { if (!/^sec-/.test(n.dataset.cid)) uiPref.closed[n.dataset.cid] = c; }); s.cards = 'remember'; saveUI(); renderInputs(); compute(); applySecState(); setRender(); }
  if (t.id === 'setReset') { uiPref.set = { ...SET0, ranges: {}, plots: {} }; saveUI(); applyDisplay(); renderInputs(); compute(); setRender(); }
  if (t.id === 'rngReset') { s.ranges = {}; setChanged('sliders'); setRender(); }
  if (t.id === 'pltReset') { s.plots = {}; setChanged('plots'); setRender(); }
});
// manual: contents links scroll inside whichever copy was clicked
document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); const box = a.closest('.man'), h = box && box.querySelector(`[data-sec="${a.dataset.go}"]`); if (h) h.scrollIntoView({ block: 'start' }); });
function manualHTML() { return (i18nLang() === 'es' && typeof MANUAL_HTML_ES === 'string') ? MANUAL_HTML_ES : MANUAL_HTML; }
function aboutHTML() { return (i18nLang() === 'es' && typeof ABOUT_HTML_ES === 'string') ? ABOUT_HTML_ES : ABOUT_HTML; }
function refreshDocs() { const mb = $('#manualBox'); if (mb) mb.innerHTML = manualHTML(); const ab = $('#aboutBox'); if (ab && ab.innerHTML) ab.innerHTML = aboutHTML(); }
$('#manualBox').innerHTML = manualHTML();
applyDisplay();

{
  const links = [...document.querySelectorAll('.secnav a')];
  const io = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting) links.forEach(a => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + en.target.id))); }), { rootMargin: '-40% 0px -55% 0px' });
  ['design', 'construction', 'optimize', 'analysis', 'docs'].forEach(id => io.observe(document.getElementById(id)));
}
// sections and analysis groups open and close like cards; their state is the person's own choice (not the all-cards setting)
function applySecState() { document.querySelectorAll('.sec[data-cid], .subgrp[data-cid]').forEach(n => { const c = !!uiPref.closed[n.dataset.cid]; n.classList.toggle('closed', c); const b = n.querySelector('.ctog'); if (b) { b.setAttribute('aria-expanded', String(!c)); const ch = b.querySelector('.chev'); if (ch) ch.textContent = c ? '▸' : '▾'; } }); }
/*DRVUI*/
/*OPTUI*/
/*ZOBUI*/
/*ABUI*/
$('#out').addEventListener('click', e => { if (e.target.id === 'goOpt') { const s = $('#optimize'); if (s.classList.contains('closed')) toggleCard(s, 'sec-optimize'); s.scrollIntoView({ block: 'start' }); const h = s.querySelector('.ctog'); if (h) h.focus({ preventScroll: true }); } });
applySecState();
document.querySelectorAll('.secnav a').forEach(a => a.addEventListener('click', () => { const n = document.querySelector(a.getAttribute('href')); if (n && n.classList.contains('closed')) toggleCard(n, n.dataset.cid); }));
renderInputs(); compute();
if (/^#(design|construction|optimize|analysis|docs)$/.test(location.hash)) { const n = document.getElementById(location.hash.slice(1)); if (n) setTimeout(() => n.scrollIntoView(), 50); }
}
