import numpy as np
from math import *
B,Iq,N=300.0,0.05,1000000
t=(np.arange(N)+.5)*2*pi/N; s=np.sin(t)
def run(z,a,b):                     # a: current peak above Iq, b: below Iq (units of Iq)
    RL=B/(Iq*z); i=Iq*(1+np.where(s>0,a*s,b*s)); Ib=i.mean(); v=B-RL*(i-Ib)
    Po=np.mean((v-B)**2)/RL; Pd=np.mean(v*i); return Po,Pd,B*Ib,v.min(),v.max(),i.min()
for z in [1,2,2+sqrt(3)]:
    th=(z+1/z)/2; W=B*Iq; c=th/2-2*(th-1)/pi**2
    for al in [0.5,1]:
        Po,Pd,Pin,vmin,vmax,imin=run(z,al*z,al)
        print(f'z={z:.3f} a={al}: Po/W={Po/W:.5f} f={al*al*c:.5f} notes={al*al*th/2:.5f} | Pd/W={Pd/W:.5f} f={1+al*(z-1)/pi-al*al*c:.5f} notes={1+2*al/pi*(th-1)-al*al*th/2:.5f} | bal={(Po+Pd-Pin)/W:.1e} eta={100*Po/Pin:.2f} vmin/B={vmin/B:.4f}')
    a1=min(1,(z-1)/(2*pi*c)); print('  Pd max alpha %.4f  %.5f'%(a1,1+a1*(z-1)/pi-a1*a1*c))
    k=(pi*z-1)/(pi-1); Po,Pd,Pin,vmin,vmax,imin=run(z,k,1)
    print(f'  full swing: kappa={k:.4f} Po/W={Po/W:.5f} Pd/W={Pd/W:.5f} eta={100*Po/Pin:.2f} vmin={vmin:.2e} vmax/B={vmax/B:.4f} Ibar/Iq={Pin/W:.4f}')
