# Chapter 11: Roadmap from the "Analysis topologies" notes (agreed 2026-12-05)

## Agreed order
1. **Push-pull class AB design card** (tasks/001-classab-card.md).
2. **Cathode drive through an interstage transformer, single-ended first.** The driver is either common cathode (plate feeds the primary) or cathode follower (cathode feeds the primary), a selector.
3. **Interstage transformer design:** new magnetics case; DC cancellation $n_pI_1=n_kI_2$, no gap.

## Then
- Solid-state parts: BJT/FET two-terminal network for cathode bias; CCS on the long-tailed-pair tail; regulated supplies with MOSFET current limiter (voltages and currents to be asked).
- Screen follower, pseudo-UL, UL cathode follower.
- Single-ended asymmetric overdrive (after redoing $P_o$, $\eta$).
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

## Corrections to the handwritten notes
- Upper limit of $\alpha$ is $(B-V_s)/B$ (two pages write $/V_s$).
- Doubly transformer-coupled page: $\mu_2+1$ in $Z_{in2}$ and $Z_{out}$.
- SE asymmetric page: the unequal half-sines have mean $\alpha(I_qR_L-B)/\pi$, which a transformer primary cannot hold unless $\zeta=1$.
