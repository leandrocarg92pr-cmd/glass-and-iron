# Task 005 result
- Commits: 71a6563 (part 0, records), then parts A-D in one commit (engine, Driver-tab card, defaults, classic, manual, check43).
- Acceptance numbers that differ from the brief (all others within tolerance; check43.py lists every value):
  `pushed` I_dq 37.83 mA (brief 37.6); `kdrvBalance` finds v_max again at the balanced I_dq (up to 3 rounds), not the
  starting design's: with the starting v_max (23.62 V) theta 1 gives 39.66 mA, with it found again 39.41 (brief 39.4).
  Table 1 at alpha 0: maximum drive 22.73 V (brief range 23.0-23.6). 6550AT + 6L6T flattened: residual 0.39 mA (alpha 0.001).
- `clean`: I_dq 35.62 mA (max |Δ| 7.2 mA, rms 3.3). Minimax 37.16, uniform 36.51, theta 0.707 37.18, Koren minimax 36.95.
- ngspice (live, zener netlist): 10.857 / 2.662 W, THD 9.51 / 4.46 %, Δ 0.26 / 0.15 mA against the engine 0.00 / 0.07.
- Symbol clashes (rows 24-27 proposed in docs/12-notation.md, not approved): α (class AB drive level, Steinmetz);
  R_s (secondary copper in the manual and SPICE card, source resistance in the f_L figure of merit); V_z (output-stage
  zener bias, same meaning). Δ, θ, V_k0: no clash (Δ only as a prefix: ΔT, μ_Δ).
- Classic "300B cathode drive, about 11 W": only blue, green and info. Its own OPT needed a 50 × 75 mm EI, J 1.2 A/mm²,
  f_L target 5 Hz and a 47 kΩ grid leak (template values gave red magnetizing current, yellow insertion loss, red grid leak).
- check42.py: two UI assertions changed (new defaults; Set I_dq is now the minimax balance); its engine tables untouched.
- Choices: Set I_dq balances at the design's current α (α = 1 for self-bias); ghosts use I_ok/n_i and one n_i-slope step.
- `python release.py`: 53 passed, 0 failed, ALL GREEN (2615 s, Windows). Screenshots looked at (en/es, flat and minimax, zener).
- Not done: publishing, docs/08 to the project, copy to the Source folder (not asked).
