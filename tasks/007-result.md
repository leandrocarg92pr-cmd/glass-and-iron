# Task 007 result (cathode-driven output stage with a pentode or tetrode)
- Commits: 0bfa083 (records), 7ff8bc0 (engine), then UI/manual/checks, a load-order fix, test map. Not published. Triode and strap numbers unchanged.
- Against ngspice, EL34 (Ayumi), E_b 400 V, I_o 60 mA, R'_L 3500 Ω (check45):
  feed       A       Z_o kΩ   P_o W app/tran   THD % app/tran   i_g2 worst % of peak
  pent gnd   23.16   77.4     8.97 / 8.97      15.51 / 15.51    0.5
  pent cath  25.60   105      13.37 / 13.36    18.08 / 18.10    1.7
  UL 43 %    20.46   13.6     10.29 / 10.29    15.11 / 15.11    0.5
  wind gnd   22.52   25.5     9.77 / 9.77      15.53 / 15.53    0.5   (x 20 %, V_s 300 V)
  wind cath  24.31   23.6     13.96 / 13.93    17.69 / 17.73    2.1
  pent A2    30.11   52.0     32.74 / 32.77    25.66 / 25.66    1.0   (driver 60 mA, n_i 3)
- Deviations: a UL tap has no ground/cathode choice (it is a wire to the primary). I_o is the plate current with a screen feed, the whole current when strapped.
  New: "Rebuild the windings from this stage" button for pentode cathode drive (cathode drive had none, so applyWindings was unreachable).
- Fixed on the way: with the triode guard gone, a loading design keyed its balance record to the previous design's tube (false yellow on the 300B classic, caught by check43).
- Tests changed on purpose: check39 (pentode no longer refused), golden check23 (manual length); new check45, check46 (golden). Baseline fixtures: only the engine hash updated.
- `release.py full` on Linux: 58 passed, 1 failed (check24, #tRead 19 px lower than its golden; identical on 0bfa083, before this task). Run it on Windows before publishing.
- Clashes: none (x, V_s, i_g2, Z_o as before). Commits are authored "Claude" (a privacy plugin refused commands holding the e-mail).
