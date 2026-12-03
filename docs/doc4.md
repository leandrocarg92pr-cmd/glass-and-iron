# Chapter 4: Design hierarchy (output and power transformers)

Order of decisions, each level using only what is fixed above it:

1. **Specification**: output power P, load Z_aa (or Z_a), source resistance R_src (from the tube stage, plate to plate), DC per tube, lowest full-power frequency f_pw, low −3 dB target f_L, rating (guitar or continuous sine).
2. **Core material** (chosen in the specification): sets J_s, μ, loss, density and the user-set usable flux B_lim (presets: GO strip 1.7, GO EI 1.6, M19 and M800 1.45, 50 % Ni 1.2, 80 % Ni 0.6 T). Flux targets are percentages of B_lim: B_ac at the lowest full-power frequency (OPT defaults 34 % SE, 62 % PP) and peak B_dc + B_ac (94 %). Switching material therefore keeps the same margin to its own limit; the tesla values are shown beside the fields and in the hierarchy. Older designs are migrated by dividing their tesla limits by B_lim.
3. **Primary turns** = the larger of two rules:
   - Flux rule: N_B = k_f √2 V_p / (2π f_pw A_c B_ac), V_p = √(P Z_aa), k_f = π/2 for the guitar rating, 1 for sine.
   - f_L rule: L_req = R_par / (2π f_L), R_par = R_src Z_aa / (R_src + Z_aa); N_L solves L(N) = L_req by bisection, with L(N) = N² / (l_c/(μ0 μ_Δ A_c) + l_g/(μ0 F_f A_c)), μ_Δ at the response test level, and the gap re-chosen for each N (Auto: largest L with B_dc + B_ac ≤ B_max).
   - Crossover: the f_L rule binds only if f_pw > f_pw·N_B/N_L, or if B_ac > B_ac·N_B/N_L.
