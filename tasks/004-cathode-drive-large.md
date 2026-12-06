# Task 004: single-ended cathode drive, large signal
STATUS: draft until Leandro approves the symbol rows (docs/12-notation.md, "Proposed") and the choices marked (P).
Builds on task 003 (TUBE.kdrvSmall, kdrvQ, kdrvNetlist; check39.py).

## Part A: notation and one fix (separate commit)
- Apply the approved rows 14-22 of docs/12-notation.md to every displayed symbol (both languages, Spanish keys, docs).
  Saved-state and model keys (`ex`, `Vk`, `G0`, `K2`, `alpha`, `ws`) and all results stay unchanged.
- Before applying, check that the new symbols are unused; report any hit in the result file, do not pick another.
- Fix the `2V_q` subscript glitch.

## Part B: quasi-static large signal (resistive load, no inductances or capacitances)
Time samples over one cycle, v_i = v̂_i sin ωt on the driver grid. s = +1: drive winding as in the small-signal netlist;
s = -1: reversed (a selector; it is the sign of the interstage ratio, no new symbol on screen).
- Interstage ampere-turns: i_k + s n_i i_d = C (constant over the cycle). Secondary EMF e_s = s e_p / n_i.
- Driver CF: v_dk = e_p + R_ip i_d, plate at E_bd, grid at V_G + v_i.
  Driver CC: v_dp = E_bd - R_ip i_d - e_p, cathode at V_dk = R_k mean(i_d) (R_k fully bypassed), grid at v_i.
- Output: v_k = e_s + R_is i_k; v_op = E_bo - R'_L (i_p - mean(i_p));
  grid v_og = V_G,o + k_fb (v_op - mean(v_op)); i_k = i_p + I_g.
- Constants C, mean(i_p) (and V_dk for CC) follow from mean(e_p) = 0, self-consistent mean(i_p), V_dk = R_k mean(i_d).
- Suggested solve: per sample, bisection on e_p with the driver current solved inside; outer iteration on the constants.
- Grid current (roadmap, stage 1): A2 only for Ayumi models, I_g = K_g v_g^1.5 (1.2 v_g/(v_p+v_g) + 0.4) for v_g > 0;
  expose it from currents() without changing any existing result. Label "from model file" or "assumed (K_g = C/2)".
  Other models: stop at the output grid-current onset.
- Driver grid current is not modelled: stop at driver grid onset.

## Maximum drive (P)
v̂_i,max = smallest drive that reaches: driver grid-to-cathode 0 V; driver minimum current 5 % of I_dq ("driver cutoff");
output grid onset (non-Ayumi, or A2 not allowed). A checkbox "Allow A2" (Ayumi only, default off) removes the last one.
Maximum and level sliders as in the tube stage. State on screen which limit binds.

## Show
P_o (mean(v_op,ac²)/R'_L), fundamental, THD and H2, H3; driver and output current min / mean / max; V_g,o maximum;
class A1 / A2; peak grid current and drive-winding power when in A2; drive needed; plate dissipation of both tubes;
voltage extremes of both tubes against ratings (diagnostic codes via grade()/bandText()).
Plate plot with both loci; waveforms of v_op, i_d, i_k, I_g. Manual (both), Spanish, schematic note removed.
SPICE button: add a transient netlist (as tasks/004-ref.py: L 100 H, C 100 µF, 700 ms, last 10 ms).

## Acceptance (python3 tasks/004-ref.py, ngspice, 1 kHz)
Defaults of task 003 (E_bd 250 V, I_dq 10 mA, n_i 2, R_ip 400, R_is 50, k_fb 0; output 400 V, 60 mA, R'_L 3.5 k).
A2 case: Ayumi 300B, CF, E_bd 300 V, 12 mA, n_i 4; output 300 V, 70 mA, R'_L 7 k (test only: beyond ECC99 voltage
rating and an unrealistic grid swing).
| output model, driver | s | v̂_i V | P_o W | fund V | THD % | mean i_d mA | mean i_p mA |
|---|---|---|---|---|---|---|---|
| 300B Koren, CC | +1 | 4 | 0.747 | 71.79 | 12.27 | 10.42 | 60.9 |
| 300B Koren, CC | -1 | 4 | 0.755 | 72.07 | 13.12 | 10.42 | 60.9 |
| 300B Koren, CF | +1 | 40 | 0.552 | 62.15 | 0.50 | 10.56 | 60.6 |
| 300B Koren, CF | -1 | 40 | 0.553 | 62.22 | 1.74 | 10.60 | 60.7 |
| 300B Ayumi, CF | +1 | 40 | 0.537 | 61.28 | 0.49 | 10.54 | 60.5 |
| 300B Ayumi, A2 case | +1 | 260 | 4.849 | 260.52 | 1.25 | 13.31 | 74.6 |
| 300B Ayumi, A2 case | +1 | 290 | 6.030 | 290.50 | 1.28 | 13.68 | 75.6 |
A2 case at 290 V: highest V_g,o = +5.9 V.
Tolerances: small signal within 1 %, P_o within 5 % (agreed); (P) fundamental 2 %, mean currents 1 %,
THD within 10 % of the value or 0.2 points, whichever is larger.
- New check42.py: the table against the engine and against ngspice run live; v̂_i -> 0 reproduces kdrvSmall within 1 %.
- ./ship.sh ALL GREEN; classic designs unchanged; screenshots en/es and design pass.

## Finding to show in the app and manual
The driver must supply the output cathode current divided by n_i: I_dq > Î_k / n_i. With the defaults the ECC99
cuts off near v̂_i = 6 V (CC) or 60 V (CF) at about 1.2-1.4 W, with the 300B grid still some 60 V below zero.
Add a diagnostic for it. (P) Defaults unchanged in this task.

## Do not touch
Tube models' existing outputs, other connections' results, classic designs, interstage magnetics (next task).
