// re-read every library tube's ratings from tube.js (run after data/make_ratings.py)
const fs = require('fs'), path = require('path'), T = require('../tube.js');
const p = path.join(__dirname, '..', 'out', 'spice-tube-library.json'), raw = fs.readFileSync(p, 'utf8'), L = JSON.parse(raw);
let changed = 0;
for (const t of L.tubes) {
  const r = T.ratingsFor(t.name), M = t.model, before = JSON.stringify(M);
  const old = M.ratingsFrom;
  delete M.Pg2; Object.assign(M, r);
  t.notes = (t.notes || '').replace('ratings: ' + old, () => 'ratings: ' + r.ratingsFrom);
  if (JSON.stringify(M) !== before) changed++;
}
let out = JSON.stringify(L, null, /^\{\n/.test(raw) ? 1 : 0); if (raw.endsWith('\n')) out += '\n';
fs.writeFileSync(p, out);
console.log(changed, 'changed;', L.tubes.filter(t => /placeholder 10 W/.test(t.model.ratingsFrom)).length, 'still placeholder power of', L.tubes.length);
