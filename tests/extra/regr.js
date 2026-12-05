const fs=require('fs');
const load=f=>{const src=fs.readFileSync(f,'utf8');return new Function(src+';return TUBE;')();};
const A=load(require('path').join(process.env.TX_TMP||require('os').tmpdir(),'fr','tube.bak.js')), B=load(require('path').join(__dirname,'../../tube.js'));
let worst=0, n=0;
for (const key of Object.keys(A.PRESETS)) for (const topo of ['SE','PP']) for (const [x,c,scr] of [[0,0,false],[0.43,0,true],[0,0.1,false],[1,0,true]]) {
  const M=A.PRESETS[key]; if (A.isTri(M) && (x>0)) continue;
  const T={model:M,topo,Vb:topo==='PP'?420:320,Vs:300,Iq:topo==='PP'?0.04:0.06,Raa:topo==='PP'?6000:3000,x,c,drive:1,vpk:null,vfull:null,scrCu:scr};
  const a=A.run(T), b=B.run(T);
  for (const k of ['bias','Vmax','P1','P1max','thd','thdF','Pin','eff']) { const d=Math.abs(a[k]-b[k])/Math.max(1e-9,Math.abs(a[k])); worst=Math.max(worst,d); n++; if (d>1e-9) console.log(key,topo,x,c,k,a[k],b[k]); }
  for (const k of ['Rsrc','gain','gm','rp','mu','phi']) { const d=Math.abs(a.ss[k]-b.ss[k])/Math.max(1e-9,Math.abs(a.ss[k])); worst=Math.max(worst,d); n++; if (d>1e-9) console.log(key,topo,x,c,'ss.'+k,a.ss[k],b.ss[k]); }
  const la=A.extractLin(T), lb=B.extractLin(T); for (const k of ['gm','rp','Vco']) { const d=Math.abs(la[k]-lb[k])/Math.max(1e-9,Math.abs(la[k])); worst=Math.max(worst,d); n++; }
}
console.log('compared',n,'values; worst relative difference',worst);
