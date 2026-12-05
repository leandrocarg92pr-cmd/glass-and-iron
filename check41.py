# check41 (was check40 on fix-pp-dc).
# Push-pull DC imbalance with typed winding currents, equal primary halves, joint gap with "No gap".
# Fixture: the two sessions reported as bugs (core, windings and electrical data only).
import json, subprocess, shutil, sys
from txpaths import repo, tmp
js = r"""
const fs = require('fs');
const TX = new Function(fs.readFileSync(process.argv[2], 'utf8') + ';return TX;')();
const cases = JSON.parse(fs.readFileSync(process.argv[3]));
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const [name, s0] of Object.entries(cases)) {
  const run = mod => { const s = JSON.parse(JSON.stringify(s0)); mod(s); return TX.design(s); };
  const ideal = s => { s.gap.resid = 0; };
  const r = run(ideal), P = r.W.filter(w => w.role === 'pri');
  ok(r.Np % 2 === 0 && P[0].N === P[1].N, `${name}: equal halves ${P[0].N} / ${P[1].N}`);
  const F = P[0].N * Math.abs(s0.W[0].Idc) * s0.el.imb / 100;
  ok(Math.abs(r.Fdc - F) < 1e-9, `${name}: typed currents carry the imbalance, F_dc ${r.Fdc.toFixed(4)} At`);
  ok(r.Bpk > 1.9 && r.warn.length > 0, `${name}: ideal core saturates, B_pk ${r.Bpk.toFixed(3)} T`);
  const b = run(s => { ideal(s); s.el.imb = 0; });
  ok(Math.abs(b.Fdc) < 1e-12 && b.Lm > 3000, `${name}: balanced ideal core, L_p ${b.Lm.toFixed(0)} H`);
  const g = run(() => {});
  ok(Math.abs(g.lg - 2e-5) < 1e-12 && g.Lm < 400 && g.Bdc < 0.2, `${name}: No gap keeps the 0.02 mm joints, L_p ${g.Lm.toFixed(0)} H, B_pk ${g.Bpk.toFixed(3)} T`);
  const u = run(s => { s.el.nMode = 'manual'; s.el.Np = 2859; s.W = [s.W[0], { ...s.W[0], id: 'Sa', share: 0.43 }, { ...s.W[1], id: 'Sb', share: 0.43 }, s.W[1], s.W[2]]; s.W[0] = { ...s.W[0], share: 0.57 }; s.W[3] = { ...s.W[3], share: 0.57 }; s.build = 'Pa, Sa, S, Sb, Pb'; });
  const N = u.W.filter(w => w.role === 'pri').map(w => w.N);
  ok(u.Np === 2860 && N[0] === N[3] && N[1] === N[2], `${name}: tapped halves mirror ${N.join(' ')}`);
}
process.exit(bad ? 1 : 0);
"""
open(tmp('check41.js'), 'w', encoding='utf-8').write(js)
sys.exit(subprocess.run([shutil.which('node') or 'node', tmp('check41.js'), repo('engine.js'), repo('tests/fixtures/pp-imbalance.json')]).returncode)
