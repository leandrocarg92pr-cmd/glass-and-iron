# Chapter 3: Tube stage, load lines and winding feedback

## Tube models (Koren)
Pentode / beam tetrode (electrode voltages to cathode):
E1 = (V_g2k/k_P) ln(1 + exp(k_P (1/μ + V_g1k/V_g2k)))
I_p = 2 E1^γ / k_G1 · atan(V_pk/k_VB),   I_g2 = (V_g1k + V_g2k/μ)^γ / k_G2
Triode: E1 = (V_pk/k_P) ln(1 + exp(k_P (1/μ + V_g1k/√(k_VB + V_pk²)))), I_p = 2 E1^γ / k_G1.
Presets (Koren's published table; verify against datasheet curves): EL34 11/1.35/650/4200/60/24, 6L6GC 8.7/1.35/1460/4500/48/12, KT88 8.8/1.35/730/4200/32/16, 6550 7.9/1.35/890/4200/60/24, 300B 3.95/1.4/1550/–/65/300, 2A3 4.2/1.4/1500/–/60/300 (μ/x/k_G1/k_G2/k_P/k_VB). Heaters: EL34 6.3 V 1.5 A, 6L6GC 6.3 V 0.9 A, KT88 and 6550 6.3 V 1.6 A, 300B 5 V 1.2 A, 2A3 2.5 V 2.5 A.
Known limits: soft remote cutoff (k_P sets sharpness), screen current independent of V_p (screen dissipation near the knee underestimated).

## Linear tube model (toggle "Tube model: Full / Linear")
i_p = g_m·(v_g1k − V_co + (v_g2k − V_g2,ref)/μ_s) + v_pk/r_p, clamped to 0 ≤ i_p ≤ v_pk/R_knee; I_g2 = k_2·i_p (pentodes). Triodes drop the screen term.
- Two equivalent circuits between plate and cathode: voltage source μ·v_gk in series with r_p (Thévenin), or current source g_m·v_gk in parallel with r_p (Norton); μ = g_m r_p. The form only changes which pair is typed (μ, r_p or g_m, r_p).
- Knee line through the origin (pentodes; optional for triodes, 0 = none) models the low-voltage V_g1k = 0 curve and cuts the grid lines short: R_knee = V_sat / I_p(0, V_sat), V_sat where the full V_g1k = 0 curve reaches 90 % of its current at the idle plate voltage.
- Extraction from the full model at Q (plain connection, idle): r_p = 1/∂I_p/∂V_p, μ_s = g_m,tangent/(∂I_p/∂V_g2), k_2 = I_g2/I_p, V_co so the model passes through Q.
  - Small signal (tangent): g_m = ∂I_p/∂V_g1 at Q.
  - Large signal (secant, default): g_m chosen so the V_g1k = 0 line hits the full model's peak current at its lowest plate voltage at full drive.
- "Re-extract when the operating point moves" (default) keeps the linearization at Q; typing a value switches it off.

Check (PP, 430 V, 50 mA, Z_aa 6.6 kΩ, full drive), output power full / linear-secant / linear-tangent: EL34 UL 49.9 / 51.0 / 33.2 W; KT88 UL 54.9 / 54.9 / 30.5 W; 300B (400 V, 60 mA, 5 kΩ) 25.3 / 27.2 / 23.2 W. The tangent model under-predicts class-AB power because g_m rises with current; the secant reads a lower small-signal source R (its g_m is a large-signal average).

## Digitizing a datasheet plot (app tab "Interpolation lab")
- Image calibration: two clicked points with typed (V, mA) values define a per-axis affine map; the view axes are set to the image's data extent so the scan fills the plot without distortion.
- Plot types: plate curves (I vs V_p, each trace at fixed V_g1k) or transfer curves (I vs V_g1k, each trace at fixed V_p). Each trace also carries its own V_g2k (or "P" = screen tied to plate, i.e. triode-connected), so families at V_g1k = 0 with different screen voltages are just traces with different V_g2k.
- Current per trace: I_p, I_g2, or I_p + I_g2 (triode-connected curves).
- Each trace has a fixed number of draggable points, initially placed on the current model's curve; the trace is drawn by monotone cubic (Fritsch–Carlson) interpolation.
- Koren fit: minimize Σ ((I_model − I_data)/I_scale,q)² over all points, I_scale,q = largest current of that quantity. Parameters μ, x, k_G1, k_P, k_VB (+ k_G2 when screen or triode-connected traces exist), optimized in log space by Nelder–Mead with 3 starts (current model, generic, perturbed) and refinements; penalty keeps 1 ≤ x ≤ 2.2.
- Check on synthetic data: KT88 curves digitized by dragging points (5 traces × 7 points) recovered μ 8.8, x 1.35, k_G1 730, k_P 32, k_VB 16 exactly; with 1 % noise EL34 parameters came back within a few % (k_G1 and x trade off).
- Identifiability: with one screen voltage, μ, k_G1 and k_P partly trade off; add a trace at a second V_g2k or triode-connected curves to pin μ.
- Data-derived small signal at (V_p0, V_g0): from plate traces, transfer points I_k = trace_k(V_p0) give g_m by interpolating across V_g1k; 1/r_p = interpolated ∂trace/∂V_p; μ = g_m r_p. Compared with the model's numerical derivatives. The transfer chart shows the points read from the traces against the model at 0.6, 1, 1.4 × V_p0.

## Interpolation lab: model families
The same digitized points (V_g1k, V_g2k, V_p, quantity, I) can be fitted by any family; "Compare all models" fits all six and lists parameters, RMS and worst-point error (current, mA).
- **Koren**: as above (5 parameters, +k_G2 with screen data).
- **Power law**: I = K (v_g1 + v_x/μ + V_0)^γ, v_x = v_p (triode) or v_g2 (pentode); pentodes × (1 − e^(−v_p/V_sat))(1 + λ v_p), I_g2 = (v_g1 + v_g2/μ)^γ / k_G2. Nelder–Mead on (ln K, ln μ, γ, V_0[, ln V_sat, λ]), 3 starts, penalty 1 ≤ γ ≤ 2.5.
- **Polynomial surface, degree d = 2, 3, 4**: control u = v_g1 + (v_g2 − V_g2,ref)/μ_s (V_g2,ref = most common traced screen voltage, μ_s from the start model), w = √(v_p/V_s) for pentodes (follows the knee) or v_p/V_s for triodes. Fit y = I^(2/3) = Σ_{i+j≤d} c_ij ũ^i w^j (ũ normalized), so the 3/2 law is low order; I = max(0, y)^(3/2). Iteratively reweighted least squares (3 passes, weight 1.5·ŷ^(1/2)) so the residual is in current, not in I^(2/3). Zero below u_cut = u_min − ¼ u-span. I_g2 = k_2 I_p, k_2 from screen points.
- **Interpolated table**: plate traces at one screen voltage; monotone cubic along each trace (with (0, 0) added), then monotone cubic across V_g1k; zero below the lowest trace minus one trace step; other screen voltages shifted by μ_s. Exact on the points, no extrapolation.
- μ for families without one (polynomial, table) is estimated at (V_p0, V_g0) as g_m/g_x (g_x = ∂I/∂v_p for triodes, ∂I/∂v_g2 for pentodes); it sets the grid steps and cutoff of the plate plot only.
- Check (EL34 synthetic, 6 traces × 8 points to 600 V, RMS / worst mA): Koren 0 / 0, power law 2.5 / 7.3, poly2 12.7 / 48, poly3 5.4 / 17.7, poly4 1.9 / 6.5, table 0 / 0. Polynomials miss mostly near the knee and cutoff, so trace those regions.
- "Use the fitted model" keeps the plate/screen ratings and heater of the tube in use. All families run in the load-line simulation, the linear extraction and the power-stage → PT link.

## Tube library and sessions
- A library entry is {kind "txdesign-tube", name, notes, family, base (triode/pentode), model (with Pa, Pg2, Vh, Ih), and, for lab fits, the traces, calibration and plot image}. Library tubes appear in the tube selector ("Your library"); "Open in lab" restores the traces for refitting.
- Installed desktop app with full access: one file per tube, `name.tube.json`, in the library folder (default ~/Documents/Transformer Designer/Tube library); delete moves it to the Trash. Browser: kept in the browser's storage, moved with Export / Import (.tube.json, or tube-library.json for all).
- A session {kind "txdesign-session", stores (every OPT/PT case), key, proj (topology and cores), settings, plot images} is saved as `name.txsession.json` to the sessions folder (default ~/Documents/Transformer Designer/Sessions) in the desktop app, or downloaded in a browser, and reopened from the folder list or with "Open session file". Folders are set in Settings → Files & folders.

## Drive: maximum and level
- Two sliders. **Maximum drive** V_max (peak, per grid; grid to ground with a cathode winding) is the full-drive design point. **Drive level** runs from 0 to V_max. `TUBE.run` takes `vpk` (level) and `vfull` (maximum) and simulates both; with no `vfull` it uses the grid-current onset (the earlier behaviour).
- Everything downstream uses the maximum: output power and class fed to the transformer (P1max, condMax), winding currents for "Apply windings", the power-stage → PT link, and the tube checks in Diagnostics (plate dissipation, A2 warning). The large-signal tables show both columns ("This drive", "Maximum"); the plate plot shows the level locus solid and the maximum locus dashed.
- **Grid-current onset** V_on: the drive peak at which the instantaneous V_g1k first reaches 0 V, i.e. V_on = |V_bias| with no cathode winding (with one, the winding's feedback voltage is included by the simulation). Beyond it the grid conducts (class A2): the driver is loaded and an RC-coupled grid charges and blocks. The model ignores grid current, so drive past the onset is shown in dB relative to V_on and warned about. It is a physical reference marked on the maximum slider; "Hold maximum at grid-current onset" pins V_max to it and makes it follow the operating point.

## Screen feed
Selector "Screen feed" in the tube stage. With plate swing v (down from B+) per half primary, the screen sees V_g2 = V_s − x·v and its current adds x·I_g2 to the MMF, whatever the source of x:
| mode | x | V_s | windings built by "Rebuild the windings" |
|---|---|---|---|
| Fixed screen supply (pentode) | 0 | own supply, or = B+ | Pa, Pb |
| Ultralinear tap | tap fraction from B+ | = B+ (the tap is at B+ DC) | Pa, Sa, Sb, Pb (primary split at the tap) |
| Separate screen winding | k = N_g2/N_half-primary, 0–150 % | own supply V_s | Pa, Pb plus G2a, G2b (ratio k/2 of the total primary in PP), carrying I_g2 AC and DC |
| Triode-connected | 1 | = B+ | Pa, Pb |
The separate winding decouples screen supply from B+ (lower V_s for screen dissipation, k free of the tap position). Example, EL34 PP 430 V, 50 mA, 6.6 kΩ at the onset: UL 43 % 49.9 W, 3.1 % THD; separate winding k 43 %, V_s 365 V 38.2 W, 0.84 %; pentode 69.7 W, 17 %; triode 20 W, 1.8 %.
The plot follows the mode: "This connection" curves use V_g2 = V_s − x·v (V_g1 to ground, cathode winding included); the faint background family is at the screen supply V_s; the legend names the feed. For the power transformer link the screen current is still lumped with the B+ current (a separate screen supply derived from B+ by a dropper or regulator).

## More model families: Ayumi and Child–Langmuir
**Ayumi (Nakabayashi, v3.x)**, with v_x = v_p (triode) or v_g2 (pentode), v′_g = v_g1 + V_G0:
- v′_g ≥ 0: I_k = C·(v′_g + v_x/μ)^1.5
- v′_g < 0: I_k = K_2·(a_1 v_x)^b_1·(a_2(v′_g + v_x/μ_2))^e_2 with e_2 = 1.5 − b_1, continuous at v′_g = 0 (K_2 a_1^b_1 a_2^e_2 μ_2^(−e_2) = C μ^(−1.5), checked on the EL34 and 300B files to 1e-8)
- grid current I_g = K_g v_g^1.5 (v_g/(v_p+v_g)·1.2 + 0.4), subtracted; plate limited by the diode line K_d v_p^1.5
- pentode: I_k2 = (I_k − I_g)(1 − 0.4(e^(−15 v_p/v_g2) − e^(−15))); screen share I_k2(Y_2(1 − v_p/(v_p+10))^1.5 + Y_3); plate slope ×(v_p + E_A)/(v_g2 + E_A); diode-line limits; I_g2 = I_k4 − I_p.
Fitted in the lab with a_1 = a_2 = 1, K_2 from continuity, Y_3 = 1 − Y_2, K_g = C/2 (6 parameters triode, 8 pentode).
**Child–Langmuir**: triode K(v_g + v_p/μ)^1.5; pentode in the Leach/Rydel form, cathode K(v_g + v_g2/μ + v_p/μ_p)^1.5, plate s_p·min(cathode, K(v_g2/μ)^1.5·v_p/V_sat), screen the rest. A Rydel file "V(P,K) + a V(S,K) + b V(G,K)", "K'(…)^1.5", "/V_k", "0.92·" maps to K = K' b^1.5, μ = b/a, μ_p = b.
**Family selector** (Tube model: own | Koren | Ayumi | Child–Langmuir | Linear): another family is refitted to the tube's own model on points over 0…plate axis, 0…current axis, screen at 0.85 and 1.1 × V_s; the fit and its RMS error are stored with the design.
Cross-family check, EL34 PP UL 430 V, 50 mA, 6.6 kΩ at the onset: Koren 49.9 W 3.1 % THD; the Ayumi EL34 file 47.1 W 0.88 %; Koren refitted as Ayumi 54 W 3.6 % (RMS 10 mA), as Child–Langmuir 53 W 4.7 % (RMS 20 mA). Screen dissipation differs most (Koren 1.5 W, Ayumi 5.2 W): Koren's screen current ignores the plate voltage. The model choice moves distortion more than power.

## SPICE import
`TUBE.parseSpice(text)` reads .SUBCKT blocks (continuation lines joined, ";" comments dropped) and recognises: Ayumi v3 LTspice (BGG, BM1, BM2, BP, BIK, BIG, BIAK / BIK2–BIP lines) and TINA (.PARAM X1–X9, Y1–Y4, EA); Koren triode/pentode (PARAMS MU EX KG1 KP KVB [KG2], "/(2*KG1)" and "+VCT" in E1 handled); the Sofia Koren variant (KK1, ERP, KVB², vg0 → grid offset); Leach/Rydel Child–Langmuir triode and pentode. Ratings come from a built-in table (≈45 tubes) or a 10 W placeholder. From the uploaded folder: 548 subcircuits read, 276 unique models (252 Ayumi, 13 Koren, 11 Child–Langmuir); not read: rectifiers, dual/filament subcircuits, transformers, Motega/TRIODENH/extended-Koren calls.

## SPICE export and validation
Netlist (LTspice or ngspice): tube subcircuits as B-sources of the model in use (Koren, Ayumi, Child–Langmuir, power law, polynomial, linear; the table family is exported as its Koren fit); grid sources at bias with the maximum drive (SIN, 0° and 180°); B+ and screen supply; windings as coupled inductors, L_seg = L_half·f² (f = turn fraction), copper resistance in series, pairwise k = √(1 − L_l/L_p); winding capacitance as the app's two-node split (below), written as two positive capacitors: C₁ = q_AA from the primary to a node held at r·V_B by an E-source (r = C_AB/q_AA, V_B = n·V(out)), with an F-source returning n·r·I to the secondary, and C₂ = q_BB − q_AB²/q_AA across the secondary (×n²); speaker resistor. Transient netlist: L_p at full-power flux. AC netlist: L_p at the response level (the app's L_resp) and R_hx across the primary, i.e. the app's small-signal circuit. Transient: last 10 of N cycles, .four and .meas (pout, ia_avg, ia_pk, va_min, pa_a, pg2_a, ig2_avg, ib_avg, pin); AC: gmax, g1k, and f_L, f_H at g1k/√2 (3 dB below the 1 kHz level; ngspice in a .control block). The log (LTspice "name: …=v", ngspice "name = v", THD lines) is parsed back and compared.
Check with ngspice 42, EL34 at the onset, 1 kHz, app vs SPICE: PP UL 49.9 vs 46.0 W (copper loss), THD 3.1 vs 3.6 %, plate dissipation 15.6 vs 14.7 W, B+ current within 3.5 %; PP separate screen winding k 43 %, V_s 365 V, cathode 10 %: within 4 % except THD (0.39 vs 0.53 %); SE pentode: within 3 %.

### Frequency-response discrepancy (resolved)
First comparison: f_L 37 % lower in SPICE (PP), f_H 40 % higher in SPICE (SE). Three causes, found by driving pure linear circuits and the exported transformer from ideal sources in ngspice:
1. **Netlist inductance.** The AC netlist used L_p at full-power flux (228 H) while the response uses μ_Δ at the 1 W response level (144 H); f_L ∝ 1/L gives exactly 0.63. Fix: AC netlist uses L_resp and R_hx.
2. **Capacitance placement.** The response put C_sh after the leakage (across the load); the netlist across the primary. C_sh is an energy sum C(ΔV/V_p)² over layer pairs and section interfaces; in the response circuit the magnetizing branch is at the input node A, so primary layer potentials follow V_A and only the loaded response winding's layers follow V_B. The quadratic form ½Σ C(aV_A − bV_B)² = ½[q_AA V_A² + q_BB V_B² + 2q_AB V_AV_B] gives C_A = q_AA + q_AB to ground at A, C_B = q_BB + q_AB at B, C_AB = −q_AB bridging the leakage, C_A + C_B = C_sh. In the three EL34 designs C_A = 99.9 %, 99.7 %, 104 % of C_sh. The response is now a two-node nodal solve. For a pentode SE this moved f_H 69 → 91 kHz.
3. **Copper inside the winding feedback.** Screen and cathode windings feed back the core EMF, behind the primary copper, not the plate terminal voltage (seen in SPICE: at 20 Hz the cathode node is at 6.42°, the plate at 5.91°, with 0.87 A of tube current per 1 A injected). With i = I_0 − G_p(e + R i) − x G_s(e + R i)[UL/triode screen only] − c G_k e: R_src,eff = 1/G + φR_cu, φ = (G_p + x G_s)/G (x G_s only when the screen shares the primary copper: UL tap, triode connection). φ = 1 for a plain pentode or triode, ≈ 1 for UL, ≈ 0 with a cathode winding or separate screen winding. Computed in smallSignal() as ss.phi, carried as el.cuK; response uses R_src + φR_p(f) (also Z_out, the THD source resistance and the midband reference).
Also: −3 dB is now read from the 1 kHz level (core loss included) in the app and in the netlist (was: lossless resistive reference in the app, maximum in SPICE). The comparison shows the app's f_H with copper at DC resistance (like the netlist) and, separately, with Dowell AC resistance (PP UL: 155 → 135 kHz; R_p ×1.8 and R_s ×4.4 at f_H from proximity effect).

After the fixes, app vs ngspice (f_L / f_H with DC copper):
| design | f_L | f_H |
|---|---|---|
| PP UL 43 % | 3.57 vs 3.59 Hz (+0.7 %) | 155 vs 152 kHz (−2.2 %) |
| PP separate screen winding, 10 % cathode | 1.81 vs 1.82 Hz (+0.5 %) | 339 vs 340 kHz (+0.3 %) |
| SE pentode | 35.6 vs 35.6 Hz (−0.1 %) | 91.5 vs 87.5 kHz (−4.4 %) |

Residual SE f_H: the exported transformer driven by an ideal 75 kΩ source gives the same 87.4 kHz, so it is not the tube; a lumped circuit with C at the terminals and the primary copper behind it gives 87.9 kHz, with the copper ahead of C 91.3 kHz. Copper and capacitance are both distributed, so the two lumpings bracket f_H (≈ 4 % for a pentode source, less for lower R_src). Also noted: the SPICE plate sits 8 V lower (primary DC copper drop), so the pentode r_p is 71 kΩ there vs 75 kΩ in the tube stage (negligible for f_H with a 3 kΩ load).

## Winding feedback, from one shared core
All windings on the core see the same volts per turn. Let v = AC voltage across a half primary (plate swings down by v), x = screen-tap fraction of the half primary measured from B+, c = cathode-winding turns / half-primary turns.
V_p = B+ − v,  V_g2 = V_s − x v,  V_k = c v,  so
V_pk = B+ − (1+c) v,  V_g2k = V_s − (x+c) v,  V_g1k = v_g − c v.
Currents flow through different turn counts: plate current through N_h, screen current through x N_h, cathode current through c N_h. MMF referred to the half primary:
I_eff = I_p + x I_g2 + c (I_p + I_g2).
Load balance (ideal coupling, L_m → ∞):
- Push-pull: I_eff,A(v, v_g) − I_eff,B(−v, −v_g) = 4 v / Z_aa
- Single-ended: I_eff(v, v_g) − I_eff,Q = v / Z_a
Solved by bisection at 96 points per cycle (f is strictly decreasing in v). Drive limit: max V_g1k = 0.

## Small signal: what the transformer sees
Per tube, G = −∂I_eff/∂v (grid fixed), g_f = ∂I_eff/∂v_g.
Source resistance: R = 2/G plate-to-plate (PP class A), 1/G (SE).
Linearized: G ≈ (1+c)[(1+c)/r_p + (x+c) g_2 + c g_m] + (x+c)[screen terms].
Gain (grid-to-grid → plate-to-plate): g_f/(G + 2/Z_aa) (SE: g_f/(G + 1/Z_a)).
Local feedback = 20 log(gain_pentode / gain_this). The low-frequency corner f_L ≈ (R_src ∥ R′_L)/(2π L_p) falls as R_src drops; the app reruns the transformer response with both sources.
Copper inside the feedback: φ = (G_p + x G_s)/G with G_p = ∂I_eff/∂v_p and G_s = ∂I_eff/∂v_g2 alone (x G_s only for a UL tap or triode connection); the core sees R_src + φR_p (see SPICE section).
HF caveat: feedback is only as good as the coupling between plate and feedback windings; the leakage table (primaries → K) gives that coupling.

## Ideal straight-line model (cross-check)
Class A line through Q with slope −2/Z_aa ending at V_p,max = V_q + I_q Z_aa/2; class B line slope −4/Z_aa through (V_q, 0); break at (V_q − I_q Z_aa/2, 2 I_q).
i_A(v) = max(0, I_q + 2v/Z_aa, 4v/Z_aa); P_out = 2 v̂²/Z_aa; P_d = ⟨i_A (V_q − v)⟩ numerically.
α = v̂/V_q, λ = I_q Z_aa/(2 V_q); class-A share of the swing = min(1, I_q Z_aa/(2 v̂)).

## Example (EL34 PP, 430 V, 50 mA, Z_aa 6.6 kΩ, full drive)
| connection | P_out | THD | R_src (p-p) |
|---|---|---|---|
| pentode | 74 W | 20.5 % | 468 kΩ |
| UL 43 % | 50 W | 3.1 % | 6.2 kΩ |
| triode | 20 W | 1.8 % | 2.6 kΩ |
| UL 43 % + 10 % cathode | 41 W | 1.6 % | 1.7 kΩ |

## Tube stage layout
Tabs: Operating point, Interpolation lab, Tube library. In Operating point, controls (left) and the plate plot (right, sticky while scrolling) are on top; the large-signal analysis is below at full width, split into blocks: power and distortion, grid drive, plate and screen, load (with the straight-line model), what the transformer sees, and the linear model in use.

## Apply to transformer
Builds primaries split at the tap (Pa, Sa, Sb, Pb), cathode windings Ka/Kb (aux, ratio c/2 of total primary, polarity aid), with per-part AC rms and DC from the simulation; default build interleaves A-group, S, B-group, S, ...
