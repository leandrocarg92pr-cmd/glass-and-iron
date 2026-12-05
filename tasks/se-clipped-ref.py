import numpy as np
from math import *
from scipy.optimize import brentq
def m(k):
    if k<=1: return 1.0, 1+k*k/2
    p=asin(1/k); return .5+p/pi+k*cos(p)/pi, ((pi+2*p)*(1+k*k/2)+3*k*cos(p))/(2*pi)
def pw(k,z): I,S=m(k); Po=(S-I*I)/z; return Po, I-Po, I          # units of B*Iq
def num(k,z,N=2000000):
    t=(np.arange(N)+.5)*2*pi/N; B,Iq=300.,.05; RL=B/(Iq*z); i=np.maximum(0,Iq*(1+k*np.sin(t))); v=B-RL*(i-i.mean())
    return np.mean((v-B)**2)/RL/(B*Iq), np.mean(v*i)/(B*Iq), i.mean()/Iq, v.min()/B
def kmax(z): return z if z<=1 else brentq(lambda k:1+k-m(k)[0]-z,1,1000)
def dpd(k,z):
    p=asin(1/k); return cos(p)*(z+2*m(k)[0]-1)-k*(pi/2+p)
for z in [1,1.5,2,2+sqrt(3),6]:
    K=kmax(z); Po,Pd,I=pw(K,z); n=num(K,z)
    ks=np.linspace(0,K,200001); d=[pw(k,z)[1] for k in ks[::20]]; j=int(np.argmax(d))
    print(f'z={z:.4f} kmax={K:.4f} Po={Po:.5f} Pd={Pd:.5f} Ibar={I:.4f} eta={100*Po/I:.2f} | num {n[0]:.5f} {n[1]:.5f} {n[2]:.4f} vmin={n[3]:.1e} | worst Pd={d[j]:.5f} at k={ks[::20][j]:.3f}')
    for k in [0.5,min(2,K)]:
        a=pw(k,z); n=num(k,z); print('    k=%.3f Po %.6f/%.6f Pd %.6f/%.6f'%(k,a[0],n[0],a[1],n[1]))
    if K>1.001:
        g=np.linspace(1.0001,K,20000); s=[dpd(k,z) for k in g]; print('    dPd sign changes:',[round(g[i],4) for i in range(1,len(g)) if s[i-1]*s[i]<0])
def mx(z):
    K=kmax(z); g=np.linspace(1.5,K,4000); return max(pw(k,z)[1] for k in g)-1
zs=brentq(mx,3.74,6); K=kmax(zs); g=np.linspace(1.5,K,200000); k=max(g[::20],key=lambda k:pw(k,zs)[1]); print('zeta*=',zs,'k=',k,'kmax=',K)
