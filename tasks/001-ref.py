import numpy as np
from math import *
def closed(a,l):
    if a<=l: return 1-a*a/(2*l)
    return 2/pi*asin(l/a)+2/(pi*l)*sqrt(a*a-l*l)-a*a/(2*l)
def numeric(a,B,Iq,RL,N=400000):
    t=(np.arange(N)+.5)*2*pi/N; v=a*B*np.sin(t)          # plate swings down by v
    i=np.maximum(0,np.maximum(Iq+v/(2*RL), v/RL))
    return np.mean(i*(B-v)), B*2*np.mean(i)
def f(l): return asin(pi*l)/pi+(1+sqrt(1-(pi*l)**2))/(pi*pi*l)
def bis(g,a,b):
    for _ in range(200):
        m=(a+b)/2
        if g(a)*g(m)<=0: b=m
        else: a=m
    return m
ls=bis(lambda l:f(l)-1,0.05,1/pi); print('lambda* =',ls,' f(1/pi)=',f(1/pi))
for B,Iq,Raa,Vs in [(430,.05,6600,50),(430,.03,6600,50)]:
    RL=Raa/4; l=2*Iq*RL/B; ab=1-Vs/B
    print(f'\nB={B} Iq={Iq} Raa={Raa} Vs={Vs}: lambda={l:.5f} alphabar={ab:.5f} BIq={B*Iq:.3f}')
    for a in [0,l,0.6,ab]:
        P=a*a*B*B/(2*RL); D=B*Iq*closed(a,l); Dn,Pin=numeric(a,B,Iq,RL)
        print(f' a={a:.5f} Pout={P:.3f} Pdiss={D:.3f} num={Dn:.3f} Pin={2*D+P:.3f} numPin={Pin:.3f} eta={100*P/(2*D+P) if P else 0:.2f}')
    g=np.linspace(0,ab,200001); d=[B*Iq*closed(a,l) for a in g]; k=int(np.argmax(d))
    print(' worst: a=%.4f D=%.3f'%(g[k],d[k]))
    if l<1/pi: print(' local max a=%.5f D=%.3f'%(sqrt(2)/pi*sqrt(1+sqrt(1-(pi*l)**2)),B*Iq*f(l)))
    print(' classA share signal=%.4f power=%.4f'%(l/ab,(l/ab)**2))
print('\ndesign')
Vs,Is,W=50,0.40,25
for gm,rho in [(0.6,0.8),(0.7,0.9)]:
    l=bis(lambda l:f(l)-rho/gm,1e-4,ls)
    disc=1-2*Vs*l*Is/(gm*W); B=gm*W/(l*Is)*(1+sqrt(disc)); Iq=gm*W/B; RL=(B-Vs)/Is
    ap=sqrt(2)/pi*sqrt(1+sqrt(1-(pi*l)**2))
    print(f'Vs={Vs} Is={Is} W={W} g={gm} rho={rho}: lambda={l:.5f} alpha\'={ap:.5f} B={B:.2f} Iq={1000*Iq:.3f}mA Raa={4*RL:.1f} alphabar={1-Vs/B:.4f} lam_check={2*Iq*RL/B:.5f} Pmax={(1-Vs/B)**2*B*B/(2*RL):.2f} Dchk={numeric(ap,B,Iq,RL)[0]:.3f}')
print('\ncathode drive')
mu,rp,R=4,1000,2000
for n,V,Rs in [('CC',20/2,7000/4),('CF',20/21/2,7000/21/4)]:
    # nodal solve: unknowns i, vk, vp  (lambda = plate-to-grid fraction)
    for lam in [0,0.1]:
        A=np.array([[rp,(1+mu),-(1+lam*mu)],[-Rs,1,0],[R,0,1]]); x=np.linalg.solve(A,[0,-V,0])
        i,vk,vp=x
        zin=(rp+R*(1+lam*mu))/(1+mu)
        print(n,lam,'Av=%.4f vk/vi=%.4f share=%.4f Zo=%.1f Zin=%.1f'%(abs(vp),abs(vk),(vp-vk)/vp,(rp+(1+mu)*Rs)/(1+lam*mu),vp and abs(vk/i)))
