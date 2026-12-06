# Chapter 6: User manual — workflow, scaling laws and optimization

Same text as the app's Manual (the Manual button in the top bar). Subscripts written as _x, powers as ^(x).

### 1 · Workflow

Work top to bottom; each step uses only what is fixed above it.

1.  **Tube stage** (output transformers): tube, B+, idle current, plate load, screen feed, cathode winding and two drive sliders. The screen feed is a fixed supply (pentode), an ultralinear tap on the primary (screen DC from B+), a separate screen winding of ratio x with its own supply V_s, or triode connection; the plotted connection curves and every result follow it, and the rebuild button adds the screen windings G2a/G2b to the transformer. **Maximum drive** is the full-drive design point: the transformer, the power transformer link and Diagnostics all use it. **Drive level** runs from 0 to that maximum for exploring; the tables show both columns. The grid-current onset (the drive at which V_g1k first reaches 0 V) is marked on the maximum slider, and "Hold maximum at grid-current onset" keeps the maximum there as the operating point moves. With "Feed the transformer" ticked the stage sets power, load, DC and source resistance continuously; "Apply windings to the transformer" rebuilds the winding list (taps, cathode windings, currents) once.
2.  **Specification** (Specification and material card): output power, load, speaker load, lowest full-power frequency f_pw, rating (guitar or sine), f_L target.
3.  **Material**: J_s, permeability, loss and your usable flux limit B_lim. The AC flux and the peak flux are set as percentages of B_lim, so changing material keeps the same margin.
4.  **Turns**: the larger of the flux rule and the f_L rule. For push-pull output transformers the flux rule almost always wins.
5.  **Core**: "Find the lightest core" or "Find the smallest core" (outside volume), across the ticked materials, sizes and stacks, designed as specified; or "Compare cores and materials" (weight or volume against bass, with losses, efficiency, inductance and low-level THD).
6.  **Diagnostics**: the card at the top of the design section (button in the section bar) grades the result against good practice and flags inputs that make no sense.
7.  **Gap** (single-ended): Auto gives the most inductance that keeps B_dc + B_ac under the peak limit.
8.  **Wire and build**: wire from current density J, layers and sections from the build order, interleaving for leakage.
9.  **Analysis**: frequency response, B–H swing, magnetizing current, distortion, efficiency against input level and against frequency, losses and heat. The analysis sliders (frequency and input) are shared by these cards and follow the design frequency.

### 2 · Scaling laws

These explain almost every trade in the app. Symbols: P power, f frequency, B̂ flux amplitude, J current density, k_u window fill, A_c core area, A_w window area, N turns.

**Turns from flux.** N = k_f·√2·V / (2π f A_c B̂). k_f = 1 for a sine, up to π/2 for a square wave (guitar rating). Twice the frequency or twice the core area halves the turns.

**Area product.** A_p = A_wA_c ≈ 2k_fk_I·P / (4.44 f B̂ J k_u). The primary takes about half the window. Linear size ∝ A_p^(1/4); weight ∝ A_p^(3/4).

**So weight** ∝ (k_fk_I·P / (f B̂ J k_u))^(3/4). Examples: f_pw 65 → 82 Hz saves 16 % weight; B̂ +20 % saves 13 %; J 2.5 → 3.5 A/mm² saves 22 %; the square-wave guitar rating (k_fk_I = 2.22) costs 82 % more weight than a sine rating at the same peak.

**Power density** P / weight ∝ P^(1/4)(f B̂ J k_u)^(3/4): big transformers are more weight-efficient, and so are high flux, high J and good fill.

**Primary inductance.** Ungapped: L = μ_0μ N² A_c/l_c. Gapped: L ≈ μ_0N²A_c/(l_g + l_c/μ). With N set by flux, L ∝ μ(NA_c)²/(A_cl_c), so an ungapped push-pull core gives far more L than f_L needs.

**Low corner.** f_L = R_par/(2πL_p), R_par = R_src ∥ Z_aa. Lower source resistance (triode, UL, cathode feedback, negative feedback) lowers f_L without more turns.

**Leakage.** L_l ≈ μ_0N²·MLT·(Σb/3 + Σt)/(h·m²): N² turns, mean turn length MLT, winding builds b and insulation gaps t, winding length h, m primary–secondary interfaces. Interleaving m = 2 → 4 cuts leakage by 4.