4. **Core size**: two buttons, "Find the lightest core" and "Find the smallest core", share one search with the comparison: every ticked material × standard EI size × stack (the comparison's stack list plus the user's S/a) or toroid size, each designed as specified (hierarchy turns at f_pw, flux at the set % of that material's B_lim), kept if fill, peak flux and ΔT pass, then the minimum core + copper weight or the minimum outside volume is applied. Outside volume: EI (2a + 2w)(h + a)(S + 2·build); toroid ⌀(OD + 2·build·ID/OD) × (HT + 2·build). The earlier single button tried only S = 1.25 a, which is why it could disagree with the table (e.g. 50 W PP: EI-105 × 43.8, 2.76 kg, against EI-105 × 35, 2.35 kg).
5. **Gap**: none, manual, or Auto (Hanna-type scan).
6. **Wire**: d = √(4 I_rms/(π J n_strands)), I_rms = √(duty·I_ac² + I_dc²) per turn (parallel sections share the current), rounded up to 0.01 mm; J default 2.5 A/mm².

## Key finding
With the flux rule binding, L_p and f_L are a by-product. Since N A_c is fixed by the flux rule, L ∝ μ (N A_c)²/(A_c l_c): with an ungapped grain-oriented core this gives hundreds of henries and f_L ≈ 1–2 Hz (EL34 PP UL example: N_B = 2864, N_L = 686 for 10 Hz, L_p ≈ 430 H). The trade that reduces turns (and copper loss, leakage, capacitance) is f_pw or B_ac, not L_p. Single-ended gapped designs sit near the crossover (example: N_B = 1668 vs N_L = 1510 for 15 Hz; the f_L rule binds above f_pw ≈ 33 Hz).

## UI conventions
- Grid drive is V_gk peak per grid (grid to ground when a cathode winding is used), so it compares directly with the bias; with c = 0, onset = |V_bias|.
- The design point uses full power at the grid-current onset, independent of the drive slider.

## Rating: guitar power (default for output transformers)
A guitar amp, especially a rhythm (2nd guitar) rock amp, spends long stretches in clipping. The rated condition is the output stage driven past clipping, v = clip(a·sin θ, ±1) with the rated sine's peak, a = 10^(dB/20). Selectable depth: 6 dB (edge of breakup), 12 dB (crunch), 20 dB (high gain), or the square-wave limit (default).
Factors relative to that sine, computed numerically:
- Flux: k_f = mean|v| / (2/π) → flux rule N_B = k_f·√2 V_p/(ω A_c B_ac).
- Current: k_I = √(2·mean v²); output k_I²·P.
- Core loss at equal peak flux (iGSE): eddy × mean v²/(k_f²/2), excess × mean|v|^1.5/(k_f^1.5·mean|sin|^1.5), hysteresis per cycle unchanged.

| Depth | k_f | k_I | Output | Eddy | Excess |
|---|---|---|---|---|---|
| 6 dB | 1.314 | 1.250 | 1.56 P | 0.904 | 0.958 |
| 12 dB | 1.445 | 1.336 | 1.79 P | 0.856 | 0.935 |
| 20 dB | 1.521 | 1.384 | 1.92 P | 0.828 | 0.922 |
| Square | π/2 | √2 | 2 P | 0.811 | 0.913 |

(The first version used 0.885 for the square-wave excess factor; the correct value with mean|sin|^1.5 = 0.5564 is 0.913.)
- Heating: P_avg = duty·(P_full-overdrive − P_cu,DC) + P_cu,DC. Duty (%) is user-set, default 100 %.
- Wire: I = √(duty·I_ac² + I_dc²).
- Defaults: f_pw = 65 Hz (drop C; standard E2 is 82 Hz, drop D 73 Hz, 7-string B 62 Hz), f_L target 35 Hz.
- "Continuous sine" restores the classic rules (default SE design: N_B 1209 → 770).

## Core and material comparison (weight against bass)
For each ticked material × standard EI size × stack (1, 1.25, 1.5, 2 × a) or toroid OD, the turns are raised to the most the window holds (fill limit; bisection on quick window-only evaluations), then reduced if ΔT exceeds its limit. The lowest full-power frequency then comes from iterating f on full evaluations: f ← f·B_ac(f)/B_allow, with B_allow = B_ac,lim for an auto gap (the gap re-opens to keep B_dc + B_ac ≤ B_max) and min(B_ac,lim, B_max − B_dc) for no gap or a fixed gap. Each material's flux limits are the same percentages of its own B_lim. Chart: one Pareto line per material (weight vs f_min); table (Use button first): overall best for each weight or outside volume (switchable) with material, limits, B_dc, weight, volume, losses, efficiency at full power, L_p and THD at 0.1 W / 1 W; the lightest and smallest picks are marked and always listed. "Use" applies material, limits, core and stack, and raises f_pw if needed.

Material findings:
- **Ungapped push-pull with DC imbalance**: B_dc ≈ μ N ΔI/l_c, so high-μ nickel saturates on a few mA of imbalance and gets worse with more turns. 80 % Ni: no size fits at 5 % imbalance of 50 mA; 50 % Ni only small cores, at kHz. GO beats M19/M800 by its higher J_s (more B_ac per turn).
- **Low-level distortion** (THD columns at 0.1 W and 1 W, at the specified full-power frequency, into R_src ∥ Z_aa; "saturates" when B_dc + B_ac exceeds the peak limit): at low flux the magnetizing current is set by the initial permeability (the flat foot of the B–H curve) and Rayleigh hysteresis, so small ungapped PP cores can show more THD at 0.1 W than at 1 W (default 30 W PP, GO EI-66: 2.7 % at 0.1 W, 1.2 % at 1 W), and materials with high μ_i rank better at low level than their weight ranking suggests.
- **Gapped single-ended**: the gap dominates the reluctance, so μ barely matters; J_s decides. GO EI gives the lightest core for each frequency; M19/M800 and 50 % Ni need about 15–20 % more weight, and 80 % Ni about twice as much.

50 W PP, Z_aa 3.4 kΩ, GO EI, B_ac 1.0 T, square-wave guitar rating, J 2.5 A/mm², fill 85 %:
| Core × stack | Weight | Full power down to | Turns | f_L |
|---|---|---|---|---|
| EI-96 × 32 | 1.75 kg | 104 Hz | 1441 | ≈3.5 Hz |
| EI-96 × 40 | 2.14 kg | 83 Hz | 1441 | ≈2.8 Hz |
| EI-105 × 35 | 2.38 kg | 59 Hz | 2123 | ≈1.8 Hz |
| EI-114 × 38 | 3.05 kg | 43 Hz | 2479 | ≈1.3 Hz |

f_L never constrains an ungapped PP guitar OT; window fill (with flux-limited turns) sets the size, and ΔT stays ≈ 16–20 °C. Reference: the classic Marshall 50 W OT (TAD M50A replica) is EI-96 with a 1 17/32" (39 mm) stack, 80 × 96 × 85 mm, Z_aa 3.6 kΩ — the same size class.

## UI
- Speaker load: selectable (2/4/8/16 Ω) in the Electrical card; it sets the first output winding to Z.
- Design criteria cards are stacked full width (no side-by-side), with the electrical fields in a responsive grid.

## Amplifier project: topology, OPT and PT together
- Order: output topology (single-ended / push-pull) first, then the output transformer or the power transformer. The header toggles are ordered that way and the topology is shared by both designs; switching between OPT and PT keeps the topology, and each design keeps its own core type (EI / toroid) and all its settings. Every case (OPT-SE/PP × EI/TOR, PT × EI/TOR) is stored separately and persists across reloads.
- Power stage → power transformer (PT option "Set the windings from the power stage", default on): from the OPT design's tube stage at full drive, n tubes (2 PP, 1 SE):
  - DC: I_dc = n·⟨I_p + I_g2⟩ at full drive + other B+ current (preamp, driver, bias; default 10 mA).
  - HV: V_ac = (B+ + rectifier drop)/(√2·0.92) (capacitor input, ≈8 % sag/ripple allowance); centre-tapped rectifiers get a V_ac-0-V_ac winding. AC rating I_ac = k·I_dc, k = 1.2 per half (CT full wave), 1.8 (bridge).
  - Rectifiers: solid-state CT (1 V), solid-state bridge (2 V), GZ34/5AR4 (17 V, 5 V 1.9 A heater), 5U4GB (45 V, 5 V 3 A).
  - Heaters: output tubes' heater (EL34 6.3 V 1.5 A, 6L6GC 0.9 A, KT88/6550 1.6 A; 300B 5 V 1.2 A and 2A3 2.5 V 2.5 A on a separate F winding) plus other 6.3 V load (preamp tubes, default 0.9 A); rectifier heater added or removed with the rectifier.
  - Example: 2 × EL34 PP at 450 V → 203 mA at full drive (101 mA idle) + 10 mA → 347-0-347 V at 256 mA rms (SS CT), 6.3 V 3.9 A.

## Applying a core or material
"Find the lightest / smallest core" and the comparison's "Use" set material, flux limits and core, then recompute everything downstream. The analysis sliders (B–H, magnetizing current, distortion) follow the design's full-power frequency when it changes. The comparison stays valid when only what it sweeps changes (core, material, flux limits, full-power frequency); any other input marks it for a rerun.

## Performance notes
- Jiles–Atherton integrator uses a tabulated M_an(H), dM_an/dH per material (log-H grid, 3400 points).
- The amplitude-dependent k is calibrated on sine nodes (1/16 decade in B_a, 0.02 T in B_dc), cached, and interpolated in log; one JA run per waveform.
- solveBdc solves directly in H (one B(H) per step, no nested inversion): about 50× fewer material-curve evaluations; full design time halved.
- UI: slider input coalesced to one redraw per animation frame; THD-vs-frequency curve and the "magnetizing = load" frequency memoized per drive.
