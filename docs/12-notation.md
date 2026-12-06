# Chapter 12: Notation registry (APPROVED by Leandro 2026-12-05)

Rule: one context, one meaning per symbol and term. A new clash is reported to Leandro before it is used.

## Clashes and resolutions
| # | symbol | meanings found | use |
|---|---|---|---|
| 1 | $\lambda$ | class AB: end of class A, $2I_qR_L/B$; cathode drive: plate-to-grid feedback fraction; power-law tube model: $(1+\lambda v_p)$; flux linkage $\lambda_k$ | AB: $\alpha^*$ (threshold $\lambda^*=0.23065$ becomes $\alpha^*_{crit}$). Feedback: $k_{fb}$. Power law and flux linkage keep $\lambda$ |
| 2 | $\alpha$ | AB drive level $\hat v/B$; interstage and output ratios $\alpha_1,\alpha_2$; Steinmetz exponent | drive level keeps $\alpha$; ratios become $n_i$, $n_o$ (primary : secondary); Steinmetz keeps $\alpha$ |
| 3 | $V_s$, $I_s$ | screen supply and screen current; AB knee point | knee becomes $V_{kn}$, $I_{kn}$ |
| 4 | $B$ | AB plate-to-cathode supply; flux density | supply becomes $E_b$ |
| 5 | $R_L$ | speaker load; AB per-tube load $Z_{aa}/4$ | speaker keeps $R_L$; reflected load $R'_L$; AB per tube $R_B$ |
| 6 | $\rho$, $\gamma$ | AB worst and idle $D/W$; resistivity, specific power $\rho_m$ | worst $p_{max}$, idle $p_0$ |
| 7 | $D$, $P_D$, $P_d$ | one quantity, three names | $P_D$ per tube |
| 8 | $W$ | AB reference dissipation; watt; field energy | $P_{ref}$ |
| 9 | $\beta$ | output tube's share of swing; screen ratio $i_s=\beta i_p$; Steinmetz | share: $s_o$; screen ratio: $k_2$ (already in chapter 3); Steinmetz keeps $\beta$ |
| 10 | $k$ | SE overdrive $\hat I/I_q$; winding or UL fraction in the two-port | overdrive: $\kappa$ (the unimplemented FoM $\kappa$ gets another letter if built); winding fraction: $x$ (chapter 3) |
| 11 | $\varphi$ | SE clipping angle; copper share inside feedback | angle: $\theta_c$ |
| 12 | $R_s$, $r_s$ | driver Thevenin resistance; screen resistance; secondary copper | Thevenin: $R_{th}$ |
| 13 | $\mu_1,\mu_2,r_{p1},r_{p2}$ | numbered driver and output tubes, next to $R_1$, $C_1$ and permeability | $\mu_d,r_{pd}$ (driver), $\mu_o,r_{po}$ (output); interstage copper $R_{ip}$, $R_{is}$ |
| 14 | $x$ | winding / UL fraction; Koren and power-law exponent; build depth in $MLT(x)$, $F(x)$ | fraction keeps $x$; exponent $\gamma$; build depth $z$ |
| 15 | $V_k$ | cathode voltage; knee scale of power-law and Child-Langmuir models and of the linear knee line | cathode keeps $V_k$; model knee $V_{sat}$ |
| 16 | $k$ | coupling coefficient; eddy-current complex argument; Jiles-Atherton pinning; separate screen winding ratio (chapter 3) | coupling keeps $k$; eddy $\Gamma_e$; pinning $k_{JA}$; screen winding $x$ (row 10) |
| 17 | $c$ | cathode winding ratio; Jiles-Atherton reversibility | cathode keeps $c$; reversibility $c_{JA}$ |
| 18 | $G$ | Ayumi shifted grid $v_{g1}+G_0$; two-port conductances | conductance keeps $G$; shifted grid $v'_g=v_{g1}+V_{G0}$ |
| 19 | $K_2$, $k_2$ | Ayumi constant; constant screen ratio | keep both (Ayumi's published name, only in its model card) |
| 20 | $\mu_s$ | screen amplification factor, next to subscripted permeabilities | keep (no permeability $\mu_s$ found) |
| 21 | $\alpha$ | drive level; Child-Langmuir pentode plate share | drive level keeps $\alpha$; plate share $s_p$ |
| 22 | $V_s$ | screen supply; voltage scale of the polynomial model | screen keeps $V_s$; scale $V_w$ |
| 23 | $W$ | field energy; watt (upright) | closed: row 8 removed the other variable |
| 24 | $\alpha$ | AB drive level; Steinmetz exponent; cathode-drive driver bias split (task 005) | APPROVED 2026-12-06: the bias split keeps $\alpha$ as the brief says (cathode-drive card only) |
| 25 | $R_s$ | secondary copper (manual, SPICE card); source resistance in $f_L$ (figures of merit); zener series resistor $\alpha R_k$ (task 005) | APPROVED 2026-12-06: the series resistor keeps $R_s$ in the cathode-drive card and schematic |
| 26 | $V_z$ | output-stage zener cathode bias; driver zener $(1-\alpha)V_{k0}$ (task 005) | APPROVED 2026-12-06: same meaning (a zener voltage), the stage tells them apart |
| 27 | $\Delta$, $\theta$, $V_{k0}$ | interstage DC residual per secondary turn; cancel point (fraction of maximum drive); driver idle cathode voltage | APPROVED 2026-12-06: new, no clash ($\Delta$ only as a prefix elsewhere: $\Delta T$, $\mu_\Delta$) |

Kept as they are (a subscript or context separates them): $\mu$ amplification factor against permeability $\mu_0,\mu_\Delta$; $\eta$ efficiency against Dowell porosity.

## Terms
| term | meaning |
|---|---|
| cathode winding | feedback winding of the output transformer in the cathode |
| drive winding | interstage secondary in the output cathode |
| cathode drive | signal applied at the output cathode |
| cathode follower | driver whose cathode feeds the interstage primary |
| drive level | $\alpha$ (card) ; grid or driver volts are "drive voltage" |
| cathode-driven output stage (OPS) | the output tube plus the drive stage; a topology of the Connection card (docs/14) |
| drive stage | the power driver tube and its interstage transformer, inside the cathode-driven output stage |
| voltage driver | the Driver tab (voltage-gain stages before the output stage); renamed 2026-12-06 |

Terms rows for the cathode-driven output stage approved 2026-12-06 ("drive stage" is a power stage; "drive winding" and "drive level" keep their meanings).

Not yet swept: manual.js, ui.js and the other UI files.

Rows 14-23 approved 2026-12-05 (from tasks/003-result.md and chapters 2 and 3); applied to the app by task 004.
