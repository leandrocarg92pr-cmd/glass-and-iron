// ---------- sortable tables: click a column heading to rank by it; the choice survives recalculation ----------
const SORTK = 'txdesign-sort'; let sortPref = {}; try { sortPref = JSON.parse(localStorage.getItem(SORTK) || '{}'); } catch (e) { sortPref = {}; }
const SIPRE = { p: 1e-12, n: 1e-9, 'µ': 1e-6, 'μ': 1e-6, u: 1e-6, m: 1e-3, k: 1e3, M: 1e6, G: 1e9 };
function cellVal(td) {
  const t = (td.textContent || '').replace(/−/g, '-').trim();
  if (!t || /^[—–-]$/.test(t)) return null;
  if (/^saturates/i.test(t)) return Infinity;
  const m = /(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)\s*([pnµμumkMG](?=[A-Za-zΩ]))?/.exec(t.replace(/(\d),(\d{3})\b/g, '$1$2'));
  if (!m) return t.toLowerCase();
  return +m[1] * (m[2] ? SIPRE[m[2]] : 1);
}
const headRow = tb => [...tb.rows].find(r => r.querySelector('th') && !r.querySelector('th[colspan]'));
const tableSig = tb => { const h = headRow(tb), c = tb.closest('[data-cid]'); return (c ? c.dataset.cid : tb.id || 'x') + '|' + (h ? [...h.cells].map(x => x.textContent.trim().replace(/[\d.]+/g, '#')).join('|') : ''); };
function sortTable(tb, col, dir) {
  const h = headRow(tb); if (!h) return; const n = h.cells.length, rows = [...tb.rows].filter(r => r !== h && r.rowIndex > h.rowIndex);
  [...h.cells].forEach((c, i) => c.setAttribute('aria-sort', i === col && dir ? (dir > 0 ? 'ascending' : 'descending') : 'none'));
  // sort within runs of data rows; group-heading rows (a th, or fewer cells) stay where they are
  const runs = []; let cur = [];
  rows.forEach(r => { const data = r.cells.length === n && !r.querySelector('th'); if (data) cur.push(r); else { if (cur.length) runs.push(cur); runs.push(r); cur = []; } }); if (cur.length) runs.push(cur);
  runs.forEach(run => {
    if (!Array.isArray(run)) return;
    run.forEach((r, i) => { if (r.dataset.o == null) r.dataset.o = i; });
    const key = r => cellVal(r.cells[col]);
    const sorted = run.slice().sort((a, b) => {
      if (!dir) return a.dataset.o - b.dataset.o;
      const x = key(a), y = key(b);
      if (x == null || y == null) return x == null && y == null ? a.dataset.o - b.dataset.o : x == null ? 1 : -1;   // blanks last
      if (typeof x === 'number' && typeof y === 'number') return dir * (x - y) || a.dataset.o - b.dataset.o;
      if (typeof x === 'number') return -1; if (typeof y === 'number') return 1;
      return dir * String(x).localeCompare(String(y), undefined, { numeric: true }) || a.dataset.o - b.dataset.o;
    });
    const anchor = run[run.length - 1].nextSibling, par = run[0].parentNode;
    sorted.forEach(r => par.insertBefore(r, anchor));
  });
}
function decorateTables(root) {
  (root || document).querySelectorAll('table.res:not([data-sortable])').forEach(tb => {
    const h = headRow(tb); tb.dataset.sortable = '';
    if (!h || [...tb.rows].filter(r => r !== h && !r.querySelector('th')).length < 2 || tb.querySelector('td input:not([type=checkbox]), td select')) return;
    tb.classList.add('sortable');
    [...h.cells].forEach((c, i) => { if (!c.textContent.trim()) return; c.tabIndex = 0; c.dataset.col = i; c.setAttribute('aria-sort', 'none'); c.title = 'Sort by ' + c.textContent.trim(); });
    const p = sortPref[tableSig(tb)]; if (p && p.dir) sortTable(tb, p.col, p.dir);
  });
}
function onSortHead(th) {
  const tb = th.closest('table.sortable'); if (!tb) return;
  const col = +th.dataset.col, now = th.getAttribute('aria-sort'), dir = now === 'ascending' ? -1 : now === 'descending' ? 0 : 1;
  sortTable(tb, col, dir); const sig = tableSig(tb); if (dir) sortPref[sig] = { col, dir }; else delete sortPref[sig];
  try { localStorage.setItem(SORTK, JSON.stringify(sortPref)); } catch (e) {}
}
document.addEventListener('click', e => { const th = e.target.closest && e.target.closest('table.sortable th[data-col]'); if (th) onSortHead(th); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('table.sortable th[data-col]')) { e.preventDefault(); onSortHead(e.target); } });
{ let qd = false; new MutationObserver(() => { if (qd) return; qd = true; requestAnimationFrame(() => { qd = false; decorateTables(); }); }).observe(document.body, { childList: true, subtree: true }); }

