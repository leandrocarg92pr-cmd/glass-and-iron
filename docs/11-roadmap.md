# Chapter 11: Roadmap from the "Analysis topologies" notes (agreed 2026-12-05)

## Agreed order
1. **Push-pull class AB design card** (tasks/001-classab-card.md). **Done 2026-12-05** (tasks/001-result.md).
2. **Cathode drive through an interstage transformer, single-ended first.** The driver is either common cathode (plate feeds the primary) or cathode follower (cathode feeds the primary), a selector.
3. **Cathode-driven output stage as a topology:** tasks 006 (triode), 007 (pentode). Task 006 started 2026-12-06. Task 007 done 2026-12-07, published 2026-12-08.
4. **Interstage transformer design:** new magnetics case; DC cancellation $n_pI_1=n_kI_2$, no gap.

## Cathode-drive presets: done in task 005 (design: claude/13-cathode-drive-worked-case.md)
Worked case and numbers: project doc `claude/13-cathode-drive-worked-case.md` (300B 350 V / 70 mA / 3.5 k, EL34T driver 400 V, $n_i=2$, 10.9 W, THD 9.5 %). Decided with Leandro: new driver defaults; $I_{dq}$ set by an interstage DC balance card (cancel-point slider, three program densities plus minimax, DC residual now and core flux with the interstage transformer card); flattened driver bias (zener plus resistor) for the 300B classic; 300B preset unchanged. Brief: tasks/005-dc-balance.md.

## Cathode-driven output stage as a topology: decided 2026-12-06 (design: docs/14-cathode-driven-ops.md)
Task 006: topology in the Connection card, own Load line card (output tube, drive tube, interaction), transformer specified from the composite, Driver tab renamed Voltage driver, diagnostics regrouped, saved-design migration. Task 007: pentode and tetrode output with every screen feed. Brief files tasks/006-cathode-driven-ops.md, tasks/007-cathode-driven-pentode.md.

## Then
- Test tiers (static, ui, engine, full, changed) and parallel runs: baseline repaired in task 008; hysteresis integrator second order in task 009 (done); task 010 (tasks/010-test-levels.md): failure detection that sees PAGEERR and FAIL, levels in release.py, file-to-check map, waits on conditions, parallel full run.
- Hysteresis in deep saturation (future task, recorded 2026-12-06): with Heun about 1 % error remains on the THD curve where the core is driven past the knee (expected THD above 100 %). Candidates: finer base step, extra sub-steps at reversals, adaptive step on $\mathrm{d}M/\mathrm{d}H$. Needs a baseline recapture and the port changed in step.
- Solid-state parts: BJT/FET two-terminal network for cathode bias; CCS on the long-tailed-pair tail; regulated supplies with MOSFET current limiter (voltages and currents to be asked).
- Screen follower, pseudo-UL, UL cathode follower.
- Single-ended asymmetric overdrive card, clipped-sine waveform (below).
- Push-pull cathode drive.

## Item 2: reference equations (notation of docs/12-notation.md)
Driver Thevenin at the output cathode, $n_i$ = interstage ratio (primary : secondary), copper $R_{ip}$, $R_{is}$.
Common cathode: $v_{th}=\mu_dv_i/n_i$, $R_{th}=(r_{pd}+R_{ip})/n_i^2+R_{is}$.
Cathode follower: $v_{th}=\frac{\mu_d}{\mu_d+1}v_i/n_i$, $R_{th}=(\frac{r_{pd}}{\mu_d+1}+R_{ip})/n_i^2+R_{is}$.
With plate-to-grid feedback fraction $k_{fb}$, load $R'_L=n_o^2R_L$:
$A=\frac{(\mu_o+1)R'_L\,v_{th}/v_i}{R'_L(1+k_{fb}\mu_o)+r_{po}+(\mu_o+1)R_{th}}$, $Z_o=\frac{r_{po}+(\mu_o+1)R_{th}}{1+k_{fb}\mu_o}$, $Z_{in,k}=\frac{r_{po}+R'_L(1+k_{fb}\mu_o)}{\mu_o+1}$.
At $k_{fb}=0$ the output tube's share of the swing is $s_o=\frac{\mu_o-r_{po}/R'_L}{\mu_o+1}$ ($>\frac12$ iff $\mu_o>1+2r_{po}/R'_L$); power out / drive $=\frac{(\mu_o+1)R'_L}{r_{po}+R'_L}$.

Reference case $\mu_o=4$, $r_{po}=1$ k, $R'_L=2$ k, $\mu_d=20$, $r_{pd}=7$ k, $n_i=2$, no copper (nodal solve in tasks/001-ref.py;
with copper: tasks/003-cathode-drive.md, check39.py):
| driver | $k_{fb}$ | A | Z_o | Z_in,k |
|---|---|---|---|---|
| common cathode | 0 | 8.511 | 9750 | 600 |
| common cathode | 0.1 | 7.968 | 6964 | 760 |
| cathode follower | 0 | 1.394 | 1417 | 600 |
| cathode follower | 0.1 | 1.129 | 1012 | 760 |
$s_o=0.70$ at $k_{fb}=0$.

