# Task 003: single-ended cathode drive, operating points and small signal
Do not start until docs/12-notation.md is marked APPROVED. Notation below follows it.

## Part A: notation and two small fixes (separate commit)
- Apply docs/12-notation.md to every displayed symbol: class AB card, manual (both languages), Spanish keys,
  two-port readout, docs. Saved-state keys (`S.tube.ab.Vs`, `Is`, `W`, `g`, `r`) and results stay unchanged.
- Sweep manual.js, ui.js and the other UI files for clashes missing from the table. Do not pick new symbols:
  list them in the result file.
- Add a check for the ultralinear tap at 0 %: screen wired to B+ (SE, PP), primary carries $i_p$ only.
- Analysis tab at 1450 px: preamp and driver tables must not clip the value column.

## Part B: cathode drive
Single-ended output tube, driven at its cathode by a drive winding. New driver choice with a selector:
common cathode (plate feeds the primary) or cathode follower (cathode feeds the primary).
- Interstage: ratio $n_i$ (primary : secondary), copper $R_{ip}$, $R_{is}$. No inductances, no frequency response.
- Output grid: fixed DC bias; AC feedback fraction $k_{fb}$ of the plate signal (ideal, default 0).
- Operating points solve both tubes with the copper drops; the output cathode current flows through $R_{is}$.
  Cathode follower: choose a simple bias arrangement that reaches a typed driver $I_q$, and state it.
- Small signal, with $R'_L=n_o^2R_L$:
  CC: $v_{th}=\mu_dv_i/n_i$, $R_{th}=(r_{pd}+R_{ip})/n_i^2+R_{is}$.
  CF: $v_{th}=\frac{\mu_d}{\mu_d+1}v_i/n_i$, $R_{th}=(\frac{r_{pd}}{\mu_d+1}+R_{ip})/n_i^2+R_{is}$.
  $A=\frac{(\mu_o+1)R'_L\,v_{th}/v_i}{R'_L(1+k_{fb}\mu_o)+r_{po}+(\mu_o+1)R_{th}}$,
  $Z_o=\frac{r_{po}+(\mu_o+1)R_{th}}{1+k_{fb}\mu_o}$, $Z_{in,k}=\frac{r_{po}+R'_L(1+k_{fb}\mu_o)}{\mu_o+1}$.
  Load on the driver: $R_{ip}+n_i^2(R_{is}+Z_{in,k})$.
- Readout, schematic, Spanish, manual (both), SPICE export. Large signal, THD and grid current are task 004/005:
  show no large-signal figures for this connection and say so.
- Default and test tubes: output 300B, driver ECC99, $n_i=2$; pick sensible operating points within ratings.

## Acceptance
Linear case $\mu_o=4$, $r_{po}=1$ k, $R'_L=2$ k, $\mu_d=20$, $r_{pd}=7$ k, $n_i=2$ (checked by nodal solve):
| driver | $R_{ip}/R_{is}$ | $k_{fb}$ | $A$ | $Z_o$ | $Z_{in,k}$ | driver load |
|---|---|---|---|---|---|---|
| CC | 0/0 | 0 | 8.5106 | 9750 | 600 | 2400 |
| CC | 0/0 | 0.1 | 7.9681 | 6964.3 | 760 | 3040 |
| CF | 0/0 | 0 | 1.3937 | 1416.7 | 600 | 2400 |
| CF | 0/0 | 0.1 | 1.1293 | 1011.9 | 760 | 3040 |
| CC | 400/100 | 0 | 7.8431 | 10750 | 600 | 3200 |
| CC | 400/100 | 0.1 | 7.3801 | 7678.6 | 760 | 3840 |
| CF | 400/100 | 0 | 1.0782 | 2416.7 | 600 | 3200 |
| CF | 400/100 | 0.1 | 0.9128 | 1726.2 | 760 | 3840 |
- New check39.py: table within 0.1 %; default 300B / ECC99 case, both drivers, DC points and $A$, $Z_o$
  against ngspice within 1 %.
- ./ship.sh ALL GREEN; classic designs unchanged; screenshots and design pass.

## Do not touch
Tube models, existing connections' results, classic designs.