// ---------- figures of merit: size- or source-independent ratios that compare designs ----------
function fomList(r) {
  const el = S.el, opt = r.isOPT, q = r.resp, m = r.massFe + r.massCu, bx = boxOf(r), F = [], pc = v => fx(100 * v, 0) + ' %';
  const add = (grp, name, def, val, guide, note) => F.push({ grp, name, def, val, guide, note: note || '' });
  const Pw = opt ? r.Pout : r.VA, u = opt ? 'W' : 'VA', Pn = opt ? 'P<sub>out</sub>' : 'S', loss = r.Pavg != null ? r.Pavg : r.Pcu + r.Pcore;
  add('Size', 'Specific power', `ρ<sub>m</sub> = ${Pn} / (m<sub>Fe</sub> + m<sub>Cu</sub>)`, fx(Pw / m, 1) + ` ${u}/kg`, opt ? '≈ 10–30 W/kg audio; guitar OPTs run higher' : '≈ 30–80 VA/kg at 50/60 Hz', 'grows as P^¼ at fixed f, B̂, J: large transformers are more weight-efficient');
  add('Size', 'Volumetric power', `ρ<sub>V</sub> = ${Pn} / V<sub>box</sub>`, fx(Pw / (bx.vol / 1000), 1) + ` ${u}/L`, opt ? '≈ 50–150 W/L' : '≈ 150–400 VA/L', 'V<sub>box</sub>: core plus the winding outside it, ' + bx.dims);
  add('Size', 'Copper share', 'm<sub>Cu</sub> / (m<sub>Fe</sub> + m<sub>Cu</sub>)', pc(r.massCu / m), '≈ 10–30 %', 'cost proxy: copper costs several times more per kg than steel');
  const fillU = r.geo.type === 'EI' ? r.b.build / (r.geo.w * (+el.fill || 85) / 100) : 2 * r.b.build / (0.7 * r.geo.ID);
  add('Utilization', 'Flux utilization', 'B̂<sub>pk</sub> / B<sub>lim</sub>', pc(r.Bpk / S.mat.Blim), opt ? 'guitar 85–100 %, hi-fi 60–80 %' : '85–100 %', 'how much of the material’s usable flux the design uses');
  add('Utilization', 'Window utilization', r.geo.type === 'EI' ? 'b / (k<sub>fill</sub> w)' : '2b / (0.7 ID)', pc(fillU), '80–100 % (above 100 % does not fit)', 'low values mean a smaller core would do');
  add('Utilization', 'Thermal utilization', 'ΔT / ΔT<sub>max</sub>', pc(r.dT / (+el.dTmax || 40)), '70–100 %', 'low values mean the copper or the core is oversized for heat');
  add('Efficiency and heat', 'Efficiency', `η = ${Pn} / (${Pn} + P<sub>Cu</sub> + P<sub>Fe</sub>)`, fx(r.eff, 1) + ' %', opt ? '≥ 90 % above 20 W' : '≥ 90 % above 100 VA');
  add('Efficiency and heat', 'Loss balance', 'P<sub>Cu</sub> / P<sub>Fe</sub>', fx(r.Pcu / Math.max(r.Pcore, 1e-9), 2), opt ? '1 maximizes η on this core; OPTs usually 3–20' : '≈ 1 for the best efficiency', 'loss is least where 2P<sub>Cu</sub> = βP<sub>Fe</sub>, near equal losses');
  add('Efficiency and heat', 'Surface loss density', 'q = P<sub>loss</sub> / A<sub>surf</sub>', fx(loss / r.As / 1e4, 3) + ' W/cm²', '≈ 0.04–0.08 W/cm² for 40–65 °C rise, natural cooling', 'independent of the heat-transfer coefficient, so it compares designs without trusting ΔT');
  if (opt && q) {
    const ML = r.Lm / Math.max(r.Ll, 1e-12), fL = q.fL || 1, fH = q.fH || 2e6, Rs = el.Rsrc, RL = q.Raa_seen || el.Raa;
    add('Bandwidth', 'Inductance ratio', 'M<sub>L</sub> = L<sub>p</sub> / L<sub>l</sub>', ML >= 1e4 ? ML.toExponential(2) : fx(ML, 0), '10³–10⁴ guitar, 10⁴–10⁵ hi-fi', `source-independent quality: f<sub>H</sub>/f<sub>L</sub> = M<sub>L</sub>(R<sub>s</sub> + R′<sub>L</sub>)² / (R<sub>s</sub>R′<sub>L</sub>) = ${fx(ML * (Rs + RL) ** 2 / (Rs * RL), 0)} here`);
    add('Bandwidth', 'Bandwidth', 'log<sub>10</sub>(f<sub>H</sub> / f<sub>L</sub>)', fx(Math.log10(fH / fL), 2) + ' decades', '≥ 3 (20 Hz–20 kHz); guitar needs ≈ 2.5 (40 Hz–10 kHz)');
    if (r.Csh > 0) { const fr = 1 / (2 * Math.PI * Math.sqrt(r.Ll * r.Csh)); add('Bandwidth', 'Resonance margin', 'f<sub>r</sub> / 20 kHz, f<sub>r</sub> = 1/(2π√(L<sub>l</sub>C<sub>sh</sub>))', fx(fr / 2e4, 1) + ' ×', '≥ 2–3 ×', `f<sub>r</sub> = ${SI(fr, 'Hz')}; L<sub>l</sub>C<sub>sh</sub> is set by the winding geometry alone`); }
    add('Bandwidth', 'Bass margin', 'f<sub>L</sub> / f<sub>pw</sub>', q.fL ? fx(q.fL / el.f, 2) : '< ' + fx(1 / el.f, 3), '≤ 0.5', 'small-signal corner against the lowest full-power note');
    const iL = r.Vp / el.Raa;
    add('Linearity', 'Magnetizing ratio', 'I<sub>m,rms</sub> / I<sub>L</sub> at f<sub>pw</sub>', pc(r.wave.rms / Math.max(iL, 1e-12)), '≤ 30 %', 'how far the core bends the tube’s load line at the lowest note');
    const thd = P => { try { const Ba = Math.sqrt(P * el.Raa) * Math.SQRT2 / (2 * Math.PI * el.f * r.Np * r.geo.Ac); if (r.Bdc + Ba > el.Bmax) return Infinity; return TX.thdLevel(r, S, P, el.f); } catch (e) { return NaN; } };
    add('Linearity', 'Low-level distortion', `THD at 0.1 W / 1 W, ${fx(el.f, 0)} Hz`, `${thdF(thd(0.1))} / ${thdF(thd(1))}`, '< 0.1 % hi-fi; guitar amps tolerate more', 'set by initial permeability and the Rayleigh loop, into R<sub>s</sub> ∥ R′<sub>L</sub>');
    if (q.DF) add('Linearity', 'Damping factor', 'DF = R<sub>L</sub> / Z<sub>out</sub>', fx(q.DF, 1), 'guitar < 2 (loose bass); hi-fi > 8');
  } else if (!opt) {
    if (r.reg) { const wr = Math.max(...r.reg.filter(Boolean).map(x => x.reg)); add('Supply', 'Regulation', 'max (V<sub>0</sub> − V<sub>FL</sub>) / V<sub>FL</sub>', fx(wr, 1) + ' %', '≤ 10 %', 'copper and leakage drop of the worst secondary'); }
    const Ifl = r.W.filter(w => w.role === 'pri').reduce((a, w) => a + w.Iac, 0), I0 = Math.hypot(r.wave.rms, r.Pcore / r.Vp);
    add('Supply', 'No-load current', 'I<sub>0</sub> / I<sub>p,FL</sub>', pc(I0 / Math.max(Ifl, 1e-9)), '≤ 10 %', 'magnetizing plus core-loss current against the full-load primary current');
    add('Supply', 'Line headroom', 'J<sub>s</sub> / (1.1 B̂<sub>pk</sub>)', fx(S.mat.Js / (1.1 * r.Bpk), 2) + ' ×', '≥ 1.05 ×', 'margin to saturation at +10 % mains');
  }
  return F;
}
function fomHTML(r) {
  const F = fomList(r), grps = [...new Set(F.map(f => f.grp))];
  const body = grps.map(g => `<tr class="dgh"><th colspan="4">${g}</th></tr>` + F.filter(f => f.grp === g).map(f => `<tr><td>${f.name}${f.note ? `<div class="note">${f.note}</div>` : ''}</td><td class="fdef">${f.def}</td><td class="num">${f.val}</td><td class="note">${f.guide}</td></tr>`).join('')).join('');
  return `<div class="scroll"><table class="res fom"><tr><th>Figure of merit</th><th>Definition</th><th>Value</th><th>Typical or target</th></tr>${body}</table></div>
    <p class="note">Ratios chosen so designs of different size, power or source can be compared. Ranges are rules of thumb, not limits; the Diagnostics card grades the hard limits. Definitions and derivations: Manual, section 12.</p>`;
}

