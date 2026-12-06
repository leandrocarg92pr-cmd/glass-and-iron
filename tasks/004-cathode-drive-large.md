# Task 004: single-ended cathode drive, large signal, power-tube drivers
STATUS: ready. Symbol rows 14-23, maximum-drive rule and tolerances approved by the owner, 2026-12-05.
Purpose: the driver is in series with the output current, so it adds power to the load, and it takes the output stage
into A2 more easily than a grid-coupled driver (a heavier load on the driver, but less so). Drivers are therefore
power tubes too. Source: the "Analysis topologies" notes (power-assisted output stage, A1/A2 compliance).
Builds on task 003 (TUBE.kdrvSmall, kdrvQ, kdrvNetlist; check39.py).

## Part 0: records (separate commit)
- docs/12-notation.md: move the "Proposed" rows 14-23 into the approved table, delete that heading, and note that
  they are applied by this task.
- docs/11-roadmap.md, under "Then": add "Cathode drive with a pentode or ultralinear output stage (screen winding)".
- HANDOFF.md: task 004 brief ready; rows 14-23 approved.
- Replace tasks/004-cathode-drive-large.md with this file; tasks/004-ref.py with the newer copy sent with it
  (it must contain cases named pwr_el34, pwr_6l6, def_3500, def_5000).

## Part A: notation and one fix (separate commit)
- Apply rows 14-22 of docs/12-notation.md to every displayed symbol (both languages, Spanish keys, docs).
  Saved-state and model keys (`ex`, `Vk`, `G0`, `K2`, `alpha`, `ws`) and all results stay unchanged.
- Before applying, check that the new symbols are unused; report any hit in the result file, do not pick another.
- Fix the `2V_q` subscript glitch.

## Part B: power-tube drivers and drive-winding sense
- Cathode-drive driver selector: every library triode and pentode, grouped "small signal" / "power". Pentodes are
  triode-connected (screen on the plate): use the ipO law and tie the pins in the netlist (ipT gives zero for a
  pentode). Pentode-connected drivers are not in this task.
- Default driver for new designs: "EL34T (Ayumi)", E_bd 350 V, I_dq 40 mA, n_i 1.5, R_ip 150, R_is 40
  (n_i I_dq = I_ok). Saved designs keep theirs.
- Driver ratings (plate dissipation, voltage, average and peak cathode current) graded as for the output tube.
- Drive-winding sense s (selector "cancels DC" / "adds DC"), default s = -1, cancels. Task 003's netlist is s = +1:
  both DC currents enter the dots, so they add. Small-signal magnitudes do not change. Make netlist and schematic
  dots follow s.
- Interstage DC readout: n_i mean(i_d) - mean(i_p + I_g) for s = -1 (sum for s = +1), at idle and at drive, with
  "I_dq that cancels at idle: I_ok / n_i" and a button that sets it.

## Part C: quasi-static large signal (resistive load, no inductances or capacitances)
Time samples over one cycle, v_i = v̂_i sin ωt on the driver grid. s is the sign of the interstage ratio
(no symbol on screen).
- Interstage ampere-turns: i_k + s n_i i_d = C (constant over the cycle). Secondary EMF e_s = s e_p / n_i.
- Driver CF: v_dk = e_p + R_ip i_d, plate at E_bd, grid at V_G + v_i.
  Driver CC: v_dp = E_bd - R_ip i_d - e_p, cathode at V_dk = R_k mean(i_d) (R_k fully bypassed), grid at v_i.
- Output: v_k = e_s + R_is i_k; v_op = E_bo - R'_L (i_p - mean(i_p)); grid v_og = V_G,o + k_fb (v_op - mean(v_op));
  i_k = i_p + I_g.
- Constants C, mean(i_p) (and V_dk for CC) follow from mean(e_p) = 0, self-consistent mean(i_p), V_dk = R_k mean(i_d).
- Suggested solve: per sample, bisection on e_p with the driver current solved inside; outer iteration on the constants.
- Grid current (roadmap, stage 1): A2 only for Ayumi models, I_g = K_g v_g^1.5 (1.2 v_g/(v_p+v_g) + 0.4) for v_g > 0;
  expose it from currents() without changing any existing result. Label "from model file" or "assumed (K_g = C/2)".
  Other models: stop at the output grid-current onset.
- Driver grid current is not modelled: stop at driver grid onset.

