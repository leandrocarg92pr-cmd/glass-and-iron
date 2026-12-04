// preamp + long-tailed pair: the app's numbers, and an ngspice netlist of the same circuit with the same tube law
const fs = require('fs'), path = require('path');
const TUBE = new Function(fs.readFileSync(path.join(__dirname, '../../tube.js'), 'utf8') + ';return TUBE;')();
const M = TUBE.DRV_PRESETS['12AT7'];
const drv = { topo: 'ltp', model: M, Vb: 320, Ra: 82e3, Ra2: 105e3, Rk: 1000, Rt: 10e3, Rgn: 82e3, Rs: 0, inMode: 'se' };
const dB = TUBE.driverBase(drv), need = 17.67, d = { ...dB, ...TUBE.driverAt(drv, dB, need) };
const pre = { topo: 'cc', model: M, Vb: 300, Ra: 47e3, Rk: 1500, Ck: 0, Cc: 0.01e-6, Rg: 1e6, Rs: 10e3 };
pre.Rgn = TUBE.drvInputR(drv, dB.Q, pre.Rg);
const pB = TUBE.driverBase(pre), p = { ...pB, ...TUBE.driverAt(pre, pB, d.vinNeed) };
const sub = TUBE.spiceSubckt(M, 'T1');
const net = `preamp into long-tailed pair
${Array.isArray(sub) ? sub.join('\n') : sub}
V1 in 0 DC 0 AC 1 SIN(0 ${p.vinNeed} 1000)
RS in g1 10k
VB1 b1 0 300
RA b1 p1 47k
RK k1 0 1500
X1 p1 g1 k1 T1
CC p1 c1 0.01u
VI c1 g2 0
RG2 g2 tap 1meg
VB2 b2 0 320
RA1 b2 a1 82k
RA2 b2 a2 105k
X2 a1 g2 kk T1
X3 a2 g3 kk T1
RKK kk tap 1000
RT tap 0 10k
RG3 g3 tap 1meg
C3 g3 0 100u
CO1 a1 o1 1u
RO1 o1 0 82k
CO2 a2 o2 1u
RO2 o2 0 82k
.control
set units=degrees
op
print v(p1) v(k1) v(a1) v(a2) v(kk)
ac dec 200 0.1 10k
let g = mag(v(g2))
meas ac gpre find g at=1000
meas ac fl when g=${(p.gains[0] * 0.70795).toFixed(6)} rise=1
let rin = mag(v(g2))/mag(i(vi))
meas ac rin1 find rin at=1000
let gd = mag(v(o1))/g
meas ac gdrv find gd at=1000
tran 2u 60m 0 2u
fourier 1000 v(g2)
.endc
.end
`;
fs.writeFileSync(process.argv[2], net);
// the preamp alone into a resistor equal to the driver's input resistance, for its distortion (in the full circuit the second
// harmonic at the pair's tail point reaches the preamp's plate through the grid leak and partly cancels it)
fs.writeFileSync(process.argv[3], net.slice(0, net.indexOf('CC p1 c1')) + `CC p1 g2 0.01u
RG2 g2 0 ${pre.Rgn}
.options reltol=1e-6 abstol=1e-13 vntol=1e-9
.control
tran 1u 200m 0 1u
fourier 1000 v(g2)
.endc
.end
`);
console.log(JSON.stringify({ Vp: p.Q.Vp[0], Vk: p.Q.Vk, gain: p.gains[0], drvGain: d.gains[0], Rin: pre.Rgn, fl: 1 / (2 * Math.PI * pre.Cc * (p.ss.Zout[0] + pre.Rgn)), thd: p.thd[0], out: d.vinNeed }));