// ---------- diagnostics: hover (or focus) a row for what drives it and how to fix it ----------
const DIAG_HELP = [
  [/^Temperature rise/, 'Losses over the outer surface: ΔT ≈ (P_Cu + P_Fe)/(h_c·A_surf). At fixed J and B, a larger core runs hotter, because losses grow with volume and surface with area.', ['Current density J', 'B_ac % (core loss)', 'Core size and stack', 'Time at full overdrive', 'Material losses (k_h, lamination)', 'Temperature-rise limit']],
  [/^Efficiency/, 'η = P/(P + P_Cu + P_Fe). Copper loss falls with thicker wire (lower J); core loss falls with lower flux or a better material.', ['Current density J', 'B_ac %', 'Core size', 'Material and lamination thickness', 'Overdrive depth']],
  [/^Insertion loss/, 'Copper resistance in series with the load: 20 log(R′_L/(R_p + R′_s + R′_L)).', ['Current density J or wire sizes', 'Turns (full-power frequency, B_ac %)', 'Core size (mean turn length)']],
  [/^Copper \/ core loss/, 'The ratio of the two losses; total loss is least near 2P_Cu = βP_Fe.', ['Current density J', 'B_ac % (turns)', 'Core size and material']],
  [/^Highest current density/, 'Current over the copper area of the most loaded winding.', ['Wire diameter or J', 'Strands', 'Sections in parallel (∥)']],
  [/^(Window fill|Hole used)/, 'How much of the window the winding build takes, with insulation and looseness.', ['Turns (full-power frequency, B_ac %)', 'Wire sizes (J)', 'Insulation thicknesses', 'Number of sections (build order)', 'Core size, stack and window']],
  [/^Layer-to-layer stress/, 'Peak voltage between adjacent layers over the interlayer insulation: 2·n_layer·V_turn/t.', ['Interlayer insulation', 'Turns per layer (sections, window height)', 'Primary voltage (power, plate load)']],
  [/^Primary to secondary/, 'Working voltage across the section insulation: B+ plus the inductive swing.', ['B+', 'Section insulation', 'Topology']],
  [/^Peak flux at the lowest/, 'B̂ = B_dc + B_ac with B_ac = k_f√2·V/(2πf N A_c).', ['Full-power frequency', 'B_ac % and peak %', 'Core area (a, stack)', 'Primary turns mode', 'Gap and DC (single-ended)', 'DC imbalance (push-pull)', 'Overdrive depth (k_f)']],
  [/^DC flux/, 'B_dc ≈ μ₀N·I_dc/(l_g + l_c/μ).', ['DC current', 'Gap', 'Turns', 'Material permeability']],
  [/^Gap fringing/, 'Flux bulging around the gap; large when the gap is not small against √A_c.', ['Gap length', 'Core area']],
  [/^Magnetizing ÷ load/, 'The core’s nonlinear current against the load current at the lowest full-power frequency.', ['Primary turns', 'Core area and permeability', 'Gap', 'Full-power frequency', 'Plate load']],
  [/^No-load current/, 'Magnetizing plus core-loss current with no load, against the full-load primary current.', ['Working flux %', 'Material', 'Core size', 'Line frequency']],
  [/^Peak flux at \+10 % line/, 'Flux with mains 10 % high: it must stay below saturation.', ['Working flux %', 'Primary turns', 'Material J_s']],
  [/^Worst regulation/, 'Secondary voltage drop from no load to full load, through copper and leakage.', ['Current density J', 'Core size', 'Line source resistance', 'Winding order (leakage)']],
  [/^Low −3 dB/, 'f_L = R_par/(2πL_p): primary inductance against the source and load in parallel.', ['Primary turns', 'Core permeability and gap', 'Source resistance (UL tap, cathode winding, triode)', 'Plate load']],
  [/^High −3 dB/, 'Set by leakage inductance (and shunt capacitance) against the source plus load.', ['Interleaving (build order)', 'Turns', 'Insulation thickness', 'Source resistance', 'Window height']],
  [/^HF resonance peak/, 'Peaking where leakage resonates with shunt capacitance, damped by the source resistance.', ['Source resistance', 'Capacitance (sections, insulation ε_r and thickness)', 'Leakage inductance', 'A Zobel network at the secondary']],
  [/^R_ac \/ R_dc/, 'Skin and proximity effect in the windings at 20 kHz.', ['Wire diameter', 'Strands', 'Layers per section (build order)']],
  [/^Plate dissipation/, 'Average plate power at the operating point or at maximum drive.', ['B+', 'Idle current I_q', 'Plate load', 'Maximum drive', 'Screen tap and cathode winding']],
  [/^Maximum drive past/, 'Past the grid-current onset the grid conducts: the driver is loaded and an RC-coupled grid blocks. The model does not include grid current.', ['Maximum drive', 'Bias (set by I_q)', 'B+', 'Cathode winding']],
  [/^(R_k|Zener) dissipation/, 'Power in the cathode part: V_k²/R_k for a bypassed resistor (the capacitor takes the AC), V_z × the average cathode current for a zener. It rises with drive in class AB.', ['Bias mode', 'Idle current I_q', 'R_k or V_z', 'Maximum drive', 'Shared or one per tube']],
  [/^Bias shift at maximum drive/, 'With a bypassed R_k the capacitor holds V_k at R_k × the average cathode current; in class AB that average grows with drive, the bias moves more negative and the output falls.', ['Idle current I_q', 'R_k', 'Plate load', 'Maximum drive']],
  [/^Grid leak against/, 'Grid current through a large R_g pushes the grid positive and can run the tube away; datasheets give a lower maximum for fixed bias than for cathode bias.', ['Grid leak R_g', 'Bias mode', 'Datasheet R_g max']],
  [/^Input capacitance unknown/, 'The grid stopper rolls off against C_in + C_ga(1 + A), the Miller capacitance.', ['C_in', 'C_ga']],
  [/^Tube stage (high|low) −3 dB/, 'Input network: the driver resistance and the grid stopper against the Miller input capacitance at the top; the coupling capacitor with R_g and, single-ended, the cathode bypass at the bottom.', ['Driver output resistance', 'Grid stopper R_gs', 'C_in, C_ga and the stage gain', 'Coupling C_c and R_g', 'Bypass C_k and R_k']],
  [/^Combined (high|low) −3 dB/, 'Transformer and tube stage together: the transformer driven through the cathode network, times the input network.', ['Transformer corners', 'Input network', 'Cathode bypass']],
  [/^Preamp headroom/, 'The largest output the preamp triode gives before it draws grid current or cuts off, against the input the driver needs at full power.', ['Preamp supply B+', 'Plate load', 'Cathode resistor', 'Driver gain']],
  [/^Preamp plate dissipation/, 'Plate current × plate-to-cathode voltage of the preamp triode at idle.', ['Preamp supply B+', 'Plate load', 'Cathode resistor']],
  [/^Preamp distortion/, 'Harmonics of the preamp output at the level that drives the output stage to its maximum.', ['Preamp headroom', 'Unbypassed R_k (local feedback)', 'Tube']],
  [/^Preamp heater–cathode/, 'The preamp cathode against the datasheet heater–cathode limit.', ['Cathode resistor', 'Heater elevation']],
  [/^Driver headroom/, 'The largest output the driver gives before one of its triodes draws grid current or cuts off, against the peak grid drive the output stage needs at its maximum.', ['Driver topology', 'Driver B+', 'Plate load', 'Cathode or bias resistor', 'Output-stage grid leak R_g', 'Output-stage maximum drive']],
  [/^Driver plate dissipation/, 'Plate current × plate-to-cathode voltage of each driver triode at idle.', ['Driver B+', 'Plate load', 'Cathode or bias resistor']],
  [/^Driver distortion/, 'Harmonics of the driver output at the level that drives the output stage to its maximum.', ['Driver headroom', 'Unbypassed R_k (local feedback)', 'Tube']],
  [/^Driver balance/, 'Gain of the second output over the first. A long-tailed pair is unbalanced by its finite tail; a cathodyne is balanced while its two loads are equal.', ['Plate loads R_a1, R_a2', 'Tail resistor R_t', 'Load on each output']],
  [/^Driver heater–cathode/, 'A cathodyne or long-tailed-pair cathode sits well above ground; the heater must stay within the datasheet heater–cathode limit.', ['Topology', 'Tail or load resistors', 'Heater elevation']],
  [/^Input sensitivity/, 'Input voltage for full power through the preamp, driver, output stage and transformer, against your target.', ['Preamp gain', 'Driver gain', 'Output-stage maximum drive', 'Target sensitivity']],
  [/^Peak plate voltage against/, "The highest plate-to-cathode voltage the load line reaches at full drive, against the published peak maximum.", ["B+", "Plate load", "Maximum drive"]],
  [/^Cathode current against the DC/, "Average cathode current, plate plus screen: the larger of the idle value and the average at full drive.", ["Idle current I_q", "Plate load", "Maximum drive", "B+"]],
  [/^Peak cathode current against/, "The highest instantaneous cathode current, plate plus screen, at full drive.", ["Plate load", "Maximum drive", "B+", "Screen supply or tap"]],
  [/^Preamp (peak )?plate voltage against/, "Preamp plate-to-cathode voltage against the datasheet maximum, at idle or at the peak of the swing.", ["Preamp supply B+", "Plate load", "Cathode resistor"]],
  [/^Preamp (peak )?cathode current against/, "Preamp cathode current against the datasheet maximum, average or peak.", ["Preamp supply B+", "Plate load", "Cathode resistor"]],
  [/^Driver (peak )?plate voltage against/, "Driver plate-to-cathode voltage against the datasheet maximum, at idle or at the peak of the swing.", ["Driver B+", "Plate load", "Cathode or bias resistor"]],
  [/^Driver (peak )?cathode current against/, "Driver cathode current against the datasheet maximum, average or peak.", ["Driver B+", "Plate load", "Cathode or bias resistor"]],
  [/^Screen dissipation/, 'Average screen power at maximum drive; it climbs steeply when the plate swings into the knee.', ['Screen supply or tap', 'Maximum drive', 'Plate load', 'Idle current I_q']],
  [/^(Plate|Screen) voltage against the rating/, 'Idle electrode-to-cathode voltage against the datasheet maximum. Above it the tube can arc over or the screen fails.', ['B+', 'Screen supply or tap', 'Cathode bias V_k']],
  [/^(Usable flux above|AC flux limit above|Peak flux above the material)/, 'Flux limits are percentages of the material’s usable B_lim, which must sit below saturation J_s.', ['B_lim', 'B_ac %', 'Peak %', 'Material J_s']],
  [/^(Unusual plate load|Power or load)/, 'A plate load far outside 1–15 kΩ usually means a unit slip.', ['Plate load', 'Output power']],
  [/^f_L target/, 'The small-signal corner target sits above the full-power frequency.', ['f_L target', 'Full-power frequency']],
  [/^Single-ended DC with no gap/, 'All the DC flows one way, so an ungapped core saturates.', ['Gap mode']],
  [/^Very (few|many) primary turns/, 'Turns outside the practical range for this power and core.', ['Output power and plate load', 'Core size', 'B_ac %', 'Full-power frequency']],
  [/^(Stacking factor|Toroid ID|Bobbin wall|Negative insulation|Material curve|Frequency|Line voltage|Time at full overdrive|Leakage factor)/, 'An input that cannot be physical, or is outside its usual range.', ['The value shown']],
  [/^Calculation warning/, 'A warning raised by the calculation itself.', ['See the text']]
];
const diagHelp = d => { const h = DIAG_HELP.find(([re]) => re.test(d.name)); return h ? { how: h[1], par: h[2] } : null; };
const dgPop = document.createElement('div'); dgPop.className = 'dgpop'; dgPop.setAttribute('role', 'tooltip'); dgPop.hidden = true; document.body.appendChild(dgPop);
function dgShow(tr) {
  const d = lastDiag[+tr.dataset.di]; if (!d) return; const h = diagHelp(d);
  dgPop.innerHTML = `<b>${esc(d.name)}</b>${h ? `<p>${esc(h.how)}</p>` : ''}${d.fix ? `<p><b>To fix:</b> ${esc(d.fix)}</p>` : ''}${h ? `<p><b>Depends on:</b> ${esc((j => TR(j) !== j ? TR(j) : h.par.map(x => TR(x)).join(' · '))(h.par.join(' · ')))}</p>` : ''}${d.rule ? `<p class="note">${esc(d.rule)}</p>` : ''}`;
  dgPop.hidden = false; const b = tr.getBoundingClientRect(), w = Math.min(380, window.innerWidth - 20);
  dgPop.style.width = w + 'px'; const ph = dgPop.offsetHeight;
  dgPop.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, b.left + 40)) + 'px';
  dgPop.style.top = (b.bottom + ph + 8 < window.innerHeight ? b.bottom + 4 : Math.max(8, b.top - ph - 4)) + 'px';
}
document.addEventListener('mouseover', e => { const tr = e.target.closest && e.target.closest('tr[data-di]'); if (tr) dgShow(tr); else if (!dgPop.hidden && !e.target.closest('.dgpop')) dgPop.hidden = true; });
document.addEventListener('focusin', e => { const tr = e.target.closest && e.target.closest('tr[data-di]'); if (tr) dgShow(tr); else dgPop.hidden = true; });
window.addEventListener('scroll', () => { dgPop.hidden = true; }, { passive: true });

