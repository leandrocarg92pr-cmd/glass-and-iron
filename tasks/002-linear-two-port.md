# 002 Full linear pentode two-port (plate and screen), usable with screen windings
Status: brief written 2026-12-05, not started. Leandro to approve the numbers and the two choices marked (?).

## Request (Leandro)
"The full linear model with plate rp, screen rs, voltage sources with crossed contributions ... two voltage sources
with resistances, or two current sources with resistances, the own and cross parameters are given by the
differentials dip, dis, with ik=ip+is and is=beta*ip locally. I want to be able to use the linear models with
screen windings as well."

## Physics
di_p = g_mp dv_g + g_pp dv_pk + g_ps dv_sk
di_s = g_ms dv_g + g_sp dv_pk + g_ss dv_sk
r_p = 1/g_pp, r_s = 1/g_ss; mu_pg = g_mp/g_pp, mu_ps = g_ps/g_pp, mu_sg = g_ms/g_ss, mu_sp = g_sp/g_ss (0 if g_sp = 0).
With beta = i_s/i_p: di_s = beta di_p + i_p dbeta. Constant beta forces screen row = beta x plate row (rank 1,
g_sp > 0). (?1) Proposed: take all six partials from the full model at Q (beta only sets I_S/I_P there), and keep
"constant beta" as a selectable screen row. Today's model (i_s = k2 i_p) is exactly that constant-beta case.
Screen winding k, per tube, referred to the half primary: G = g_pp + k (g_ps + g_sp) + k^2 g_ss, g_f = g_mp + k g_ms.

## Large signal
i_p = I_P + row, clipped at 0 and by the knee line; i_s = I_S + row, clipped at 0, and 0 when the plate row is cut off.
The knee does not move current to the screen (say so in the UI note).
(?2) Secant option: g_ms is stretched by the same factor as g_mp; the other four stay tangent.

## Goal / files
tube.js: currents ('lin'), extractLin (six parameters), fit code that reuses mus/k2, SPICE export.
ui.js: LIN_KEYS, linModel, Linear model controls (Connection tab), linSVG with two sources and r_p, r_s in both
Thevenin and Norton form, "Linear model in use" readout, saved-design loading (~line 2075).
Check screen feeds pent, ul, wind, tri with the linear model; abui.js still reads what it needs.
i18n.js (Spanish), manual.js + manual_es.js, docs/08, new check38.py.

## Acceptance (6V6, tangent, V_pk = 322 V, V_sk = 262 V, I_P = 30 mA; conductances in uA/V unless said)
| | g_mp mA/V | g_ms mA/V | g_pp | g_ps | g_sp | g_ss | I_S mA |
| 6V6GT Koren   | 3.548 | 0.4384 | 4.137  | 400.7 | 0      | 44.96 | 2.861 |
| 6V6 (Ayumi)   | 3.290 | 0.3145 | 10.23  | 370.8 | -0.699 | 36.37 | 2.867 |
Tolerance 0.5 % (differences used: 0.01 V grid, 0.05 V screen and plate).
Constant-beta screen row, Ayumi: g_sp = +0.978, g_ss = 35.44, g_ms = 0.3145.
Ayumi, winding k = 0.4: G = 164.1 uS, g_f = 3.416 mA/V; smallSignal on the linear model matches the formula to 0.1 %
and the full model to 1 %.
Old saved designs and the constant-beta row reproduce today's results (1e-9 relative).
Norton and Thevenin readouts consistent. ngspice on the exported subcircuit: I_P, I_S at Q and at (V_g +1 V,
V_pk -50 V, V_sk -20 V) within 0.1 % of currents().

## Do not touch
Full models (Koren, Ayumi, others), class AB closed forms, transformer calculator, classic design colours.

## Test
check38.py, then ./ship.sh ALL GREEN; screenshots of the Connection tab; design critique.