**High corner.** f_H ≈ (R_src + R′\_L)/(2πL_l), and the resonance 1/(2π√(L_lC)) with shunt capacitance C ∝ m·(layer area)/(insulation thickness). Almost all of an output transformer's capacitance is charged by the primary's high voltage, so it sits across the primary, ahead of the leakage. With a high-impedance (pentode) source the corner is then about 1/(2πC·R_src ∥ R′\_L).

**Losses.** Copper P_cu = ρJ²·V_cu; core P_fe = \[k_hfB̂^(β) + (π²d²/6ρ)f²B̂² + k_ex(fB̂)^(1.5)\]·mass. Efficiency peaks when P_cu ≈ P_fe.

**Temperature.** ΔT ≈ P_loss/(h_cA_surf). At fixed J and B̂, losses grow as size³ but surface as size², so ΔT ∝ size: larger transformers need lower J.

### 3 · What each parameter does

Effect of **raising** each parameter with everything else fixed. ↑ more, ↓ less, ≈ little effect. "Size" means core and copper weight; "LF" means bass at full power and f_L; "HF" means f_H and resonance.

| Raise…                              | Size                       | Efficiency                      | LF                             | HF                                                   | Distortion                      | ΔT  | Notes                                                    |
|-------------------------------------|----------------------------|---------------------------------|--------------------------------|------------------------------------------------------|---------------------------------|-----|----------------------------------------------------------|
| Output power P                      | ↑ (P^(3/4))                | ≈                               | ≈                              | ↓                                                    | ≈                               | ↑   | more volts: more turns per core, more leakage            |
| Plate load Z_aa                     | ↑ slight                   | ≈                               | ↓ (needs more L)               | ≈ leakage ∝ Z, but so is R; capacitance matters more | ≈                               | ≈   | V = √(PZ): turns ∝ √Z, current ∝ 1/√Z                    |
| Source resistance R_src             | ≈                          | ≈                               | ↓ (f_L ↑)                      | ↑ corner, but a peakier resonance                    | ↑                               | ≈   | pentode ≫ UL \> triode / cathode feedback                |
| Lowest full-power f_pw              | ↓ (f^(−3/4))               | ↑                               | ↓ bass headroom                | ↑ (fewer turns)                                      | ↑ at the lowest notes           | ↓   | the main size lever for guitar OTs                       |
| B_ac % of B_lim                     | ↓                          | ≈ (more core loss, less copper) | ↓ headroom, earlier saturation | ↑                                                    | ↑ near saturation               | ≈   | guitar OTs run high and saturate a little by design      |
| Peak flux % of B_lim                | ↓ (SE: smaller gap)        | ≈                               | ↑ L (SE)                       | ≈                                                    | ↑ near the knee                 | ≈   | margin for DC, imbalance and line overvoltage            |
| Material B_lim, J_s                 | ↓                          | ≈                               | ↑                              | ↑                                                    | ≈                               | ≈   | GO 1.6 T \> M19 1.45 T \> 50 % Ni 1.2 T \> 80 % Ni 0.6 T |
| Initial permeability μ_i            | ≈                          | ≈                               | ↑ (ungapped)                   | ≈                                                    | ↓ at low level                  | ≈   | but high μ saturates on DC imbalance                     |
| Lamination thickness                | ≈                          | ↓ (eddy loss ∝ d²)              | ≈                              | ↓ (μ rolls off sooner)                               | ≈                               | ↑   | 0.35 mm for audio; 0.1 mm for wideband                   |
| Overdrive depth                     | ↑                          | ↓                               | ↓ headroom                     | ≈                                                    | —                               | ↑   | flux ×1.31 (6 dB) … ×π/2 (square)                        |
| Time at full overdrive              | ↑ (wire)                   | ↓                               | ≈                              | ≈                                                    | ≈                               | ↑   | heating only; flux is set by the peak                    |
| f_L target (lower)                  | ↑ only if it binds         | ↓                               | ↑                              | ↓                                                    | ↓                               | ↑   | usually does not bind for PP                             |
| Current density J                   | ↓ (J^(−3/4))               | ↓                               | ≈                              | ↑ (thinner build)                                    | ≈                               | ↑   | 2.5 A/mm² continuous; 3–4 if ΔT allows                   |
| Window fill limit                   | ↓                          | ≈                               | ≈                              | ≈                                                    | ≈                               | ≈   | above 85 % is hard to wind on a bobbin                   |
| Stack S/a (deeper, same lamination) | ≈ (more iron, less copper) | ↑ (fewer turns)                 | ↑                              | ↑ (fewer turns outweigh the longer turn)             | ≈                               | ≈   | 1–2 typical; 1.25–1.5 a good default                     |
| Interleave sections m               | ↑ slight (insulation)      | ≈                               | ≈                              | ↑ (L_l ∝ 1/m²) until C takes over                    | ≈                               | ≈   | more C, more labour; 2–3 sections for guitar             |
| Insulation thickness                | ↑                          | ≈                               | ≈                              | ↓ leakage up, C down                                 | ≈                               | ≈   | set by voltage rating                                    |
| Gap (SE)                            | ≈                          | ≈                               | ↓ L                            | ≈                                                    | ↓ (linearizes), ↑ at very low L | ≈   | Auto: largest L that keeps the peak in limits            |
| DC imbalance (PP)                   | ≈                          | ≈                               | ↓ (B_dc eats headroom)         | ≈                                                    | ↑ (even harmonics)              | ≈   | worst with high-μ, ungapped cores                        |
| UL tap / cathode winding            | ≈                          | ≈                               | ↑ (lower R_src)                | ↑                                                    | ↓                               | ≈   | extra windings need coupling; interleave them            |
| Toroid instead of EI                | ↓ (higher B, no gap)       | ↑                               | ↑                              | ↑ (short MLT, wound all round)                       | ↓                               | ≈   | no gap: avoid with DC (SE)                               |