document.addEventListener('input', e => { const t = e.target; if (t && t.id) { const o = document.querySelector(`[data-pctof="${t.id}"]`); if (o) o.textContent = Math.round(100 * t.value) + ' %'; } });

// ---------- subscripts: X_Y shows as X with Y subscripted (Settings → Display; off shows the plain X_Y) ----------
const subOn = () => SET().subs !== false;
// a number coefficient glued to the symbol (2V_q) keeps the digits as text and still subscripts the symbol
const SUBRE = /(^|[^A-Za-z0-9]|(?<![A-Za-z0-9.])\d+(?:\.\d+)?)([A-Za-zΑ-Ωα-ωµ][′']?)_([A-Za-z0-9]+(?:,[A-Za-z0-9]+)*)/g;
const SUBSKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'SUB', 'SUP', 'CANVAS']);
// option text cannot hold markup: use Unicode subscripts where every character has one
const USUB = { a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ', '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', ',': ',' };
function subNode(root) {
  if (!root || !subOn() || (root.closest && root.closest('svg,textarea,code,pre,[contenteditable]'))) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => { if (n.nodeValue.indexOf('_') < 0) return NodeFilter.FILTER_REJECT; for (let p = n.parentNode; p && p !== root.parentNode; p = p.parentNode) { if (SUBSKIP.has(p.nodeName) || p.nodeName === 'svg' || p.isContentEditable) return NodeFilter.FILTER_REJECT; } return NodeFilter.FILTER_ACCEPT; } });
  const list = []; while (w.nextNode()) list.push(w.currentNode);
  list.forEach(n => {
    const t = n.nodeValue;
    if (n.parentNode.closest('option,select')) { const u = t.replace(SUBRE, (a, pre, x, y) => [...y].every(c => USUB[c]) ? pre + x + [...y].map(c => USUB[c]).join('') : a); if (u !== t) { if (!n.parentNode.dataset.raw) n.parentNode.dataset.raw = t; n.nodeValue = u; } return; } SUBRE.lastIndex = 0; if (!SUBRE.test(t)) return; SUBRE.lastIndex = 0;
    const f = document.createDocumentFragment(); let last = 0, m;
    while ((m = SUBRE.exec(t))) { const st = m.index + m[1].length; f.append(t.slice(last, st) + m[2]); const s = document.createElement('sub'); s.className = 'xs'; s.textContent = m[3]; f.append(s); last = st + m[2].length + 1 + m[3].length; }
    f.append(t.slice(last)); const sp = document.createElement('span'); sp.className = 'xsw'; sp.append(f); n.parentNode.replaceChild(sp, n);   // one inline box, so flex labels keep it on one line
  });
}
{ const pend = new Set(); let qd = false;
  new MutationObserver(recs => { if (!subOn()) return; recs.forEach(r => pend.add(r.type === 'characterData' ? r.target.parentNode : r.target)); if (qd) return; qd = true;
    requestAnimationFrame(() => { qd = false; const L = [...pend]; pend.clear(); L.forEach(n => { if (n && n.isConnected && !L.some(o => o && o !== n && o.contains && o.contains(n) && o.isConnected)) subNode(n); }); }); })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  requestAnimationFrame(() => subNode(document.body)); }
