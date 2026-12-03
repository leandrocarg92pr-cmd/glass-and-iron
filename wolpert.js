const TX=require('./engine.js'),{MATERIALS}=require('./templates.js');
const inch=25.4, awg=g=>0.127*Math.pow(92,(36-g)/39);
const ins=(o)=>({tb:1.0,marg:2,tl:0.05,ts:0.127,to:0.2,er:3.0,grade:2,pf:1.05,T:20,...o});
const base=(o)=>({app:'OPT',topo:'SE',core:'EI',dc:false,gapMode:'none',gap:{lg:0,resid:0},Csh:'',tube:null,mat:{...MATERIALS['GO-EI']},matKey:'GO-EI',...o});
const f2=v=>+v.toPrecision(4);
function run(name,s,extra){const r=TX.design(s); if(r.fatal){console.log(name,'FATAL',r.fatal);return;} extra(r);}

// ---- Example 2: 100 W UL push-pull, 1250 ohm p-p, EI-1 3/4 square stack, 29M6 ----
{ const a=1.75*inch;
  const s=base({topo:'PP', ei:{a,S:a,kst:0.92,custom:true,w:a/2,h:1.5*a,ratio:1},
   ins:ins({marg:(1.5*a-2.3125*inch)/2, pf:1.108}),
   el:{P:100,Raa:1250,Rsrc:1250,f:20,Bac:1.7,Bmax:1.8,Idc:0,imb:0,ppClass:'A',Presp:1,nMode:'manual',Np:1300,wireAuto:false,J:2.5,fill:90,dTmax:60},
   W:[{id:'Pa',role:'pri',spec:'share',share:1,d:awg(27),st:1,par:false,pol:1,I:'',Idc:''},{id:'Pb',role:'pri',spec:'share',share:1,d:awg(27),st:1,par:false,pol:1,I:'',Idc:''},
      {id:'S',role:'out',spec:'N',val:157,d:awg(21),st:1,par:true,pol:-1,I:2.5,Idc:''}],
   build:'S, Pa, S, Pb, S, Pa, S, Pb, S'});
  s.el.Raa=1250; // reflected 16 ohm on 157 T: (1300/157)^2*16 = 1097 ohm; spec uses 1250 nominal
  run('Ex2',s,r=>{ const q=r.resp, Rp=r.rows.filter(x=>x.role==='pri').reduce((a,x)=>a+x.Rdc,0), Rs=r.rows.find(x=>x.id==='S').Rdc;
    const n=157/1300, Vp=Math.sqrt(100*1250), Ip=Vp/1250, Is=Ip/n, Vout=(Vp-Ip*Rp)*n-Is*Rs;
    const NB=Vp*Math.SQRT2/(2*Math.PI*20*r.geo.Ac*1.7);
    console.log(JSON.stringify({ex:2, NB:f2(NB), Lp_H:f2(r.Lm), mu:f2(r.mud), Bac_20Hz:f2(r.Bac), Rpri:f2(Rp), Rsec16:f2(Rs), Vout16:f2(Vout), Ll_mH:f2(r.Ll*1e3), fH_leak_kHz:f2(2500/(2*Math.PI*r.Ll)/1e3), fH_resp_kHz:q.fH&&f2(q.fH/1e3), Csh_pF:f2(r.Csh*1e12), build_mm:f2(r.b.build*1e3), fill:f2(100*r.b.build/r.geo.w), layersP:r.rows[0].layers+r.rows[1].layers, layersS:r.rows[2].layers, MLT_in:f2(r.geo.MLT(r.b.build/2)*1e3/inch)}));
    // Wolpert's leakage formula with our geometry inputs
  });
}
// ---- Example 3: 70.7 V line to 16/8/4 ohm, EI-1 1/4, 1.5" stack, 29M6 ----
{ const a=1.25*inch;
  const s=base({ei:{a,S:1.5*inch,kst:0.92,custom:true,w:0.625*inch,h:1.875*inch,ratio:1.2},
   ins:ins({marg:(1.875-1.84375)*inch/2, pf:1.29}),
   el:{P:8,Raa:625,Rsrc:625,f:30,Bac:1.5,Bmax:1.8,Idc:0,imb:0,ppClass:'A',Presp:1,nMode:'manual',Np:636,wireAuto:false,J:2.5,fill:90,dTmax:60},
   W:[{id:'P1',role:'pri',spec:'share',share:1,d:awg(26),st:1,par:false,pol:1,I:'',Idc:''},{id:'P2',role:'pri',spec:'share',share:1,d:awg(26),st:1,par:false,pol:1,I:'',Idc:''},
      {id:'S',role:'out',spec:'N',val:104,d:awg(16),st:1,par:false,pol:-1,I:'',Idc:''}],
   build:'P1, S, P2'});
  s.W[2].spec='N';
  run('Ex3',s,r=>{ const q=r.resp, Rs=r.rows.find(x=>x.id==='S').Rdc;
    const NB32=70.7*Math.SQRT2/(2*Math.PI*30*r.geo.Ac*1.5);
    console.log(JSON.stringify({ex:3, NB_32W:f2(NB32), Rp1_318T:f2(r.rows[0].Rdc), Rp2_318T:f2(r.rows[1].Rdc), Rsec104:f2(Rs), Ll_mH_636to104:f2(r.Ll*1e3), fH_leak_kHz:f2(1223/(2*Math.PI*r.Ll)/1e3), fH_resp_kHz:q.fH&&f2(q.fH/1e3), Lp_636T_H:f2(r.Lm), build_mm:f2(r.b.build*1e3), fill:f2(100*r.b.build/r.geo.w), MLT_in:f2(r.geo.MLT(r.b.build/2)*1e3/inch)}));
  });
}
// ---- Example 1: 600:600 telephone, EI-3/8 square stack, 29M6, gapped, 90 mA DC ----
{ const a=0.375*inch;
  for (const dc of [false,true]) {
  const s=base({dc, gapMode:dc?'manual':'none', gap:{lg:2*0.0035*inch,resid:0}, ei:{a,S:a,kst:0.92,custom:true,w:8.3,h:0.673*inch,ratio:1},
   ins:ins({tb:0.030*inch, marg:0, tl:0.0127, ts:2*0.006*inch, to:0.1, pf:1.05}),
   el:{P:0.01,Raa:600,Rsrc:600,f:300,Bac:0.0215,Bmax:1.8,Idc:0.09,imb:0,ppClass:'A',Presp:0.01,nMode:'manual',Np:1000,wireAuto:false,J:2.5,fill:90,dTmax:60},
   W:[{id:'P',role:'pri',spec:'share',share:1,d:awg(33),st:1,par:false,pol:1,I:'',Idc:''},{id:'S',role:'out',spec:'N',val:1000,d:awg(34),st:1,par:false,pol:-1,I:'',Idc:''}],
   build:'P, S, P'});
  run('Ex1',s,r=>{ const q=r.resp, Rp=r.rows[0].Rdc, Rs=r.rows[1].Rdc, IL=20*Math.log10((1200+Rp+Rs)/1200);
    console.log(JSON.stringify({ex:1, dc, gap_mm: f2(r.lg*1e3), Rp:f2(Rp), Rs:f2(Rs), insLoss_dB:f2(IL), Bac_G:f2(r.Bac*1e4), Bdc_T:f2(r.Bdc), Lp_H:f2(r.Lm), THD300_pct: f2(q.thdOp), Ll_mH:f2(r.Ll*1e3), fH_leak_kHz:f2(1200/(2*Math.PI*r.Ll)/1e3), fH_resp_kHz:q.fH&&f2(q.fH/1e3), fL_Hz:q.fL&&f2(q.fL), fill:f2(100*r.b.build/r.geo.w)}));
  });}
}
// detail checks
{ const TXr=TX; }
