# Task 004 result
- Commits: 193713a (part 0), 6663854 (part A), and parts B/C (cathode-drive large signal, power drivers).
- Default (EL34T at 350 V, 40 mA, n_i 1.5, 150/40 Ω, s = −1; 300B Ayumi 400 V, 60 mA, 3.5 k): maximum 19.11 V pk,
  limited by driver cutoff (5 % of I_dq); P_o 8.71 W, THD 12.8 %, shares driver/output 25.3/74.7 %.
  Grid-driven compare: 10.64 W at 87.1 V pk. Not retuned.
- In the app the 300B preset is 300 V/75 mA: there the limit is the A1 onset at 17.38 V pk, P_o 7.27 W;
  cancelling I_dq 50 mA. "Driver current for the output swing" (I_ok/(n_i I_dq)): preset 1.25, red; default 1.0, yellow.
- Engine against both reference tables within tolerance; v̂_i → 0 matches kdrvSmall within 1 %.
  One reference row (el5k, mean i_p 72.7 mA) was not settled: a 4 s ngspice run gives 73.51; check42 uses 73.5.
- Part A: the 2V_q glitch was already fixed in 4e62256; SUBRE hardened for number-glued subscripts.
  New symbols were unused before (γ only in an abui.js comment).
- check42.py added (tables, small-signal limit, live ngspice incl. a pentode driver, UI); check39 updated
  to the large-signal table. release.py ALL GREEN (52 passed, 2099 s).
- Manual (en/es) rewritten for cathode drive; docs/08 and HANDOFF updated. Spanish scan of the new views clean.
- Not done: publishing the artifact, writing docs/08 to the project, copying to the Source folder (not asked here).