### 4 · Optimization recipes

**Lightest core for the job**

- Raise f_pw to the lowest note you need at full power (82 Hz standard tuning).
- B_ac at 65–75 % of B_lim; peak 95 %.
- Rating depth 12 dB and a realistic duty; J 3–3.5 A/mm² if ΔT stays under the limit.
- Grain-oriented steel; stack 1.5–2 a; fill 85 %.
- Run "Compare cores and materials" and pick the knee of the curve.

**Most bass**

- Lower f_pw, keep B_ac moderate, and accept the weight (∝ f^(−3/4)).
- Lower the source resistance: UL tap, cathode winding, triode.
- Single-ended: more peak margin lets Auto close the gap for more L.

**Widest bandwidth**

- Fewer turns: higher f_pw or B_ac.
- More interleave sections (P–S–P–S–P), thin insulation, a short turn for the area (toroid; on a given lamination a deeper stack cuts turns faster than it lengthens each turn).
- Watch the capacitance: more sections add C and lower the resonance.

**Lowest distortion**

- More L at low level: higher μ_i (but mind DC imbalance), lower source resistance.
- Lower B_ac at the lowest frequency; a small gap linearizes single-ended cores.
- Check the THD columns at 0.1 W and 1 W in the comparison.

**Highest efficiency**

- Lower J (copper loss ∝ J²) and a larger core; balance copper and core loss.
- Thin laminations and lower B_ac cut core loss.

**Highest power density**

- High B_ac, high J, high fill and a toroid; temperature becomes the limit, so watch ΔT.

**Lowest cost**

- Non-oriented or GO EI with standard laminations, few sections, no exotic wire.
- Deeper stacks are cheaper than larger laminations for the same area.

### 5 · Guitar output transformers

