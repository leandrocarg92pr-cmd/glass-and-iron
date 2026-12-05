const fs=require('fs'); const TUBE=new Function(fs.readFileSync(require('path').join(__dirname,'../../tube.js'),'utf8')+';return TUBE;')();
const P=TUBE.DRV_PRESETS;
const cases=[['cc 12AX7',{topo:'cc',model:P['12AX7'],Vb:300,Ra:100e3,Rk:1500,Ck:22e-6,Rgn:220e3},20.5],
 ['cc 12AX7 unbyp',{topo:'cc',model:P['12AX7'],Vb:300,Ra:100e3,Rk:1500,Ck:0,Rgn:220e3},20.5],
 ['ltp 12AT7',{topo:'ltp',model:P['12AT7'],Vb:400,Ra:82e3,Ra2:100e3,Rk:1000,Rt:10e3,Rgn:220e3},44],
 ['cath 12AU7',{topo:'cath',model:P['12AU7'],Vb:350,Rl:47e3,Rb:1500,Rgn:220e3},44]];
for (const [n,D,need] of cases){const t0=Date.now();const r=TUBE.driver(D,need);console.log(n,Date.now()-t0+'ms','I mA',r.Q.I.map(x=>(x*1e3).toFixed(2)).join('/'),'Vk',r.Q.Vk.toFixed(1),'Vp',r.Q.Vp.map(x=>x.toFixed(0)).join('/'),'gain',r.gains.map(x=>x.toFixed(2)).join('/'),'Zout',r.ss.Zout.map(x=>(x/1e3).toFixed(1)+'k').join('/'),'outMax',r.outMax.toFixed(1),'vinNeed',r.vinNeed.toFixed(3),'THD',r.thd.map(x=>x.toFixed(2)).join('/'),'bal',r.balance.toFixed(3),'mu',r.ss.s[0].mu.toFixed(1),'rp',(r.ss.s[0].rp/1e3).toFixed(1));}