Large signal, A2: needs a tube model with grid current (Ayumi has it; the app's Koren does not). Acceptance against ngspice: small signal within 1 %, power within 5 %.

## Grid current for A2 (agreed 2026-12-05, two stages)
1. **With item 2:** A2 only for Ayumi models, labelled "from model file" or "assumed ($K_g=C/2$)"; other models stop at the grid-current onset.
   $I_g=K_gV_g^{3/2}(1.2\,V_g/(V_p+V_g)+0.4)$ for $V_g>0$. `currents()` in tube.js subtracts it from the cathode current but does not return it: expose it.
   Shipped library: 252 Ayumi tubes, 145 with their own $K_g$, 107 at $C/2$ (neither checked against datasheet grid curves).
2. **Next, in the Interpolation lab:** a grid-current trace type and a fit that any plate model can carry; fit $K_g$ alone first, free the other constants only if the curves need it.
   Check plate and screen fits at $V_{gk}>0$ and low $V_{pk}$. Without positive-grid datasheet curves, A2 results stay marked as estimates.

The tubes for the cathode-drive default and test case are Claude's choice (not a blocker).

## Corrections to the handwritten notes (worked and agreed 2026-12-05)
1. **Class AB range:** $0\le\alpha\le1-V_{kn}/E_b$ (two pages divide by $V_{kn}$).
2. **Doubly transformer-coupled page:** cathode current $i(r_{po}+n_o^2R_L)=(\mu_o+1)v_k$, so
   $Z_{in2}=\frac{r_{po}+n_o^2R_L}{\mu_o+1}$, $Z_{out}=\frac{r_{po}+(\mu_o+1)r_{pd}/n_i^2}{n_o^2}$.
3. **SE asymmetric page:** the primary voltage must average $E_b$, so the load line shifts: $v=E_b-R'_L(i-\bar I)$.
   Notation $\zeta=E_b/(I_qR'_L)$; powers below in units of $E_bI_q$; resistive load, fixed or zener bias, ideal knee at 0 V.

### 3a. Idealised half-sines (peaks $\alpha\zeta I_q$ up, $\alpha I_q$ down), $\vartheta=(\zeta+1/\zeta)/2$
$\bar I/I_q=1+\alpha(\zeta-1)/\pi$, $P_o=\alpha^2[\vartheta/2-2(\vartheta-1)/\pi^2]$, $P_D=\bar I/I_q-P_o$, $\eta=P_oI_q/\bar I$.
$\zeta=2+\sqrt3$, $\alpha=1$: $P_o$ 0.797, $P_D$ 1.072, $\eta$ 42.7 % (notes: 1.000, 0.637, 61.1 %). Check: tasks/se-halfsine-ref.py.

### 3b. Clipped sine, for the app card: $i=\max(0,I_q+\hat I\sin\omega t)$, $\kappa=\hat I/I_q$
$\kappa\le1$: $\bar I=I_q$, $P_o=\kappa^2/(2\zeta)$, $P_D=1-P_o$.
$\kappa>1$, $\theta_c=\sin^{-1}(1/\kappa)$: $\bar I/I_q=\frac12+\frac{\theta_c}{\pi}+\frac{\kappa\cos\theta_c}\pi=m_1$,
$\overline{i^2}/I_q^2=\frac{(\pi+2\theta_c)(1+\kappa^2/2)+3\kappa\cos\theta_c}{2\pi}=m_2$, $P_o=(m_2-m_1^2)/\zeta$, $P_D=m_1-P_o$, $\eta=P_o/m_1$.
Full drive (plate reaches 0 V): $\zeta=1+\kappa_{max}-m_1(\kappa_{max})$ for $\zeta>1$; $\kappa_{max}=\zeta$ for $\zeta\le1$.
Stationary dissipation: $\cos\theta_c\,(\zeta+2m_1-1)=\kappa(\pi/2+\theta_c)$. It exceeds idle only for $\zeta>4.639$.

| $\zeta$ | $\kappa_{max}$ | $P_o$ | $P_D$ | $\bar I/I_q$ | $\eta$ % | worst $P_D$ |
|---|---|---|---|---|---|---|
| 1 | 1 | 0.500 | 0.500 | 1 | 50.0 | 1 (idle) |
| 2 | 2.304 | 0.820 | 0.483 | 1.304 | 62.9 | 1 (idle) |
| 3.732 | 4.790 | 1.359 | 0.699 | 2.058 | 66.0 | 1 (idle) |
| 6 | 8.097 | 2.078 | 1.019 | 3.097 | 67.1 | 1.217 at $\kappa$ = 5.23 |

Closed forms equal numerical integration (tasks/se-clipped-ref.py). Design the transformer core for the DC at drive, $\bar I$, not only $I_q$.
