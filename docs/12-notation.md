# Chapter 12: Notation registry (PROPOSED 2026-12-05, awaiting Leandro's approval)

Rule: one context, one meaning per symbol and term. A new clash is reported to Leandro before it is used.

## Clashes and proposed resolutions
| # | symbol | meanings found | proposal |
|---|---|---|---|
| 1 | $\lambda$ | class AB: end of class A, $2I_qR_L/B$; cathode drive: plate-to-grid feedback fraction; power-law tube model: $(1+\lambda v_p)$; flux linkage $\lambda_k$ | AB: $\alpha^*$ (threshold $\lambda^*=0.23065$ becomes $\alpha^*_{crit}$). Feedback: $k_{fb}$. Power law and flux linkage keep $\lambda$ |
| 2 | $\alpha$ | AB drive level $\hat v/B$; interstage and output ratios $\alpha_1,\alpha_2$; Steinmetz exponent | drive level keeps $\alpha$; ratios become $n_i$, $n_o$ (primary : secondary); Steinmetz keeps $\alpha$ |
| 3 | $V_s$, $I_s$ | screen supply and screen current; AB knee point | knee becomes $V_{kn}$, $I_{kn}$ |
| 4 | $B$ | AB plate-to-cathode supply; flux density | supply becomes $E_b$ |
| 5 | $R_L$ | speaker load; AB per-tube load $Z_{aa}/4$ | speaker keeps $R_L$; reflected load $R'_L$; AB per tube $R_B$ |
| 6 | $\rho$, $\gamma$ | AB worst and idle $D/W$; resistivity, specific power $\rho_m$ | $\delta_{max}$ and $\delta_0$ are taken by skin depth, so: $p_{max}$, $p_0$ |
| 7 | $D$, $P_D$, $P_d$ | one quantity, three names | $P_D$ per tube |
| 8 | $W$ | AB reference dissipation; watt; field energy | $P_{ref}$ |
| 9 | $\beta$ | output tube's share of swing; screen ratio $i_s=\beta i_p$; Steinmetz | share: $s_o$; screen ratio: $k_2$ (already in chapter 3); Steinmetz keeps $\beta$ |
| 10 | $k$ | SE overdrive $\hat I/I_q$; winding or UL fraction in the two-port | overdrive: $\kappa$ (the unimplemented FoM $\kappa$ gets another letter if built); winding fraction: $x$ (chapter 3) |
| 11 | $\varphi$ | SE clipping angle; copper share inside feedback | angle: $\theta_c$ |
| 12 | $R_s$, $r_s$ | driver Thevenin resistance; screen resistance; secondary copper | Thevenin: $R_{th}$ |
| 13 | $\mu_1,\mu_2,r_{p1},r_{p2}$ | numbered driver and output tubes, next to $R_1$, $C_1$ and permeability | $\mu_d,r_{pd}$ (driver), $\mu_o,r_{po}$ (output); interstage copper $R_{ip}$, $R_{is}$ |

Kept as they are (a subscript or context separates them): $\mu$ amplification factor against permeability $\mu_0,\mu_\Delta$; $\eta$ efficiency against Dowell porosity.

## Terms
| term | meaning |
|---|---|
| cathode winding | feedback winding of the output transformer in the cathode |
| drive winding | interstage secondary in the output cathode |
| cathode drive | signal applied at the output cathode |
| cathode follower | driver whose cathode feeds the interstage primary |
| drive level | $\alpha$ (card) ; grid or driver volts are "drive voltage" |

Not yet swept: manual.js, ui.js and the other UI files.