## Maximum drive
v̂_i,max = smallest drive that reaches: driver grid-to-cathode 0 V; driver minimum current 5 % of I_dq
("driver cutoff"); output grid onset (non-Ayumi, or A2 not allowed). A checkbox "Allow A2" (Ayumi only, default off)
removes the last one. Maximum and level sliders as in the tube stage. State on screen which limit binds.

## Power budget (notes: compliance)
- Driver share and output-tube share of P_o: -mean(v_k,ac i_ac)/P_o and -mean(v_pk,ac i_ac)/P_o, i = plate current,
  ac = mean removed; they sum to 1; at small drive the output tube's share is s_o (k_fb = 0).
- With A2 allowed: P_o, peak current and voltage swing at the A1 limit and at maximum, and the percentage gain
  (words and percentages, no new symbols). Plate plot: A1 and A2 parts of the locus distinguished.
- Compare line: same output tube, load and bias, grid driven at its own A1 onset.

## Show
P_o (mean(v_op,ac²)/R'_L), fundamental, THD and H2, H3; driver and output current min / mean / max; highest V_g,o;
class A1 / A2; peak grid current and drive-winding power in A2; drive needed; plate dissipation of both tubes;
voltage extremes of both tubes against ratings (diagnostic codes via grade()/bandText()).
Plate plot with both loci; waveforms of v_op, i_d, i_k, I_g. Manual (both), Spanish; remove the "small signal only"
note. SPICE button: add a transient netlist (as tasks/004-ref.py: L 100 H, C 100 µF, 700 ms, last 10 ms).
Driver-cutoff diagnostic: the driver supplies the output cathode current divided by n_i (I_dq > peak swing / n_i).
Note: with the new default the 300B grid reaches 0 V only as the EL34 cuts off, so the 5 % limit binds first.
Report in the result file the maximum drive and P_o it gives; do not retune the default without asking.

## Acceptance (python3 tasks/004-ref.py, ngspice, 1 kHz)
Small drivers: task 003 values (ECC99, E_bd 250 V, I_dq 10 mA, n_i 2, R_ip 400, R_is 50, k_fb 0; output 400 V, 60 mA,
R'_L 3.5 k). A2 case: Ayumi 300B, CF, E_bd 300 V, 12 mA, n_i 4; output 300 V, 70 mA, R'_L 7 k (solver test only:
beyond the ECC99 voltage rating, unrealistic grid swing).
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

Power drivers: output Ayumi 300B 400 V, 60 mA, k_fb 0; common cathode; R_ip 150, R_is 40.
| driver (Ayumi) | E_bd V, I_dq mA, n_i | R'_L | s | v̂_i V | P_o W | fund V | THD % | mean i_d mA | mean i_p mA | highest V_g,o V |
|---|---|---|---|---|---|---|---|---|---|---|
| EL34T | 350, 40, 1.5 | 3.5 k | -1 | 18 | 7.808 | 232.19 | 11.73 | 41.94 | 68.2 | -23.5 |
| EL34T | 350, 40, 1.5 | 3.5 k | -1 | 25.1 | 13.614 | 302.53 | 20.29 | 44.41 | 74.4 | -0.2 |
| EL34T | 350, 40, 1.5 | 3.5 k | +1 | 25.1 | 12.358 | 290.65 | 15.46 | 44.27 | 84.6 | -27.7 |
| EL34T | 350, 40, 1.5 | 5 k | -1 | 25.1 | 14.753 | 380.35 | 14.03 | 43.28 | 72.7 | +10.6 |
| EL34T | 300, 30, 2 | 3.5 k | -1 | 21.9 | 9.305 | 253.19 | 12.64 | 32.08 | 70.3 | -17.1 |
| 6L6T | 300, 30, 2 | 3.5 k | -1 | 24.6 | 5.922 | 201.66 | 13.87 | 32.28 | 66.3 | -29.6 |
v̂_i 25.1 V takes the driver to cutoff (beyond the 5 % limit): it tests the solver, it is not a usable maximum.

Tolerances: small signal within 1 %, P_o within 5 %, fundamental 2 %, mean currents 1 %, THD within 10 % of the value
or 0.2 points, whichever is larger.
- New check42.py: the tables against the engine and against ngspice run live; v̂_i -> 0 reproduces kdrvSmall within 1 %.
- ./ship.sh ALL GREEN; classic designs unchanged; screenshots en/es and design pass.

## Do not touch
Tube models' existing outputs, other connections' results, classic designs, interstage magnetics (next task), pentode
or ultralinear output stage with cathode drive (later task).
