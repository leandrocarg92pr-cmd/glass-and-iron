// ---------- files: tube library and sessions, in folders (desktop app) or in this browser ----------
const LIBK = 'txdesign-tubelib', FAM_NAME = { koren: 'Koren', tri: 'Koren triode', pent: 'Koren pentode', pow: 'Power law', poly: 'Polynomial surface', table: 'Interpolated table', lin: 'Linear', ayumi: 'Ayumi', cl: 'Child–Langmuir' };
let DESK = null, DL = null, instState = 'unavailable', deskFull = 'unknown', libFolder = [];   // libFolder: items read from the folder
let LIB = []; try { LIB = JSON.parse(localStorage.getItem(LIBK) || '[]'); } catch (e) { LIB = []; }
const saveLibLocal = () => { try { localStorage.setItem(LIBK, JSON.stringify(LIB)); return true; } catch (e) { return false; } };
let DEF_DIR = '~/Documents/Glass and Iron';   // older installs keep ~/Documents/Transformer Designer if it already exists
const libDir = () => SET().libDir || DEF_DIR + '/Tube library';
const sesDir = () => SET().sesDir || DEF_DIR + '/Sessions';
const useFolders = () => !!(DESK && DESK.fs && deskFull === 'granted');
// file names are kept to plain ASCII: the desktop file layer on Windows mangled non-ASCII names (an en dash became "â€“"); the display name stays inside the file
const ASCII_MAP = { '–': '-', '—': '-', '−': '-', 'µ': 'u', 'μ': 'u', '×': 'x', '·': '-', '’': "'", '‘': "'", '“': '', '”': '', 'Ω': 'Ohm', '°': 'deg' };
const safeName = s => String(s || 'untitled').replace(/[–—−µμ×·’‘“”Ω°]/g, c => ASCII_MAP[c]).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '_')
  .replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80) || 'untitled';
