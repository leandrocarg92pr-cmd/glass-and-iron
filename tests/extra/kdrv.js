// single-ended cathode drive (task 003): the acceptance table from kdrvSmall, and the default 300B / ECC99 case for both
// drivers with ngspice netlists of the same circuit (written to the paths given on the command line: cc, cf)
const fs = require('fs'), path = require('path');
const TUBE = new Function(fs.readFileSync(path.join(__dirname, '../../tube.js'), 'utf8') + ';return TUBE;')();
const table = [];
for (const cu of [[0, 0], [400, 100]]) for (const mode of ['cc', 'cf']) for (const kfb of [0, 0.1])
  table.push({ mode, Rip: cu[0], Ris: cu[1], kfb, ...TUBE.kdrvSmall({ mode, muo: 4, rpo: 1000, RL: 2000, mud: 20, rpd: 7000, ni: 2, Rip: cu[0], Ris: cu[1], kfb }) });
// default case: the app's defaults for the cathode-drive driver and a 300B single-ended stage
const out = { model: TUBE.PRESETS['300B'], Vb: 400, Iq: 0.06, RL: 3500 };
const cases = {};
const files = { cc: process.argv[2], cf: process.argv[3] };
for (const mode of ['cc', 'cf']) {
  for (const kfb of [0, 0.1]) {
    const D = { mode, model: TUBE.DRV_PRESETS.ECC99, Vb: 250, Iq: 0.010, ni: 2, Rip: 400, Ris: 50, kfb, out };
    const R = TUBE.kdrvQ(D), k = mode + (kfb ? '_fb' : '');
    cases[k] = { ok: R.ok, d: R.d, o: R.o, A: R.ss.A, Zo: R.ss.Zo, Zk: R.ss.Zk, Ld: R.ss.Ld, mud: R.sd.mu, rpd: R.sd.rp, muo: R.so.mu, rpo: R.so.rp, Pd: R.Pd, Po: R.Po };
    if (files[mode]) fs.writeFileSync(files[mode].replace(/\.cir$/, (kfb ? '_fb' : '') + '.cir'), TUBE.kdrvNetlist(D, R));
  }
}
console.log(JSON.stringify({ table, cases }));
