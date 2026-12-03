const TX=require('./engine.js'); const {template,MATERIALS}=require('./templates.js');
for (const [app,topo] of [['OPT','SE'],['OPT','PP'],['PT','SE']]) for (const core of ['EI','TOR']) {
  const s=template(app,topo,core); const t0=Date.now(); const r=TX.design(s); const dt=Date.now()-t0;
  console.log('\n==',app,topo,core,dt+'ms', r.fatal||'');
  if(r.fatal) continue;
  console.log('Np',r.Np,'Vp',r.Vp.toFixed(1),'Bac',r.Bac.toFixed(3),'Bdc',r.Bdc.toFixed(3),'lg mm',(r.lg*1e3).toFixed(3),'Ff',r.Ff.toFixed(2),'mud',r.mud.toFixed(0),'Lm H',r.Lm.toFixed(2));
  console.log('build mm',(r.b.build*1e3).toFixed(2),'Ll mH',(r.Ll*1e3).toFixed(3),'Csh pF',(r.Csh*1e12).toFixed(0),'Pcore',r.Pcore.toFixed(2),'Pcu',r.Pcu.toFixed(2),'dT',r.dT.toFixed(1),'FeKg',r.massFe.toFixed(2),'CuKg',r.massCu.toFixed(3));
  console.log('split',JSON.stringify(Object.fromEntries(Object.entries(r.split).map(([k,v])=>[k,+v.toPrecision(4)]))));
  console.log('im rms mA',(r.wave.rms*1e3).toFixed(2),'harm',r.wave.harm.slice(0,5).map(v=>(v*1e3).toFixed(3)).join(' '));
  r.rows.forEach(x=>console.log(' ',x.id,'N',x.N,'V',x.V.toFixed(1),'Iac',x.Iac.toFixed(3),'Idc',x.Idc.toFixed(3),'sec',x.sections,'lay',x.layers,'Rdc',x.Rdc.toFixed(3),'Rac/Rdc',(x.Rac/x.Rdc).toFixed(3),'J',x.J.toFixed(2),'P',x.P.toFixed(3)));
  if(r.resp){const q=r.resp; console.log('fL',q.fL&&q.fL.toFixed(2),'fH',q.fH&&q.fH.toFixed(0),'peak',q.peak.toFixed(2),'Zout',q.Zout.toFixed(2),'DF',q.DF.toFixed(1),'ins dB',q.ins.toFixed(2),'thdOp%',q.thdOp.toFixed(3),'mur',q.mur.toFixed(0));}
  if(r.reg) r.reg.forEach(g=>g&&console.log('  reg',g.id,'V0',g.V0.toFixed(2),'V',g.V.toFixed(2),'reg%',g.reg.toFixed(2)));
  if(r.reg) console.log('eff',r.eff.toFixed(1),'VA',r.VA.toFixed(1));
  console.log('warn',r.warn);
  console.log('halfL',r.LlHalf.map(h=>h.id+':'+(h.L*1e3).toFixed(2)+'mH').join(' '), 'Lmat',r.Lmat.map(row=>row.map(v=>v.toExponential(2)).join(',')).join(' | '));
}
// material check
const m=MATERIALS['GO-T']; for(const H of [1,10,30,100,800,1e4]) console.log('GO H',H,'B',TX.BofH(H,m).toFixed(3));
const n=MATERIALS['NO35']; for(const H of [10,90,200,800,2300]) console.log('NO H',H,'B',TX.BofH(H,n).toFixed(3));