const badFileName = f => /[^\x20-\x7e]/.test(f);
const famOf = M => M.type === 'tri' || M.type === 'pent' ? 'koren' : M.type;
const libAll = () => useFolders() ? libFolder : LIB;
let lastFileMsg = '';
function fileMsg(t) { lastFileMsg = t; document.querySelectorAll('.fileMsg').forEach(n => n.textContent = t); }
// desktop app: real folders once the person allows full access
(async () => {
  try {
    if (!window.claude || !window.claude.use) return;
    DL = await window.claude.use('downloads');
    DESK = await window.claude.use('desktop');
    if (DESK && DESK.install && !DESK.fs) instState = await DESK.install.state().catch(() => 'unavailable');
    if (DESK && DESK.fs) {
      try { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#16171a'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#ff4f00'; g.fillRect(52, 60, 152, 26); g.fillRect(52, 170, 152, 26); g.fillRect(52, 60, 26, 136); g.fillRect(178, 60, 26, 136); g.fillStyle = '#c9cdd4'; g.fillRect(115, 60, 26, 136); DESK.app.dock.setIcon(c.toDataURL('image/png')).catch(() => {}); } catch (e) {}
      deskFull = await DESK.permissions.state('full-access').catch(() => 'unavailable');
      if (deskFull === 'granted') await pickDefDir();
      if (deskFull === 'granted') await libLoadFolder();
    }
  } catch (e) { console.error(e); }
  refreshFilesUI();
})();
async function pickDefDir() { try { if (!(await DESK.fs.exists(DEF_DIR)) && await DESK.fs.exists('~/Documents/Transformer Designer')) DEF_DIR = '~/Documents/Transformer Designer'; } catch (e) {} }
async function deskConnect() {
  if (!DESK || !DESK.permissions) return;
  try { const st = await DESK.permissions.request(['full-access']); deskFull = st['full-access']; } catch (e) { deskFull = 'denied'; fileMsg('Folder access was not allowed: ' + e.message); }
  if (useFolders()) { await pickDefDir(); await libLoadFolder(); fileMsg('Folders connected.'); }
  refreshFilesUI();
}
async function libLoadFolder() {
  const fs = DESK.fs, dir = libDir(); libFolder = [];
  try { if (!(await fs.exists(dir))) return; const ents = await fs.readdir(dir);
    for (const e of ents) if (e.isFile && /\.json$/i.test(e.name)) { try { const o = JSON.parse(await fs.readFile(dir + '/' + e.name, 'utf8')); if (o && o.kind === 'txdesign-tube' && o.model) libFolder.push({ ...o, file: e.name }); } catch (err) { console.warn('skip', e.name, err); } }
    // rename files saved under a mangled (non-ASCII) name by earlier versions: write the clean name, move the old one to the Trash
    for (const t of libFolder) if (badFileName(t.file)) { const clean = safeName(t.name) + '.tube.json'; try { if (!(await fs.exists(dir + '/' + clean))) { const { file, ...o } = t; await writeJSON(dir, clean, o); } if (DESK.shell && DESK.shell.trashItem) await DESK.shell.trashItem(dir + '/' + t.file); t.file = clean; } catch (err) { console.warn('rename', t.file, err); } }
    libFolder.sort((a, b) => a.name.localeCompare(b.name));
  } catch (e) { fileMsg('Cannot read the library folder: ' + e.message); }
}
async function writeJSON(dir, name, obj) {
  const fs = DESK.fs; await fs.mkdir(dir, { recursive: true }); const path = dir + '/' + name; await fs.writeFile(path, JSON.stringify(obj, null, 1), 'utf8'); return path;
}
async function offerDownload(filename, obj) {
  const data = JSON.stringify(obj, null, 1);
  if (DL) { try { await DL.save({ filename, data }); fileMsg('Saved ' + filename + '.'); return true; } catch (e) { if (e && e.code === 'declined') { fileMsg('Download declined.'); return false; } } }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); fileMsg('Saved ' + filename + '.'); return true; }
  catch (e) { fileMsg('This view cannot save files: ' + e.message); return false; }
}
const readFiles = (files, each) => Promise.all([...files].map(f => new Promise(res => { const r = new FileReader(); r.onload = () => { try { each(JSON.parse(r.result), f.name); } catch (e) { fileMsg(`${f.name}: not a valid file.`); } res(); }; r.readAsText(f); })));
// ---- tube entries
function tubeEntry(name, notes, Mo) {
  const t = S.tube, M = { ...(Mo || t.model) }, withFit = !!(t.fit && t.fit.traces && t.fit.traces.length && (Mo || M.fam)), fit = withFit ? JSON.parse(JSON.stringify(t.fit)) : null, img = withFit ? (() => { try { return localStorage.getItem(FIMGK + key); } catch (e) { return null; } })() : null;
  delete M.name;
  return { kind: 'txdesign-tube', v: 1, id: 'T' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name || M.name || 'Tube', notes: notes || '', family: famOf(M), fam: M.fam || famOf(M), base: TUBE.isTri(M) ? 'tri' : 'pent', model: M, fit, image: img || null, saved: new Date().toISOString() };
}
async function libSave(entry) {
  if (useFolders()) {
    const clash = libFolder.find(x => x.name === entry.name), file = clash ? clash.file : safeName(entry.name) + '.tube.json';
    if (clash) entry.id = clash.id;
    try { const p = await writeJSON(libDir(), file, entry); fileMsg('Saved to ' + p); await libLoadFolder(); } catch (e) { fileMsg('Could not write the library file: ' + e.message); }
  } else {
    const i = LIB.findIndex(x => x.name === entry.name); if (i >= 0) { entry.id = LIB[i].id; LIB[i] = entry; } else LIB.push(entry);
    if (!saveLibLocal()) { entry.image = null; if (!saveLibLocal()) fileMsg('Browser storage is full: export the library to a file.'); else fileMsg('Saved without its plot image (browser storage is limited).'); }
    else fileMsg(`Saved "${entry.name}" in this browser.`);
  }
  refreshFilesUI();
}
async function libDelete(id) {
  if (useFolders()) { const e = libFolder.find(x => x.id === id); if (!e) return; try { await DESK.shell.trashItem(libDir() + '/' + e.file); fileMsg(`Moved ${e.file} to the Trash.`); } catch (err) { fileMsg('Could not move it to the Trash: ' + err.message); } await libLoadFolder(); }
  else { LIB = LIB.filter(x => x.id !== id); saveLibLocal(); fileMsg('Removed from this browser.'); }
  refreshFilesUI();
}
function libUse(id, toLab) {
  const e = libAll().find(x => x.id === id); if (!e || S.app !== 'OPT') return;
  const t = S.tube; t.model = { ...e.model, name: e.name }; t.key = 'lib:' + e.id;
  if (toLab && e.fit) { t.fit = JSON.parse(JSON.stringify(e.fit)); t.fit.fitted = { ...e.model }; t.fit.model = e.model.fam || (famOf(e.model) === 'poly' ? 'poly' + (e.model.deg || 3) : famOf(e.model)); fitRes = null; fitCmp = null; if (e.image) { try { localStorage.setItem(FIMGK + key, e.image); } catch (err) {} fitImgKey = null; } t.tab = 'fit'; }
  else t.tab = 'op';
  linMemo = '';
  renderTube(); quickTube(); fileMsg(`Using "${e.name}" in the tube stage${toLab ? ', traces loaded in the lab' : ''}.`);
}
function libHTML() {
  const L0 = libAll(), q = libQ.toLowerCase(), L = q ? L0.filter(e => e.name.toLowerCase().includes(q) || (e.notes || '').toLowerCase().includes(q) || (FAM_NAME[e.family] || '').toLowerCase().includes(q)) : L0, where = useFolders() ? `Folder: <code>${esc(libDir())}</code>` : 'Saved in this browser.';
  const rows = L.map(e => `<tr><td><button class="btn" data-lib-use="${esc(e.id)}">Use</button></td><td><b>${esc(e.name)}</b>${e.notes ? `<div class="note">${esc(e.notes)}</div>` : ''}</td><td>${esc(e.fam && e.fam !== 'koren' ? labName(e.fam) : (FAM_NAME[e.family] || e.family))} ${e.base === 'tri' ? 'triode' : 'pentode'}</td><td class="num">${e.model.Pa ?? '—'} W</td><td class="num">${e.model.Vh || 6.3} V ${e.model.Ih || '—'} A</td><td>${e.fit && e.fit.traces && e.fit.traces.length ? `${e.fit.traces.length} traces` : '—'}</td><td class="note">${esc((e.saved || '').slice(0, 10))}</td>
    <td style="white-space:nowrap">${e.fit ? `<button class="btn" data-lib-lab="${esc(e.id)}">Open in lab</button> ` : ''}<button class="btn" data-lib-exp="${esc(e.id)}">Export</button> <button class="btn" data-lib-del="${esc(e.id)}" aria-label="Delete ${esc(e.name)}">${useFolders() ? 'Trash' : 'Delete'}</button></td></tr>`).join('');
  return `<div class="libbox">
    <div class="fields" style="padding:0 0 8px"><label>Name<input id="libName" value="${esc(S.tube.model.name && S.tube.key === 'custom' ? 'My ' + S.tube.model.name : (S.tube.model.name || ''))}" placeholder="e.g. EL34 Svetlana, my curves"></label><label>Notes (datasheet, screen voltage, source)<input id="libNotes" placeholder="optional"></label>
      <label>Heater (V)<input id="libVh" inputmode="decimal" value="${S.tube.model.Vh || 6.3}"></label><label>Heater current (A)<input id="libIh" inputmode="decimal" value="${S.tube.model.Ih || 1.5}"></label></div>
    <div class="row" style="padding:0 0 8px"><button class="btn pri" id="libSave">Save the current tube${S.tube.fit && S.tube.fit.traces && S.tube.fit.traces.length && S.tube.model.fam ? ' and its lab traces' : ''}</button><label class="btn" style="display:inline-flex;align-items:center">Import tube or SPICE files<input type="file" id="libImp" accept=".json,.inc,.lib,.txt,.cir,.mod,.sub,.cmp" multiple hidden></label>${L.length ? '<button class="btn" id="libExpAll">Export all</button>' : ''}${useFolders() ? '<button class="btn" id="libShow">Show the folder</button><button class="btn" id="libReload">Reload the folder</button>' : ''}</div>
    <p class="note" style="margin:0 0 8px">${where} ${filesHint()}</p><p class="note fileMsg" style="margin:0 0 8px">${esc(lastFileMsg)}</p>
    ${pickHTML()}<p class="note" style="margin:0 0 8px">Import takes tube files from this app and SPICE model files: Koren (triode and pentode), Ayumi (v3, LTspice and TINA forms) and Child–Langmuir (Leach/Rydel) subcircuits in .inc, .lib, .txt or .cir files.</p>
    ${L0.length > 8 ? `<div class="row" style="padding:0 0 8px"><input id="libQ" placeholder="Filter the library (name, family, file)" value="${esc(libQ)}" style="width:22em"><span class="note">${L.length} of ${L0.length}</span></div>` : ''}
    ${L.length ? `<div class="scroll"><table class="res lib"><tr><th></th><th>Tube</th><th>Model</th><th>Plate</th><th>Heater</th><th>Lab data</th><th>Saved</th><th></th></tr>${rows}</table></div>` : '<p class="note">No tubes yet. Fit one in the lab, or set a preset and save it.</p>'}</div>`;
}
// ---- importing SPICE models and big libraries: pick before adding
let impPick = null, libQ = '';
function spiceEntry(x) {
  const fam = x.family === 'koren' ? 'koren' : x.family;
  const nm = `${x.name} (${FAM_NAME[fam] || fam})`;
  return { kind: 'txdesign-tube', v: 1, id: 'T' + Math.random().toString(36).slice(2, 10), name: nm, notes: `${FAM_NAME[fam] || fam} SPICE model from ${x.file}${x.model.ratingsFrom ? '; ratings: ' + x.model.ratingsFrom : ''}${x.note ? '; ' + x.note : ''}${x.notice ? '; ' + x.notice : ''}`, family: fam, fam, base: x.base, model: { ...x.model, name: nm }, fit: null, image: null, saved: new Date().toISOString(), spice: { file: x.file, subckt: x.name, caps: x.caps, ...(x.notice ? { notice: x.notice } : {}) } };
}
const isPower = e => (e.model.Pa || 0) >= 8 && !/placeholder/.test(e.model.ratingsFrom || '');
function pickHTML() {
  if (!impPick) return '';
  const P = impPick, q = P.q.toLowerCase(), vis = P.list.filter(x => !q || x.e.name.toLowerCase().includes(q) || (x.e.notes || '').toLowerCase().includes(q)), n = P.list.filter(x => x.on).length;
  const rows = vis.slice(0, 400).map(x => `<tr><td><input type="checkbox" data-pick="${P.list.indexOf(x)}" ${x.on ? 'checked' : ''} aria-label="Import ${esc(x.e.name)}"></td><td><b>${esc(x.e.name)}</b></td><td>${esc(FAM_NAME[x.e.family] || x.e.family)} ${x.e.base === 'tri' ? 'triode' : 'pentode'}</td><td class="num">${x.e.model.Pa ?? '—'} W${/placeholder/.test(x.e.model.ratingsFrom || '') ? ' ?' : ''}</td><td class="note">${esc((x.e.spice && x.e.spice.file) || '')}</td></tr>`).join('');
  const why = {}; P.skipped.forEach(s => why[s.why] = (why[s.why] || 0) + 1);
  return `<div class="pickbox" style="border:1px solid var(--rule);border-radius:10px;padding:10px 12px;margin:0 0 12px">
    <h3 style="margin:0 0 6px">Import: ${P.list.length} tube model${P.list.length === 1 ? '' : 's'} found, ${n} selected</h3>
    ${P.skipped.length ? `<p class="note" style="margin:0 0 6px">Not imported (${P.skipped.length}): ${Object.entries(why).map(([w, c]) => `${c} ${esc(w)}`).join('; ')}. Rectifier diodes, multi-section and filament-heated subcircuits and other formulations are left out.</p>` : ''}
    <div class="row" style="padding:0 0 6px;gap:8px;flex-wrap:wrap"><input id="pickQ" placeholder="Filter by name" value="${esc(P.q)}" style="width:12em"><button class="btn" data-pickset="all">Select all</button><button class="btn" data-pickset="power">Power tubes only</button><button class="btn" data-pickset="none">None</button><button class="btn pri" id="pickGo">Add ${n} to the library</button><button class="btn" id="pickCancel">Cancel</button></div>
    <p class="note" style="margin:0 0 6px">Plate and screen ratings and heaters are not in SPICE files: they come from a table of tube types built into the app (check the datasheet), or a 10 W placeholder marked “?”. Names already in your library start unticked; adding one replaces it.</p>
    <div class="scroll" style="max-height:340px;overflow:auto"><table class="res lib"><tr><th></th><th>Tube</th><th>Model</th><th>Plate</th><th>File</th></tr>${rows}</table></div>${vis.length > 400 ? `<p class="note">Showing 400 of ${vis.length}: filter to see the rest.</p>` : ''}</div>`;
}
async function libSaveMany(list) {
  if (useFolders()) { for (const e of list) { const clash = libFolder.find(x => x.name === e.name), file = clash ? clash.file : safeName(e.name) + '.tube.json'; try { await writeJSON(libDir(), file, e); } catch (err) { fileMsg('Could not write ' + file + ': ' + err.message); return; } } await libLoadFolder(); }
  else { list.forEach(e => { const i = LIB.findIndex(x => x.name === e.name); if (i >= 0) { e.id = LIB[i].id; LIB[i] = e; } else LIB.push(e); }); if (!saveLibLocal()) { fileMsg('Browser storage is full: export the library to a file, or use the desktop app with folders.'); return; } }
  fileMsg(`Added ${list.length} tube${list.length === 1 ? '' : 's'} to the library${useFolders() ? ' folder' : ''}.`);
}
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('button'); if (!b || !impPick) return;
  if (b.dataset.pickset) { const m = b.dataset.pickset; impPick.list.forEach(x => x.on = m === 'all' ? true : m === 'none' ? false : isPower(x.e)); refreshFilesUI(); }
  if (b.id === 'pickCancel') { impPick = null; refreshFilesUI(); }
  if (b.id === 'pickGo') { const L = impPick.list.filter(x => x.on).map(x => x.e); b.disabled = true; b.textContent = 'Adding…'; await libSaveMany(L); impPick = null; refreshFilesUI(); }
});
document.addEventListener('change', e => { const t = e.target; if (impPick && t.dataset && t.dataset.pick != null) { impPick.list[+t.dataset.pick].on = t.checked; const h = document.querySelector('.pickbox h3'); if (h) h.textContent = `Import: ${impPick.list.length} tube models found, ${impPick.list.filter(x => x.on).length} selected`; const g = document.getElementById('pickGo'); if (g) g.textContent = `Add ${impPick.list.filter(x => x.on).length} to the library`; } });
document.addEventListener('input', e => { const t = e.target; if (t.id === 'pickQ' && impPick) { impPick.q = t.value; const pos = t.selectionStart; refreshFilesUI().then(() => { const n = document.getElementById('pickQ'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); } if (t.id === 'libQ') { libQ = t.value; const pos = t.selectionStart; refreshFilesUI().then(() => { const n = document.getElementById('libQ'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); } });
function filesHint() {
  if (useFolders()) return '';
  if (DESK && DESK.fs) return deskFull === 'denied' ? `Folder access was turned off. <button class="btn" data-desk-manage>Permissions</button>` : deskFull === 'unavailable' ? 'Folder access is not available for this app here; export and import files instead.' : `<button class="btn" data-desk-connect>Use folders on this computer</button>`;
  if (instState === 'installed' && DESK.install.open) return 'The desktop app is installed: open it to keep the library and sessions in folders. <button class="btn" data-desk-open>Open the app</button>';
  return 'To keep the library and sessions as files in folders on your computer, install this page as a desktop app (Install as app, in the Claude desktop app). Here, export and import files instead.' + (instState === 'available' ? ' <button class="btn" data-desk-install>Install as app</button>' : '');
}
// ---- sessions: everything (all designs, the shared topology, settings, plot images)
function sessionObj(name) {
  const images = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(IMGK) || k.startsWith(FIMGK)) images[k] = localStorage.getItem(k); } } catch (e) {}
  return { kind: 'txdesign-session', v: 1, name, saved: new Date().toISOString(), stores, key, proj, settings: uiPref.set || null, images };
}
function sessionLoad(o, name) {
  if (!o || o.kind !== 'txdesign-session' || !o.stores || !o.stores[o.key]) { fileMsg(`${name}: not a session file.`); return; }
  healAll(o.stores, o.key); stores = o.stores; key = o.key; S = stores[key]; proj = healProj(o.proj, S);
  if (o.settings) { uiPref.set = o.settings; saveUI(); applyDisplay(); }
  Object.entries(o.images || {}).forEach(([k, v]) => { try { localStorage.setItem(k, v); } catch (e) {} });
  imgKey = null; fitImgKey = null; tubeImg = null; fitImg = null; tradeRes = null;
  renderInputs(); compute(); save(); fileMsg(`Opened session "${o.name || name}".`);
}
let sesList = [];
async function sesLoadFolder() {
  sesList = []; if (!useFolders()) return; const fs = DESK.fs, dir = sesDir();
  try { if (!(await fs.exists(dir))) return; for (const e of await fs.readdir(dir)) if (e.isFile && /\.json$/i.test(e.name)) { const st = await fs.stat(dir + '/' + e.name).catch(() => null); sesList.push({ file: e.name, mtime: st ? st.mtimeMs : 0 }); } sesList.sort((a, b) => b.mtime - a.mtime); } catch (e) { fileMsg('Cannot read the sessions folder: ' + e.message); }
}
function sessionsHTML() {
  const rows = sesList.map(s => `<tr><td><button class="btn" data-ses-open="${esc(s.file)}">Open</button></td><td>${esc(s.file.replace(/\.txsession\.json$|\.json$/i, ''))}</td><td class="note">${s.mtime ? new Date(s.mtime).toLocaleString() : ''}</td><td><button class="btn" data-ses-del="${esc(s.file)}">Trash</button></td></tr>`).join('');
  return `<div class="fields" style="padding:0 14px 8px"><label class="full">Session name<input id="sesName" value="${esc(SET().lastSession || 'Amplifier ' + new Date().toISOString().slice(0, 10))}"></label></div>
    <div class="row"><button class="btn pri" id="sesSave">${useFolders() ? 'Save session to the folder' : 'Save session file'}</button>${useFolders() ? '<button class="btn" id="sesShow">Show the folder</button>' : ''}<label class="btn" style="display:inline-flex;align-items:center">Open session file<input type="file" id="sesImp" accept=".json,application/json" hidden></label><button class="btn" id="resetD" title="Loads the classic design for this case when there is one, otherwise the blank template">Reset this case</button><select id="classicD" class="btn" aria-label="Load a classic design"><option value="">Load a classic design…</option>${Object.entries(CLASSICS).map(([k, c]) => `<option value="${k}">${esc(TR(c.label))}</option>`).join('')}</select><label class="chk bootLastLbl" style="display:inline-flex;align-items:center;gap:6px;margin-left:8px"><input type="checkbox" id="bootLastChk" ${SET().bootLast ? 'checked' : ''}> Open the last session at start</label></div>
    <p class="note" style="padding:0 14px;margin:0">${useFolders() ? `Folder: <code>${esc(sesDir())}</code>` : ''} A session holds every design (output and power transformers, all cases), the amplifier topology, your settings and the plot images. ${filesHint()}</p><p class="note fileMsg" style="padding:0 14px;margin:4px 0 8px">${esc(lastFileMsg)}</p>
    ${useFolders() && sesList.length ? `<div class="scroll" style="padding:0 14px 12px"><table class="res lib">${rows}</table></div>` : ''}
    <details style="padding:0 14px 12px" open><summary>Export this design (JSON, for a winder or manufacturer)</summary><p class="note" style="margin:6px 0 0">This case only: the inputs plus a build sheet (core and stack, gap, every winding's turns, wire, strands, sections and layers, the build order and insulation, and the main results). Paste it back below to reopen it.</p><div class="row" style="padding:8px 0"><button class="btn" id="dlJ">Download design JSON</button><button class="btn" id="copyJ">Copy design JSON</button><span class="note" id="copyMsg"></span></div>
      <div class="fields" style="padding:0"><label class="full">Paste a design JSON to load it<textarea id="pasteJ"></textarea></label></div><div class="row" style="padding:8px 0 0"><button class="btn" id="loadJ">Load pasted design</button></div></details>`;
}
async function refreshFilesUI() {
  if (useFolders()) await sesLoadFolder();
  const fb = $('#fileBox'); if (fb) { const open = fb.querySelector('details.box'); fb.innerHTML = box('Sessions: save and open', sessionsHTML(), !open || open.open); }
  if (S.app === 'OPT' && S.tube && S.tube.on) { if (S.tube.tab === 'lib') renderTube(); else { const tb = document.querySelector('[data-ttab="lib"]'); if (tb) tb.textContent = `Tube library (${libAll().length})`; } }
  const st = $('#setDlg'); if (st && st.open && setTab === 'files') setRender();
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.hasAttribute('data-desk-connect')) return deskConnect();
  if (b.hasAttribute('data-desk-manage')) { try { await DESK.permissions.manage(); deskFull = await DESK.permissions.state('full-access'); if (useFolders()) await libLoadFolder(); } catch (err) { fileMsg(err.message); } return refreshFilesUI(); }
  if (b.hasAttribute('data-desk-install')) { try { const r = await DESK.install.request(); if (r === 'installed') { instState = 'installed'; fileMsg('Installed: open the app, then allow folder access.'); refreshFilesUI(); } else if (r !== 'cancelled') fileMsg('Install ' + r + '.'); } catch (err) { fileMsg('Install is not available here: ' + err.message); } return; }
  if (b.hasAttribute('data-desk-open')) { try { await DESK.install.open(); } catch (err) { fileMsg(err.message); } return; }
  if (b.id === 'libSave') {
    const name = ($('#libName').value || '').trim() || S.tube.model.name || 'Tube', vh = parseFloat($('#libVh').value), ih = parseFloat($('#libIh').value);
    if (vh > 0) S.tube.model.Vh = vh; if (ih > 0) S.tube.model.Ih = ih;
    return libSave(tubeEntry(name, ($('#libNotes').value || '').trim()));
  }
  if (b.dataset.libUse) return libUse(b.dataset.libUse, false);
  if (b.dataset.libLab) return libUse(b.dataset.libLab, true);
  if (b.dataset.libDel) return libDelete(b.dataset.libDel);
  if (b.dataset.libExp) { const x = libAll().find(q => q.id === b.dataset.libExp); if (x) { const { file, ...o } = x; return offerDownload(safeName(x.name) + '.tube.json', o); } }
  if (b.id === 'libExpAll') return offerDownload('tube-library.json', { kind: 'txdesign-tubelib', v: 1, tubes: libAll().map(({ file, ...o }) => o) });
  if (b.id === 'libShow') { try { await DESK.fs.mkdir(libDir(), { recursive: true }); await DESK.shell.openPath(libDir()); } catch (err) { fileMsg(err.message); } return; }
  if (b.id === 'libReload') { await libLoadFolder(); return refreshFilesUI(); }
  if (b.id === 'sesSave') {
    const name = ($('#sesName').value || '').trim() || 'Session'; SET().lastSession = name; saveUI();
    if (useFolders()) { try { const p = await writeJSON(sesDir(), safeName(name) + '.txsession.json', sessionObj(name)); fileMsg('Saved to ' + p); } catch (err) { fileMsg('Could not write the session: ' + err.message); } return refreshFilesUI(); }
    return offerDownload(safeName(name) + '.txsession.json', sessionObj(name));
  }
  if (b.id === 'dlJ') { const nm = safeName((($('#sesName') || {}).value || 'design') + ' ' + (S.app === 'OPT' ? 'OPT' : 'PT') + ' ' + S.topo + ' ' + S.core); return offerDownload(nm + '.design.json', designExport()); }
  if (b.id === 'sesShow') { try { await DESK.fs.mkdir(sesDir(), { recursive: true }); await DESK.shell.openPath(sesDir()); } catch (err) { fileMsg(err.message); } return; }
  if (b.dataset.sesOpen) { try { const o = JSON.parse(await DESK.fs.readFile(sesDir() + '/' + b.dataset.sesOpen, 'utf8')); sessionLoad(o, b.dataset.sesOpen); refreshFilesUI(); } catch (err) { fileMsg('Could not open it: ' + err.message); } return; }
  if (b.dataset.sesDel) { try { await DESK.shell.trashItem(sesDir() + '/' + b.dataset.sesDel); fileMsg('Moved to the Trash.'); } catch (err) { fileMsg(err.message); } return refreshFilesUI(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'libImp' && t.files && t.files.length) {
    // tube files (JSON) and SPICE model files (.inc .lib .txt .cir .mod) go to a picker first
    const got = [], skipped = [];
    await Promise.all([...t.files].map(f => new Promise(res => { const r = new FileReader(); r.onload = () => {
      let txt; try { txt = new TextDecoder('utf-8', { fatal: true }).decode(r.result); } catch (e) { txt = new TextDecoder('latin1').decode(r.result); } let o = null; try { o = JSON.parse(txt); } catch (e) {}
      if (o && o.kind === 'txdesign-tube' && o.model) got.push(o); else if (o && o.kind === 'txdesign-tubelib' && Array.isArray(o.tubes)) got.push(...o.tubes.filter(x => x && x.model));
      else if (!o) { const p = TUBE.parseSpice(txt, f.name); p.tubes.forEach(x => got.push(spiceEntry(x))); skipped.push(...p.skipped); }
      else fileMsg(`${f.name}: not a tube file.`); res(); }; r.readAsArrayBuffer(f); })));
    const seen = new Set(), have = new Set(libAll().map(e => e.name));
    impPick = { list: got.filter(e => { const k = e.name + '|' + (e.family || ''); if (seen.has(k)) return false; seen.add(k); return true; }).map(e => ({ e, on: !have.has(e.name) })), skipped, q: '' };
    t.value = ''; refreshFilesUI();
  }
  if (t.id === 'sesImp' && t.files && t.files[0]) { await readFiles([t.files[0]], (o, n) => sessionLoad(o, n)); t.value = ''; refreshFilesUI(); }
});

