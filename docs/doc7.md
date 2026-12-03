# Chapter 7: Figures of merit

A figure of merit (FoM) is a ratio that ranks designs fairly across size, power, frequency or source. The app shows them in the **Figures of merit** card (Design criteria, under Diagnostics). The core comparison adds specific power and $M_L$ as columns. Every results table can be ranked by any column: click the heading to sort ascending, click again for descending, and a third time to restore the order. The choice is remembered across recalculations.

Diagnostics grade hard limits (fits, saturates, too hot). FoMs are continuous scores used to choose between designs that already pass.

## Size

**Specific power.** $\rho_m = P/(m_{Fe}+m_{Cu})$ (W/kg; VA/kg for power transformers). From the area product

$$A_p = A_wA_c \approx \frac{2k_fk_I\,P}{4.44\,f\,\hat B\,J\,k_u},\qquad m\propto A_p^{3/4}$$

it follows that

$$\rho_m \propto P^{1/4}\,(f\hat B J k_u)^{3/4}.$$

So $\rho_m$ is fair only at similar power, or for watching how one change moves a design. Typical values: 10–30 W/kg for audio OPTs and 30–80 VA/kg for 50/60 Hz mains transformers.

**Volumetric power.** $\rho_V = P/V_{box}$, where $V_{box}$ is the core plus the winding that sticks out of it. It scales like $\rho_m$ and is the measure to use for chassis space.

**Copper share.** $m_{Cu}/(m_{Fe}+m_{Cu})$ is a cost proxy, typically 10–30 %.

## Utilization (100 % = resource used up)

| FoM | Definition |
|---|---|
| Flux | $\hat B_{pk}/B_{lim}$ |
| Window | EI: $b/(k_{fill}w)$; toroid: $2b/(0.7\,ID)$ |
| Thermal | $\Delta T/\Delta T_{max}$ |

A design is size-optimal when the binding resource is near 100 %. A low utilization says what is oversized.

## Efficiency and heat

**Efficiency.** $\eta = P/(P+P_{Cu}+P_{Fe})$.

**Loss balance.** $P_{Cu}/P_{Fe}$. With $P_{Cu}\propto N^2$ and $P_{Fe}\propto \hat B^\beta\propto N^{-\beta}$:

$$\frac{d}{dN}(P_{Cu}+P_{Fe}) = 0 \;\Rightarrow\; 2P_{Cu} = \beta P_{Fe},$$

which is close to equal losses. OPTs run copper-heavy (3–20) because flux, not loss, sets their turns.

**Surface loss density.** $q = P_{loss}/A_{surf}$. Since $\Delta T = q/h_c$, $q$ compares thermal load without trusting the heat-transfer coefficient. Natural cooling gives about 0.04–0.08 W/cm² for a 40–65 °C rise.

## Bandwidth (output transformers)

**Inductance ratio.** $M_L = L_p/L_l$. With

$$f_L = \frac{R_sR'_L}{(R_s+R'_L)\,2\pi L_p},\qquad f_H = \frac{R_s+R'_L}{2\pi L_l},$$

the bandwidth ratio is

$$\frac{f_H}{f_L} = M_L\,\frac{(R_s+R'_L)^2}{R_sR'_L}.$$

$M_L$ is the transformer's own share of the bandwidth, whatever tube drives it: about $10^3$–$10^4$ suffices for guitar, and hi-fi wants $10^4$–$10^5$. The source factor is at least 4 and is smallest for $R_s = R'_L$.

**Bandwidth.** $\log_{10}(f_H/f_L)$ in decades: about 2.5 for guitar (40 Hz–10 kHz) and 3 or more for hi-fi.

**Resonance margin.** $f_r/20\,\text{kHz}$ with $f_r = 1/(2\pi\sqrt{L_lC_{sh}})$, which depends on the winding geometry only. Aim for 2–3× or more.

**Bass margin.** $f_L/f_{pw}$, the small-signal corner against the lowest full-power note. Aim for 0.5 or less.

## Linearity (output transformers)

**Magnetizing ratio.** $I_{m,rms}/I_L$ at $f_{pw}$: how far the core bends the load line at the lowest note. Aim for 30 % or less.

**Low-level THD.** THD at 0.1 W and 1 W at $f_{pw}$, into $R_s\parallel R'_L$. It is set by the initial permeability and the Rayleigh loop.

**Damping factor.** $DF = R_L/Z_{out}$: below 2 for guitar (loose bass), above 8 for hi-fi.

## Supply (power transformers)

| FoM | Definition | Target |
|---|---|---|
| Regulation | $\max (V_0-V_{FL})/V_{FL}$ | ≤ 10 % |
| No-load current | $I_0/I_{p,FL}$, magnetizing plus core-loss current | ≤ 10 % |
| Line headroom | $J_s/(1.1\,\hat B_{pk})$, saturation margin at +10 % mains | ≥ 1.05 |

## Next steps (not yet implemented)

- A weighted composite score, with weights set by the user (for example guitar versus hi-fi priorities), to rank the core comparison.
- Size-normalized FoMs that remove the $P^{1/4}$ trend so different powers can be compared directly. For example
  $$\kappa = \frac{P}{m^{4/3}\,f\hat B J k_u},$$
  which is constant for geometrically similar transformers.
- FoMs for the tube stage: plate efficiency, $P_{out}/P_{a,max}$, headroom to grid-current onset, and source resistance against load.