- **Rating.** Clipped output: the flux per half cycle grows by k_f (1.31 at 6 dB, 1.44 at 12 dB, π/2 for a square wave) and the output by k_I² (1.56P … 2P). Rhythm players at full overdrive for long stretches need the square-wave limit and 100 % duty; lead and clean players can use 6–12 dB and less duty.
- **Bass.** Standard tuning E2 = 82 Hz, drop D 73 Hz, drop C 65 Hz, 7-string B 62 Hz, bass VI E1 41 Hz. Full power below the lowest note is wasted weight.
- **Saturation as tone.** Classic guitar OTs run high flux and saturate slightly on low notes at full overdrive, which compresses and softens the bass. A B_ac % that is "too high" for hi-fi can be intentional here.
- **Reference.** A classic 50 W EL34 OT is EI-96 (3¾") with a ≈39 mm stack and a ≈3.6 kΩ plate-to-plate load: around 2 kg.
- **f_L.** Rarely matters: the turns the flux needs already give tens to hundreds of henries.

### 6 · Single-ended, push-pull, gap and DC

- **Single-ended.** The full DC flows in one direction, so the core needs a gap: B_dc = μ_0NI_dc/(l_g + l_c/μ). The gap sets L, and the material's μ barely matters; J_s and B_lim decide. Expect roughly twice the core of a push-pull of the same power.
- **Push-pull.** DC cancels, apart from imbalance (default 5 %). The imbalance applies to the quiescent current and also to DC currents typed on windings (the positive one is tube A). Both primary halves always get the same turns: the primary total is rounded to an even number, and tapped halves mirror each other. Ungapped cores give huge L, but high-μ alloys saturate on a few milliamps of imbalance, more so with more turns.
- **Gap modes.** Auto scans the gap for the largest L with the peak flux under the limit; Manual takes your gap; None adds no gap, but an EI core keeps its lamination joints, set by the joint residual field (0 = an ideal core). The joints cut the inductance a lot but keep the DC imbalance well away from saturation.

### 7 · Bandwidth: leakage and capacitance

- Leakage ∝ N²: anything that cuts turns (higher f_pw, higher B_ac, larger A_c) helps.
- Interleaving divides leakage by m² but adds a capacitance per interface; the response card shows both.
- The winding-end correction (Rogowski) lowers calculated leakage by 5–15 % for short, thick windings, in line with measurements.
- Pentode sources (high R_src) push f_H up but make the resonance peak; triode and UL damp it.

### 8 · Distortion

- The magnetizing current is nonlinear; its harmonics flow through R_src ∥ R_load. THD ≈ R_par·\|i_harm\|/V, so it rises at low frequency (i ∝ 1/f) and with source resistance.
- At very low flux the curve's flat foot (initial μ) and the Rayleigh hysteresis loop dominate, so THD at 0.1 W can be higher than at 1 W. High-μ_i materials help there.
- Near saturation THD rises steeply: that is the flux limit doing its job.
- A gap makes the core more linear but lowers L, so the magnetizing current rises.

### 9 · Heat, efficiency, power density

- ΔT comes from all losses over the outer surface. Larger cores run hotter at the same J; drop J with size.
- Guitar rating heating = time at full overdrive × full-overdrive losses + DC copper loss.
- Insertion loss is copper (R_p + R_s) against the load; damping factor is the load over the output resistance.

### 10 · Checks before you wind

- Fill under the limit with real wire and insulation (the window drawing is to scale).
- Peak flux under the limit at the lowest full-power frequency, including DC and imbalance.
- ΔT under the limit for the rated duty.
- f_H and the resonance peak with the real source resistance; leakage with the winding-end correction.
- Insulation rated for B+ plus the inductive swing (about 2–3 × B+ on a push-pull half primary).

The **Diagnostics** card (button in the section bar) runs these checks on every change. Hover over (or tab to) a row for what drives it, how to fix it and which parameters it depends on. Thresholds used:

| Check                              | Fine                                           | Caution                      | Fail                              |
|------------------------------------|------------------------------------------------|------------------------------|-----------------------------------|
| Temperature rise                   | ≤ 40 °C (and your limit)                       | ≤ 65 °C                      | \> 65 °C (class A, 40 °C ambient) |
| Efficiency at full power           | ≥ 90 % (≥ 20 W), 85 % (5–20 W), 80 % (smaller) | ≥ 85 / 80 / 70 %             | below                             |
| Insertion loss (OPT)               | ≤ 0.5 dB                                       | ≤ 1 dB                       | \> 1 dB                           |
| Current density                    | ≤ 3 A/mm²                                      | ≤ 4.5 A/mm²                  | \> 4.5 A/mm²                      |
| Window fill (EI build / width)     | ≤ 85 %                                         | ≤ 100 %                      | \> 100 %: does not fit            |
| Layer-to-layer stress              | ≤ 5 kV/mm                                      | ≤ 12 kV/mm                   | \> 12 kV/mm                       |
| Peak flux                          | ≤ your limit                                   | above your limit             | \> 0.97 J_s                       |
| Magnetizing ÷ load current at f_pw | ≤ 30 %                                         | ≤ 60 %                       | \> 60 %                           |
| Low −3 dB                          | ≤ ½ f_pw                                       | ≤ f_pw                       | \> f_pw                           |
| High −3 dB                         | ≥ 20 kHz                                       | ≥ 10 kHz (enough for guitar) | \< 10 kHz                         |
| HF resonance peak                  | ≤ 1 dB                                         | ≤ 3 dB                       | \> 3 dB                           |
| R_ac/R_dc at 20 kHz                | ≤ 1.5                                          | ≤ 3                          | \> 3                              |
| Plate dissipation, idle and driven | ≤ 70 % of rating                               | ≤ 100 %                      | \> 100 %                          |
| Mains: no-load current, regulation | ≤ 10 %, ≤ 10 %                                 | ≤ 25 %, ≤ 15 %               | above                             |

It also fails inputs that cannot be physical (B_lim above J_s, AC limit above the peak limit, ID ≥ OD, negative insulation, a bobbin wall that fills the window, single-ended DC with no gap) and repeats every calculation warning, such as copper that does not fit the window.

### 11 · Tube lab, library and sessions

**Interpolation lab** (tube stage, second tab). Load a datasheet plot, calibrate it with two known grid points, add a family of traces and drag their points onto the curves. Then pick a model family and fit, or press **Compare all models** to fit every family to the same points and see the RMS and worst-point errors side by side.

| Family                          | Law                                                                                                                                                   | Use it when                                                                                                                          |
|---------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------|
| Koren                           | physical: I_p from E_1 = (v_p/k_P) ln(1 + e^(k_P(1/μ + v_g1/√(k_VB + v²)))), I = 2E_1^(γ)/k_G1 (pentodes: the screen sets E_1, an arctan knee in v_p) | The default: 5–6 parameters, smooth, and it extrapolates sensibly where the load line leaves your traces.                            |
| Power law                       | I = K (v_g1 + v_x/μ + V_0)^(γ), pentodes × (1 − e^(−v_p/V_sat))(1 + λ v_p)                                                                              | A quick 4–6 parameter law; less accurate near cutoff and at the knee.                                                                |
| Polynomial surface (degree 2–4) | least squares of I^(2/3) in the control voltage and v_p (√v_p for pentodes), reweighted to current error                                              | Close inside the traced area. It can bend wrongly outside it: trace everything the load line visits, down to the knee and to cutoff. |
| Interpolated table              | monotone cubic along each plate trace and across the grid voltages                                                                                    | Exact on your data and nothing beyond it. Needs plate-curve traces at one screen voltage; other screen voltages shift it by μ_s.     |

More parameters always lower the error on the points; what matters is the curve between and beyond them. A fitted model goes to the tube stage with **Use the fitted model**, keeping the plate and screen ratings and heater of the tube in use.

**Tube library** (third tab). Save the current tube, or any fitted model from the lab, with a name and notes. A saved tube appears in the tube selector under *Your library*; tubes fitted in the lab keep their traces and calibrated image, so **Open in lab** brings them back for refitting. In the installed desktop app with full access, each tube is a file `name.tube.json` in the library folder (default `~/Documents/Glass and Iron/Tube library`); delete moves the file to the Trash. In a browser the library is kept in this browser, and Export / Import move tubes as files.

**Sessions** (Notes and files). A session file `name.txsession.json` holds every design (all output and power transformer cases), the amplifier topology, your settings and the plot images. In the desktop app it is written to the sessions folder (default `~/Documents/Glass and Iron/Sessions`) and listed there to reopen; in a browser it is downloaded, and opened again with **Open session file**. Both folders are set in Settings → Files & folders.

### 12 · Figures of merit

A figure of merit is a ratio that ranks designs fairly across size, power or source. The **Figures of merit** card shows them for the current design; the core comparison adds specific power and L_p/L_l as columns. Click any table heading to rank by that column (click again to reverse, a third time to restore the order).

| Figure                                                          | Definition                                  | Why it is a fair comparison                                                                                                                                                              |
|-----------------------------------------------------------------|---------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Specific power                                                  | ρ_m = P / (m_Fe + m_Cu)                     | From A_p ∝ k_fk_IP/(f B̂ J k_u) and m ∝ A_p^(3/4): ρ_m ∝ P^(1/4)(f B̂ J k_u)^(3/4). Compare at similar power, or watch how a change moves it.                                              |
| Volumetric power                                                | ρ_V = P / V_box                             | Same scaling as ρ_m; for chassis space rather than weight.                                                                                                                               |
| Flux, window and thermal utilization                            | B̂\_pk/B_lim, build/(k_fillw), ΔT/ΔT_max     | Each is 100 % when that resource is used up. A design is size-optimal when the binding one is near 100 %; a low one says what is oversized.                                              |
| Loss balance                                                    | P_Cu/P_Fe                                   | With P_Cu ∝ N² and P_Fe ∝ B̂^(β) ∝ N^(−β), total loss is least where βP_Fe = 2P_Cu, close to equal losses. Output transformers run copper-heavy because flux, not loss, sets their turns. |
| Surface loss density                                            | q = P_loss/A_surf                           | ΔT = q/h_c: q compares the thermal load without trusting the heat-transfer coefficient h_c.                                                                                              |
| Inductance ratio                                                | M_L = L_p/L_l                               | f_L = R_sR′\_L/((R_s+R′\_L)2πL_p), f_H = (R_s+R′\_L)/(2πL_l), so f_H/f_L = M_L(R_s+R′\_L)²/(R_sR′\_L): the transformer's share of the bandwidth, whatever tube drives it.                |
| Resonance margin                                                | f_r/20 kHz, f_r = 1/(2π√(L_lC_sh))          | L_lC_sh depends only on the winding geometry; it bounds the usable top end and the ringing.                                                                                              |
| Magnetizing ratio                                               | I_m,rms/I_L at f_pw                         | The nonlinear current the core adds to the load line at the lowest full-power note.                                                                                                      |
| Low-level THD, damping factor                                   | THD at 0.1 W and 1 W; DF = R_L/Z_out        | Initial permeability and the Rayleigh loop at low level; copper resistance at the speaker.                                                                                               |
| Regulation, no-load current, line headroom (power transformers) | (V_0−V_FL)/V_FL, I_0/I_p,FL, J_s/(1.1B̂\_pk) | Supply stiffness, idle losses and hum field, and saturation margin at +10 % mains.                                                                                                       |

### 13 · SPICE models and validation

**Tube model families.** The tube stage selector offers the tube's own model plus Koren, Ayumi, Child–Langmuir and Linear. Choosing a family the tube was not given in refits that family to the tube's own curves over the plot's voltage and current range (the RMS difference is shown), so you can see how much a result depends on the model. The Interpolation lab fits the same families to digitized datasheet points.

| Family         | Law                                                                                                                                                                                                                                                                                                                         |
|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Koren          | I_p = 2E_1^(γ)/k_G1, E_1 = (v_x/k_P) ln(1 + e^(k_P(1/μ + v_g/v_x))); pentodes × arctan(v_p/k_VB), screen (v_g + v_g2/μ)^(γ)/k_G2                                                                                                                                                                                            |
| Ayumi (v3)     | above the shifted grid v′_g = v_g + V_G0 ≥ 0: C (v′_g + v_x/μ)^(3/2); below it a remote-cutoff power K_2(a_1v_x)^(b_1)(a_2(v′_g + v_x/μ_2))^(1.5−b_1), continuous at v′_g = 0; limited by the diode line K_dv_p^(3/2); pentodes split the current with a knee e^(−15v_p/v_g2), a screen share and a plate slope (v_p + E_A)/(v_g2 + E_A) |
| Child–Langmuir | K (v_g + v_x/μ)^(3/2); pentodes (Leach/Rydel): cathode K (v_g + v_g2/μ + v_p/μ_p)^(3/2), plate s_p·min(that, K(v_g2/μ)^(3/2)v_p/V_sat)                                                                                                                                                                                          |

**Importing SPICE models.** Tube library → Import reads Koren (triode and pentode, including the Sofia variant), Ayumi v3 (LTspice and TINA forms) and Leach/Rydel Child–Langmuir subcircuits from .inc, .lib, .txt and .cir files, and shows a list to pick from. SPICE files carry no ratings: plate and screen ratings and heaters come from a built-in table of common tubes, or a 10 W placeholder marked “?” to edit. Rectifiers, multi-section tubes and other formulations are listed as not imported.

**Netlist export.** Notes and files → SPICE writes the output stage as a netlist for LTspice or ngspice: the tubes as behavioural subcircuits of the model in use, the bias and drive (maximum drive, at a test frequency), B+ and the screen supply, every winding as a coupled inductor (L ∝ N², its copper resistance, k from the leakage, L_l = L_p(1 − k²)), the winding capacitance and the speaker load. The large-signal file ends with .four and .meas directives (output power, plate current and dissipation, screen, supply) and uses L_p at full-power flux. The frequency-response file uses the same small-signal circuit as the app's response: L_p at the response level, core loss as a resistor across the primary, and the capacitance split as in the app. It measures f_L and f_H 3 dB below the 1 kHz level. Import the simulator's log back: the table compares SPICE with the app line by line, and the results stay with the session. The netlist's copper is at DC resistance, so f_H is compared with the app's DC-copper value; the app's own f_H also includes skin and proximity loss and is listed beside it. The magnetics are linear (no saturation).