// ---- Settings: files and folders
function filesSetHTML() {
  const inst = DESK && DESK.install, st = useFolders() ? 'Connected: the library and sessions are files in the folders below.' : DESK && DESK.fs ? 'This app window can use folders once you allow full access.' : 'This is the browser view: the library lives in this browser, and sessions are saved and opened as files through your downloads.';
  return `<h3>Where things are kept</h3><p>${st}</p>
    <div class="fields"><label class="full">Tube library folder (one file per tube, name.tube.json)<input data-dir="libDir" value="${esc(libDir())}" ${useFolders() ? '' : 'disabled'}></label>
    <label class="full">Sessions folder (name.txsession.json)<input data-dir="sesDir" value="${esc(sesDir())}" ${useFolders() ? '' : 'disabled'}></label></div>
    <div class="row" style="padding:8px 0 0">${useFolders() ? '<button class="btn" id="libShow">Show the library folder</button><button class="btn" id="sesShow">Show the sessions folder</button>' : DESK && DESK.fs ? '<button class="btn pri" data-desk-connect>Use folders on this computer</button>' : ''}${inst && !(DESK && DESK.fs) ? (instState === 'available' ? '<button class="btn pri" data-desk-install>Install as app</button>' : instState === 'installed' && DESK.install.open ? '<button class="btn pri" data-desk-open>Open the app</button>' : '') : ''}</div>
    <p class="note fileMsg">${esc(lastFileMsg)}</p>
    <h3>How it works</h3><ul class="note"><li>Folders on your computer need the installed app: open this page in the Claude desktop app, choose Install as app, open the installed app and allow full access when asked. Paths starting with ~ are in your home folder.</li>
    <li>In a browser, tubes are kept in this browser's storage; use Export and Import in the library to move them as .tube.json files. Sessions are saved as .txsession.json downloads and opened with Open session file.</li>
    <li>A tube file holds the model, the ratings and heater, your notes, and (when fitted in the lab) the digitized traces and the calibrated plot image, so it reopens in the lab exactly as you left it.</li>
    <li>A session holds every design (output and power transformers, all topologies and cores), the amplifier topology, your settings and the plot images. Tube library entries are separate and are not inside sessions.</li></ul>`;
}
document.addEventListener('change', async e => {
  const t = e.target; if (!t.dataset || !t.dataset.dir) return;
  const v = t.value.trim().replace(/[\\/]+$/, ''); if (!v) return; SET()[t.dataset.dir] = v; saveUI();
  if (t.dataset.dir === 'libDir' && useFolders()) await libLoadFolder();
  refreshFilesUI(); fileMsg('Folder set: ' + v);
});

