#!/usr/bin/env python3
# Task 004 reference: ngspice transient of the single-ended cathode drive (netlist of TUBE.kdrvNetlist), 1 kHz.
# Run from the repo root: python3 tasks/004-ref.py
import json, math, os, re, subprocess, sys, tempfile
sys.path.insert(0, os.getcwd())
from txpaths import NGSPICE
JS = r'''
const fs=require('fs');const TUBE=new Function(fs.readFileSync('tube.js','utf8')+';return TUBE;')();
const lib=JSON.parse(fs.readFileSync('out/spice-tube-library.json','utf8'));
const l=Array.isArray(lib)?lib:(lib.tubes||lib.items);
const ay=l.find(t=>t.name==='300B (Ayumi)').model;
const out={};
for(const [tag,m] of [['koren',TUBE.PRESETS['300B']],['ayumi',ay]]) for(const mode of ['cc','cf']){
  const D={mode,model:TUBE.DRV_PRESETS.ECC99,Vb:250,Iq:0.010,ni:2,Rip:400,Ris:50,kfb:0,out:{model:m,Vb:400,Iq:0.06,RL:3500}};
  const R=TUBE.kdrvQ(D);out[tag+'_'+mode]={net:TUBE.kdrvNetlist(D,R),VG:R.o.VG,Vko:R.o.Vk,A:R.ss.A,dVk:R.d.Vk,VGd:R.d.VG};}
// class A2 case: Ayumi 300B (its own grid-current term), cathode follower, n_i 4
{const D={mode:'cf',model:TUBE.DRV_PRESETS.ECC99,Vb:300,Iq:0.012,ni:4,Rip:400,Ris:50,kfb:0,out:{model:ay,Vb:300,Iq:0.07,RL:7000}};
const R=TUBE.kdrvQ(D);out.a2_cf={net:TUBE.kdrvNetlist(D,R),VG:R.o.VG,Vko:R.o.Vk,A:R.ss.A,dVk:R.d.Vk,VGd:R.d.VG,RL:7000};}
// power-tube drivers (triode-connected, Ayumi), common cathode, n_i 2: I_dq = I_ok / n_i cancels the interstage DC when s = -1
for(const [tag,name] of [['el34','EL34T (Ayumi)'],['6l6','6L6T (Ayumi)']]){
const D={mode:'cc',model:l.find(t=>t.name===name).model,Vb:300,Iq:0.030,ni:2,Rip:150,Ris:40,kfb:0,out:{model:ay,Vb:400,Iq:0.06,RL:3500}};
const R=TUBE.kdrvQ(D);out['pwr_'+tag]={net:TUBE.kdrvNetlist(D,R),VG:R.o.VG,Vko:R.o.Vk,A:R.ss.A,dVk:R.d.Vk,VGd:R.d.VG,Zo:R.ss.Zo};}
// proposed default of task 004: EL34 triode-connected driver, n_i 1.5, 40 mA (n_i I_dq = I_ok), at R'_L 3.5 k and 5 k
for(const RL of [3500,5000]){const D={mode:'cc',model:l.find(t=>t.name==='EL34T (Ayumi)').model,Vb:350,Iq:0.040,ni:1.5,Rip:150,Ris:40,kfb:0,out:{model:ay,Vb:400,Iq:0.06,RL}};
const R=TUBE.kdrvQ(D);out['def_'+RL]={net:TUBE.kdrvNetlist(D,R),VG:R.o.VG,Vko:R.o.Vk,A:R.ss.A,dVk:R.d.Vk,VGd:R.d.VG,Zo:R.ss.Zo,RL};}
console.log(JSON.stringify(out));
'''
cases = json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True).stdout)
def netlist(c, vp, pol):
    t = c['net'].split('X1 in1 pa1 KD_STAGE')[0]
    t = re.sub(r'^(LP .* )10000(\.0*)?$', r'\g<1>100', t, flags=re.M)
    t = re.sub(r'^(LO .* )10000(\.0*)?$', r'\g<1>100', t, flags=re.M)
    ls = float(re.search(r'^LS kk is1 (\S+)', t, re.M).group(1)) / 100  # keeps L_p / n_i^2
    t = re.sub(r'^LS kk is1 .*$', ('LS kk is1' if pol > 0 else 'LS is1 kk') + f' {ls:.9g}', t, flags=re.M)
    t = re.sub(r'^(CK .* )10$', r'\g<1>100u', t, flags=re.M)
    t = re.sub(r'^(CO .* )10$', r'\g<1>100u', t, flags=re.M)
    assert re.search(r'^LP .* 100$', t, re.M) and re.search(r'^LO .* 100$', t, re.M)
    return t + '\n'.join(['X1 in1 pa1 KD_STAGE', f"RL1 pa1 0 {c.get('RL', 3500)}", f'VS1 in1 0 SIN(0 {vp} 1000)',
        '.options reltol=1e-5', '.control', 'set numdgt=8', 'set nfreqs=8', 'tran 2u 700m 690m 2u',
        'let vgk=v(x1.og)-v(x1.kk)', 'let id=i(v.x1.vpd)', 'let io=i(v.x1.vpo)-v(pa1)/'+str(c.get('RL',3500)), 'let pl=v(pa1)*v(pa1)/'+str(c.get('RL',3500)),
        'meas tran po AVG pl', 'meas tran vgkmax MAX vgk', 'let vpo=v(x1.op)-v(x1.kk)', 'meas tran vpmin MIN vpo', 'meas tran iomax MAX io', 'meas tran idmin MIN id', 'meas tran idavg AVG id',
        'meas tran ioavg AVG io', 'meas tran iomin MIN io', 'fourier 1000 v(pa1)', '.endc', '.end', ''])