// canvas text: draw X_Y with a smaller, lowered Y
{
  const P = CanvasRenderingContext2D.prototype, ft = P.fillText, mt = P.measureText;
  const segs = t => { const out = []; let last = 0, m; SUBRE.lastIndex = 0; while ((m = SUBRE.exec(t))) { const st = m.index + m[1].length + m[2].length; out.push([t.slice(last, st), 0], [m[3], 1]); last = st + 1 + m[3].length; } out.push([t.slice(last), 0]); return out.filter(s => s[0]); };
  const subFont = f => f.replace(/(\d+(?:\.\d+)?)px/, (a, n) => (+n * 0.72).toFixed(1) + 'px');
  const size = f => { const m = /(\d+(?:\.\d+)?)px/.exec(f); return m ? +m[1] : 12; };
  const parts = (g, t) => { const f0 = g.font, fs = subFont(f0); return segs(t).map(([s, sub]) => { g.font = sub ? fs : f0; const w = mt.call(g, s).width; g.font = f0; return { s, sub, w }; }); };
  P.fillText = function (t, x, y, mw) {
    if (typeof t !== 'string' || t.indexOf('_') < 0 || !subOn()) return ft.call(this, t, x, y, mw);
    const ps = parts(this, t); if (!ps.some(p => p.sub)) return ft.call(this, t, x, y, mw);
    const W = ps.reduce((a, p) => a + p.w, 0), al = this.textAlign, f0 = this.font, fs = subFont(f0), dy = size(f0) * 0.3;
    let x0 = al === 'center' ? x - W / 2 : al === 'right' || al === 'end' ? x - W : x;
    this.save(); this.textAlign = 'left';
    ps.forEach(p => { this.font = p.sub ? fs : f0; ft.call(this, p.s, x0, p.sub ? y + dy : y); x0 += p.w; });
    this.restore();
  };
  P.measureText = function (t) {
    const m = mt.call(this, t); if (typeof t !== 'string' || t.indexOf('_') < 0 || !subOn()) return m;
    const ps = parts(this, t); if (!ps.some(p => p.sub)) return m;
    const W = ps.reduce((a, p) => a + p.w, 0); return { width: W, actualBoundingBoxAscent: m.actualBoundingBoxAscent, actualBoundingBoxDescent: m.actualBoundingBoxDescent + size(this.font) * 0.3, actualBoundingBoxLeft: 0, actualBoundingBoxRight: W, fontBoundingBoxAscent: m.fontBoundingBoxAscent, fontBoundingBoxDescent: m.fontBoundingBoxDescent };
  };
}