// a build sheet for a winder: the inputs (reloadable) and what to wind
function designExport() {
  const r = lastDesign, out = { kind: 'txdesign-design', v: 1, app: S.app, topo: S.topo, core: S.core, saved: new Date().toISOString(), inputs: JSON.parse(JSON.stringify(S)) };
  if (r && !r.fatal) {
    const g = r.geo, mm = v => +(v * 1e3).toFixed(2);
    out.build = {
      core: g.type === 'EI' ? { type: 'EI', centreLeg_mm: S.ei.a, stack_mm: S.ei.S, window_w_mm: mm(g.w), window_h_mm: mm(g.h), stackingFactor: S.ei.kst } : { type: 'toroid', OD_mm: S.tor.OD, ID_mm: S.tor.ID, height_mm: S.tor.HT, stackingFactor: S.tor.kst },
      material: { preset: S.matKey, Js_T: S.mat.Js, lamination_mm: S.mat.d },
      gap_mm: S.gapMode === 'none' ? 0 : +(r.lg * 1e3).toFixed(3), gapNote: S.core === 'EI' ? 'total in the magnetic path (2 × spacer for a butt gap)' : 'total, cut core',
      buildOrder_coreOutward: S.build,
      insulation_mm: { bobbinOrWrap: S.ins.tb, endMargin: S.ins.marg, betweenLayers: S.ins.tl, betweenSections: S.ins.ts, outerWrap: S.ins.to },
      windings: r.rows.map(x => { const w = r.W.find(q => q.id === x.id) || {}; return { id: x.id, role: w.role, turns: x.N, wire_mm: w.d, awg: +(+x.awg).toFixed(1), strands: w.st || 1, parallelSections: !!w.par, sections: x.sections, layers: x.layers, Vrms: +(+x.V).toFixed(2), Iac_A: +(+x.Iac).toFixed(4), Idc_A: +(+x.Idc).toFixed(4), Rdc_ohm: +(+x.Rdc).toFixed(3) }; })
    };
    out.results = { primaryTurns: r.Np, Bpeak_T: +r.Bpk.toFixed(3), Lp_H: +r.Lm.toPrecision(4), Lleak_H: +r.Ll.toPrecision(4), Csh_F: r.Csh ? +r.Csh.toPrecision(3) : null, efficiency_pct: +r.eff.toFixed(1), tempRise_C: +r.dT.toFixed(0), ironMass_kg: +r.massFe.toFixed(3), copperMass_kg: +r.massCu.toFixed(3),
      ...(r.resp ? { fL_Hz: r.resp.fL ? +r.resp.fL.toPrecision(3) : null, fH_Hz: r.resp.fH ? +r.resp.fH.toPrecision(3) : null } : {}), ...(r.reg ? { regulation: r.reg.filter(Boolean).map(g => ({ id: g.id, noLoad_V: +g.V0.toFixed(1), loaded_V: +g.V.toFixed(1) })) } : {}) };
  }
  return out;
}
