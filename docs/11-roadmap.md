# Chapter 11: Roadmap from the "Analysis topologies" notes (agreed 2026-12-05)

## Agreed order
1. **Push-pull class AB design card** (tasks/001-classab-card.md). **Done 2026-12-05** (tasks/001-result.md).
2. **Cathode drive through an interstage transformer, single-ended first.** The driver is either common cathode (plate feeds the primary) or cathode follower (cathode feeds the primary), a selector.
3. **Interstage transformer design:** new magnetics case; DC cancellation $n_pI_1=n_kI_2$, no gap.

## Then
- Solid-state parts: BJT/FET two-terminal network for cathode bias; CCS on the long-tailed-pair tail; regulated supplies with MOSFET current limiter (voltages and currents to be asked).
- Screen follower, pseudo-UL, UL cathode follower.
- Single-ended asymmetric overdrive card, clipped-sine waveform (below).
- Push-pull cathode drive.

## Item 2: reference equations
Driver Thevenin at the output cathode, $\alpha_1$ = interstage ratio. Common cathode: $V_{th}=\mu_1v_i/\alpha_1$, $R_s=r_{p1}/\alpha_1^2$.
Cathode follower: $V_{th}=\frac{\mu_1}{\mu_1+1}v_i/\alpha_1$, $R_s=\frac{r_{p1}}{(\mu_1+1)\alpha_1^2}$.
With plate-to-grid feedback fraction $\lambda$, load $R=\alpha_2^2R_L$:
$A=\frac{(\mu_2+1)R\,V_{th}/v_i}{R(1+\lambda\mu_2)+r_{p2}+(\mu_2+1)R_s}$, $Z_o=\frac{r_{p2}+(\mu_2+1)R_s}{1+\lambda\mu_2}$, $Z_{in,k}=\frac{r_{p2}+R(1+\lambda\mu_2)}{\mu_2+1}$.
At $\lambda=0$ the output tube's share of the swing is $\beta=\frac{\mu_2-r_{p2}/R}{\mu_2+1}$ ($>\frac12$ iff $\mu_2>1+2r_{p2}/R$); power out / drive $=\frac{(\mu_2+1)R}{r_{p2}+R}$.

Reference case $\mu_2=4$, $r_{p2}=1$ k, $R=2$ k, $\mu_1=20$, $r_{p1}=7$ k, $\alpha_1=2$ (nodal solve in tasks/001-ref.py):
| driver | λ | A | Z_o | Z_in,k |
|---|---|---|---|---|
| common cathode | 0 | 8.511 | 9750 | 600 |
| common cathode | 0.1 | 7.968 | 6964 | 760 |
| cathode follower | 0 | 1.394 | 1417 | 600 |
| cathode follower | 0.1 | 1.129 | 1012 | 760 |
$\beta=0.70$ at $\lambda=0$.

Large signal, A2: needs a tube model with grid current (Ayumi has it; the app's Koren does not). Acceptance against ngspice: small signal within 1 %, power within 5 %.

## Grid current for A2 (agreed 2026-12-05, two stages)
1. **With item 2:** A2 only for Ayumi models, labelled "from model file" or "assumed ($K_g=C/2$)"; other models stop at the grid-current onset.
   $I_g=K_gV_g^{3/2}(1.2\,V_g/(V_p+V_g)+0.4)$ for $V_g>0$. `currents()` in tube.js subtracts it from the cathode current but does not return it: expose it.
   Shipped library: 252 Ayumi tubes, 145 with their own $K_g$, 107 at $C/2$ (neither checked against datasheet grid curves).
2. **Next, in the Interpolation lab:** a grid-current trace type and a fit that any plate model can carry; fit $K_g$ alone first, free the other constants only if the curves need it.
   Check plate and screen fits at $V_{gk}>0$ and low $V_{pk}$. Without positive-grid datasheet curves, A2 results stay marked as estimates.

The tubes for the cathode-drive default and test case are Claude's choice (not a blocker).

## Corrections to the handwritten notes (worked and agreed 2026-12-05)
1. **Class AB range:** $0\le\alpha\le1-V_s/B$ (two pages divide by $V_s$).
2. **Doubly transformer-coupled page:** cathode current $i(r_{p2}+\alpha_2^2R_L)=(\mu_2+1)v_k$, so
   $Z_{in2}=\frac{r_{p2}+\alpha_2^2R_L}{\mu_2+1}$, $Z_{out}=\frac{r_{p2}+(\mu_2+1)r_{p1}/\alpha_1^2}{\alpha_2^2}$.
3. **SE asymmetric page:** the primary voltage must average $B$, so the load line shifts: $v=B-R_L(i-\bar I)$.
   Notation $\zeta=B/(I_qR_L)$; powers below in units of $BI_q$; resistive load, fixed or zener bias, ideal knee at 0 V.

### 3a. Idealised half-sines (peaks $\alpha\zeta I_q$ up, $\alpha I_q$ down), $\vartheta=(\zeta+1/\zeta)/2$
$\bar I/I_q=1+\alpha(\zeta-1)/\pi$, $P_o=\alpha^2[\vartheta/2-2(\vartheta-1)/\pi^2]$, $P_D=\bar I/I_q-P_o$, $\eta=P_oI_q/\bar I$.
$\zeta=2+\sqrt3$, $\alpha=1$: $P_o$ 0.797, $P_D$ 1.072, $\eta$ 42.7 % (notes: 1.000, 0.637, 61.1 %). Check: tasks/se-halfsine-ref.py.

### 3b. Clipped sine, for the app card: $i=\max(0,I_q+\hat I\sin\omega t)$, $k=\hat I/I_q$
$k\le1$: $\bar I=I_q$, $P_o=k^2/(2\zeta)$, $P_D=1-P_o$.
$k>1$, $\varphi=\sin^{-1}(1/k)$: $\bar I/I_q=\frac12+\frac\varphi\pi+\frac{k\cos\varphi}\pi=m_1$,
$\overline{i^2}/I_q^2=\frac{(\pi+2\varphi)(1+k^2/2)+3k\cos\varphi}{2\pi}=m_2$, $P_o=(m_2-m_1^2)/\zeta$, $P_D=m_1-P_o$, $\eta=P_o/m_1$.
Full drive (plate reaches 0 V): $\zeta=1+k_{max}-m_1(k_{max})$ for $\zeta>1$; $k_{max}=\zeta$ for $\zeta\le1$.
Stationary dissipation: $\cos\varphi\,(\zeta+2m_1-1)=k(\pi/2+\varphi)$. It exceeds idle only for $\zeta>4.639$.

| $\zeta$ | $k_{max}$ | $P_o$ | $P_D$ | $\bar I/I_q$ | $\eta$ % | worst $P_D$ |
|---|---|---|---|---|---|---|
| 1 | 1 | 0.500 | 0.500 | 1 | 50.0 | 1 (idle) |
| 2 | 2.304 | 0.820 | 0.483 | 1.304 | 62.9 | 1 (idle) |
| 3.732 | 4.790 | 1.359 | 0.699 | 2.058 | 66.0 | 1 (idle) |
| 6 | 8.097 | 2.078 | 1.019 | 3.097 | 67.1 | 1.217 at k = 5.23 |

Closed forms equal numerical integration (tasks/se-clipped-ref.py). Design the transformer core for the DC at drive, $\bar I$, not only $I_q$.