def run(c, vp, pol):
    f = os.path.join(tempfile.mkdtemp(), 'a.cir'); open(f, 'w').write(netlist(c, vp, pol))
    s = subprocess.run([NGSPICE, '-b', f], capture_output=True, text=True, timeout=500).stdout
    g = lambda n: float(re.search(r'^' + n + r'\s*=\s*(\S+)', s, re.M).group(1))
    r = {n: g(n) for n in ('po', 'vgkmax', 'idmin', 'idavg', 'ioavg', 'iomin', 'iomax', 'vpmin')}
    r['thd'] = float(re.search(r'THD:\s*(\S+)\s*%', s).group(1))
    h = re.findall(r'^\s*([123])\s+\d+\s+(\S+)', s, re.M); r.update({'h' + k: float(v) for k, v in h})
    return r
if __name__ == '__main__':
    from concurrent.futures import ThreadPoolExecutor
    jobs = [(k, vp, pol) for k in cases if k.startswith(tuple(sys.argv[1:]) or '') for pol in ((1,) if k == 'a2_cf' else (1, -1)) for vp in ((0.1, 18, 25.1) if k.startswith('def') else (0.1, round(0.7 * cases[k]['dVk'], 1), round(0.97 * cases[k]['dVk'], 1)) if k.startswith('pwr') else (260, 290) if k == 'a2_cf' else (0.1, 2, 4, 6) if k.endswith('cc') else (1, 20, 40, 60))]
    with ThreadPoolExecutor(8) as ex: res = list(ex.map(lambda j: run(cases[j[0]], j[1], j[2]), jobs))
    for k, c in cases.items(): print(k, 'A', round(c['A'], 3), 'V_G,o', round(c['VG'], 2), 'V_k,o', round(c['Vko'], 2), 'driver V_k', round(c['dVk'], 2), 'V_G', round(c['VGd'], 2))
    print('case pol v_i | P_o W | fund V | THD % | vgk_max V | i_d min/avg mA | i_p min/avg/max mA | v_pk,o min V')
    for (k, vp, pol), r in zip(jobs, res):
        print(f"{k:9s} {pol:+d} {vp:5g} | {r['po']:.3f} | {r['h1']:.2f} | {r['thd']:.2f} | {r['vgkmax']:.1f} | {1e3*r['idmin']:.2f}/{1e3*r['idavg']:.2f} | {1e3*r['iomin']:.1f}/{1e3*r['ioavg']:.1f}/{1e3*r['iomax']:.1f} | {r['vpmin']:.0f}")