// ---------- highlight the inputs that drive a diagnostic, wherever they are ----------
const hP = (...ps) => ps.map(p => `[data-p="${p}"],[data-cp="${p}"]`), hT = (...ks) => ks.map(k => `[data-tk="${k}"]`);
const H_MAT = ['#matSel2', '#matSel'], H_GAP = ['[data-tog="gapMode"]', ...hP('gap.lg')], H_CORE = hP('ei.a', 'ei.S', 'tor.OD', 'tor.ID', 'tor.HT'), H_WIRE = ['[data-f="d"]', '[data-f="st"]', '[data-f="par"]'], H_INS = hP('ins.tb', 'ins.marg', 'ins.tl', 'ins.ts', 'ins.to', 'ins.pf');
const DIAG_SEL = [
  [/^Temperature rise/, [...hP('el.J', 'el.dTmax', 'el.BacPct', 'el.duty', 'el.od', 'mat.kh', 'mat.d'), ...H_CORE, ...H_MAT]],
  [/^Efficiency/, [...hP('el.J', 'el.BacPct', 'el.od', 'mat.kh', 'mat.d'), ...H_CORE, ...H_MAT]],
  [/^Insertion loss/, [...hP('el.J', 'el.f', 'el.BacPct'), ...H_CORE, ...H_WIRE]],
  [/^Copper \/ core loss/, [...hP('el.J', 'el.BacPct'), ...H_CORE, ...H_MAT]],
  [/^Highest current density/, [...hP('el.J', 'el.wireAuto'), ...H_WIRE]],
  [/^(Window fill|Hole used)/, [...hP('el.J', 'el.f', 'el.BacPct', 'el.fill', 'ei.w', 'ei.h'), ...H_INS, ...H_CORE, ...H_WIRE, '#buildOrder']],
  [/^Layer-to-layer stress/, [...hP('ins.tl', 'el.P', 'el.Raa'), ...hT('Raa'), '#buildOrder']],
  [/^Primary to secondary/, [...hP('ins.ts'), ...hT('Vb')]],
  [/^Peak flux at the lowest/, [...hP('el.f', 'el.BacPct', 'el.BpkPct', 'mat.Blim', 'el.nMode', 'el.Idc', 'el.imb', 'el.od'), ...H_CORE, ...H_GAP]],
  [/^DC flux/, [...hP('el.Idc', 'el.imb'), ...hT('Iq'), ...H_GAP]],
  [/^Gap fringing/, [...H_GAP, ...hP('ei.a', 'ei.S')]],
  [/^Magnetizing ÷ load/, [...hP('el.nMode', 'el.fLt', 'el.f', 'el.Raa'), ...hT('Raa'), ...H_CORE, ...H_GAP, ...H_MAT]],
  [/^No-load current/, [...hP('el.BacPct', 'el.f'), ...H_CORE, ...H_MAT]],
  [/^Peak flux at \+10 % line/, hP('el.BacPct', 'el.nMode', 'el.Np', 'mat.Blim')],
  [/^Worst regulation/, [...hP('el.J', 'el.Rline'), ...H_CORE, '#buildOrder']],
  [/^Low −3 dB/, [...hP('el.nMode', 'el.fLt', 'el.Np', 'el.Rsrc', 'el.Raa'), ...hT('x', 'c'), ...H_GAP, ...H_MAT]],
  [/^High −3 dB/, [...hP('ins.ts', 'ins.tl', 'el.Rsrc', 'el.f', 'el.BacPct'), ...hT('x', 'c'), '#buildOrder']],
  [/^HF resonance peak/, [...hP('el.Rsrc', 'ins.er', 'ins.ts', 'ins.tl', 'Csh'), ...hT('x', 'c'), '#buildOrder']],
  [/^R_ac \/ R_dc/, [...H_WIRE, ...hP('el.J'), '#buildOrder']],
  [/^Plate dissipation/, hT('Vb', 'Iq', 'Raa', 'Vpmax', 'vmax', 'x', 'c')],
  [/^Maximum drive past/, [...hT('vmax', 'Iq', 'Vb', 'c'), '#tSnap']],
  [/^(R_k|Zener) dissipation/, ['#sBias', '[data-sb="Rk"]', '[data-sb="Vz"]', '[data-sb="Prate"]', '#sKsh', ...hT('Iq', 'vmax')]],
  [/^Bias shift at maximum drive/, ['[data-sb="Rk"]', ...hT('Iq', 'Raa', 'vmax')]],
  [/^Grid leak against/, ['[data-sb="Rg"]', '[data-sb="RgMax"]', '#sBias']],
  [/^Input capacitance unknown/, ['[data-sb="Cin"]', '[data-sb="Cga"]']],
  [/^Tube stage (high|low) −3 dB/, ['[data-sb="Rd"]', '[data-sb="Rgs"]', '[data-sb="Cin"]', '[data-sb="Cga"]', '[data-sb="Cc"]', '[data-sb="Rg"]', '[data-sb="Ck"]', '[data-sb="Cz"]']],
  [/^Combined (high|low) −3 dB/, ['[data-sb="Rgs"]', '[data-sb="Cc"]', '[data-sb="Ck"]', ...hP('el.Rsrc', 'ins.ts'), '#buildOrder']],
  [/^Preamp headroom/, ['[data-pv="Vb"]', '[data-pv="Ra"]', '[data-pv="Rk"]', '#pTube']],
  [/^Preamp plate dissipation/, ['[data-pv="Vb"]', '[data-pv="Ra"]', '[data-pv="Rk"]']],
  [/^Preamp distortion/, ['[data-pv="Vb"]', '[data-pv="Rk"]', '[data-pv="Ck"]', '#pTube']],
  [/^Preamp heater–cathode/, ['[data-pv="Vhk"]', '[data-pv="Rk"]']],
  [/^Driver headroom/, ['#dTopo', '[data-dv="Vb"]', '[data-dv="Ra"]', '[data-dv="Ra2"]', '[data-dv="Rk"]', '[data-dv="Rl"]', '[data-dv="Rt"]', '[data-sb="Rg"]', ...hT('vmax')]],
  [/^Driver plate dissipation/, ['[data-dv="Vb"]', '[data-dv="Ra"]', '[data-dv="Rk"]', '[data-dv="Rl"]', '[data-dv="Rb"]']],
  [/^Driver distortion/, ['[data-dv="Vb"]', '[data-dv="Ck"]', '#dTube']],
  [/^Driver balance/, ['[data-dv="Ra"]', '[data-dv="Ra2"]', '[data-dv="Rt"]', '[data-dv="Rl"]']],
  [/^Driver heater–cathode/, ['#dTopo', '[data-dv="Vhk"]', '[data-dv="Rt"]', '[data-dv="Rl"]']],
  [/^Input sensitivity/, ['[data-dv="sens"]', '#pOn', '#pTube', '[data-pv="Rk"]', '[data-pv="Ck"]', '#dTube', '#dTopo']],
  [/^Peak plate voltage against/, [...hT('Vb', 'Raa', 'vmax'), '[data-tm="Vap"]']],
  [/^(Peak )?[Cc]athode current against/, [...hT('Iq', 'Raa', 'Vb', 'vmax'), '[data-tm="Ik"]', '[data-tm="Ikp"]']],
  [/^Preamp (peak )?(plate voltage|cathode current) against/, ['[data-pv="Vb"]', '[data-pv="Ra"]', '[data-pv="Rk"]', '#pTube']],
  [/^Driver (peak )?(plate voltage|cathode current) against/, ['[data-dv="Vb"]', '[data-dv="Ra"]', '[data-dv="Rk"]', '[data-dv="Rl"]', '#dTube']],
  [/^Screen dissipation/, [...hT('Vs', 'x', 'vmax', 'Raa', 'Iq'), '#sG2']],
  [/^(Plate|Screen) voltage against the rating/, [...hT('Vb', 'Vs'), '#sG2', '#sBias']],
  [/^(Usable flux above|AC flux limit above|Peak flux above the material)/, hP('mat.Blim', 'mat.Js', 'el.BacPct', 'el.BpkPct')],
  [/^(Unusual plate load|Power or load)/, [...hP('el.Raa', 'el.P'), ...hT('Raa')]],
  [/^f_L target/, hP('el.fLt', 'el.f')],
  [/^Single-ended DC with no gap/, H_GAP],
  [/^Very (few|many) primary turns/, [...hP('el.P', 'el.Raa', 'el.BacPct', 'el.f'), ...H_CORE]],
  [/^Stacking factor/, hP('ei.kst', 'tor.kst')], [/^Toroid ID/, hP('tor.ID', 'tor.OD')], [/^Bobbin wall/, [...hP('ins.tb'), ...H_CORE]], [/^Negative insulation/, H_INS],
  [/^Material curve/, hP('mat.Js', 'mat.mui', 'mat.mum')], [/^Frequency/, hP('el.f')], [/^Line voltage/, hP('el.Vline')], [/^Time at full overdrive/, hP('el.duty')], [/^Leakage factor/, hP('el.leakK', 'el.leakCorr')]
];
const diagHL = new Set();
function hlApply() {
  document.querySelectorAll('.hlp').forEach(n => n.classList.remove('hlp')); document.querySelectorAll('.hlhost').forEach(n => n.classList.remove('hlhost'));
  const sels = new Set(); diagHL.forEach(nm => { const e = DIAG_SEL.find(([re]) => re.test(nm)); if (e) e[1].forEach(x => sels.add(x)); });
  const cnt = document.querySelector('#hlCount'); if (!sels.size) { if (cnt) cnt.textContent = ''; return; }
  let n = 0;
  document.querySelectorAll([...sels].join(',')).forEach(el => {
    if (el.closest('table.diag')) return;
    const h = el.closest('.sl, td, label, .seg, .blk') || el; if (!h.classList.contains('hlp')) { h.classList.add('hlp'); n++; }
    for (let p = h.parentElement; p; p = p.parentElement) {
      if (p.tagName === 'DETAILS') { const s = p.querySelector(':scope>summary'); if (s) s.classList.add('hlhost'); }
      if (p.dataset && p.dataset.cid) { const b = p.querySelector('.ctog'); if (b) b.classList.add('hlhost'); }
    }
  });
  if (cnt) cnt.textContent = `${n} input${n === 1 ? '' : 's'} highlighted (marked ● where a section, card or box holds one).`;
}
document.addEventListener('change', e => { const t = e.target; if (!t.dataset || t.dataset.dhl == null) return; if (t.checked) diagHL.add(t.dataset.dhl); else diagHL.delete(t.dataset.dhl); hlApply(); });
document.addEventListener('click', e => { if (e.target.id === 'hlClear') { diagHL.clear(); document.querySelectorAll('[data-dhl]').forEach(c => c.checked = false); hlApply(); } });
{ let qd = false; new MutationObserver(() => { if (!diagHL.size || qd) return; qd = true; requestAnimationFrame(() => { qd = false; hlApply(); }); }).observe(document.body, { childList: true, subtree: true }); }
