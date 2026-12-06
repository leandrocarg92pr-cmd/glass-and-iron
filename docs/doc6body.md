<div class="man">

### 1 · Workflow

Work top to bottom; each step uses only what is fixed above it.

1.  **Tube stage** (output transformers): tube, B+, idle current, plate
    load, screen tap and cathode winding. With "Feed the transformer"
    ticked it sets power, load, DC and source resistance.
2.  **Specification** (Electrical card): output power, load, speaker
    load, lowest full-power frequency f_pw, rating (guitar or sine), f_L
    target.
3.  **Material**: J_s, permeability, loss and your usable flux limit
    B_lim. The AC flux and the peak flux are set as percentages of
    B_lim, so changing material keeps the same margin.
4.  **Turns**: the larger of the flux rule and the f_L rule. For
    push-pull output transformers the flux rule almost always wins.
5.  **Core**: "Find the lightest core" or "Find the smallest core"
    (outside volume), across the ticked materials, sizes and stacks,
    designed as specified; or "Compare cores and materials" (weight or
    volume against bass, with losses, efficiency, inductance and
    low-level THD).
6.  **Diagnostics**: the card at the top of the design section (button
    in the section bar) grades the result against good practice and
    flags inputs that make no sense.
7.  **Gap** (single-ended): Auto gives the most inductance that keeps
    B_dc + B_ac under the peak limit.
8.  **Wire and build**: wire from current density J, layers and sections
    from the build order, interleaving for leakage.
9.  **Analysis**: frequency response, B–H swing, magnetizing current,
    distortion, efficiency against input level and against frequency,
    losses and heat. The analysis sliders (frequency and input) are
    shared by these cards and follow the design frequency.

### 2 · Scaling laws

These explain almost every trade in the app. Symbols: P power, f
frequency, B̂ flux amplitude, J current density, k_u window fill, A_c
core area, A_w window area, N turns.

<div class="eqs">

**Turns from flux.** N = k_f·√2·V / (2π f A_c B̂). k_f = 1 for a sine, up
to π/2 for a square wave (guitar rating). Twice the frequency or twice
the core area halves the turns.

**Area product.** A_p = A_wA_c ≈ 2k_fk_I·P / (4.44 f B̂ J k_u). The
primary takes about half the window. Linear size ∝ A_p^(1/4); weight ∝
A_p^(3/4).

**So weight** ∝ (k_fk_I·P / (f B̂ J k_u))^(3/4). Examples: f_pw 65 → 82
Hz saves 16 % weight; B̂ +20 % saves 13 %; J 2.5 → 3.5 A/mm² saves 22 %;
the square-wave guitar rating (k_fk_I = 2.22) costs 82 % more weight
than a sine rating at the same peak.

**Power density** P / weight ∝ P^(1/4)(f B̂ J k_u)^(3/4): big
transformers are more weight-efficient, and so are high flux, high J and
good fill.

**Primary inductance.** Ungapped: L = μ_0μ N² A_c/l_c. Gapped: L ≈
μ_0N²A_c/(l_g + l_c/μ). With N set by flux, L ∝ μ(NA_c)²/(A_cl_c), so an
ungapped push-pull core gives far more L than f_L needs.

**Low corner.** f_L = R_par/(2πL_p), R_par = R_src ∥ Z_aa. Lower source
resistance (triode, UL, cathode feedback, negative feedback) lowers f_L
without more turns.

**Leakage.** L_l ≈ μ_0N²·MLT·(Σb/3 + Σt)/(h·m²): N² turns, mean turn
length MLT, winding builds b and insulation gaps t, winding length h, m
primary–secondary interfaces. Interleaving m = 2 → 4 cuts leakage by 4.

**High corner.** f_H ≈ (R_src + R′\_L)/(2πL_l), and the resonance
1/(2π√(L_lC)) with shunt capacitance C ∝ m·(layer area)/(insulation
thickness).

**Losses.** Copper P_cu = ρJ²·V_cu; core P_fe = \[k_hfB̂^(β) +
(π²d²/6ρ)f²B̂² + k_ex(fB̂)^(1.5)\]·mass. Efficiency peaks when P_cu ≈
P_fe.

**Temperature.** ΔT ≈ P_loss/(h_cA_surf). At fixed J and B̂, losses grow
as size³ but surface as size², so ΔT ∝ size: larger transformers need
lower J.

</div>

### 3 · What each parameter does

Effect of **raising** each parameter with everything else fixed. ↑ more,
↓ less, ≈ little effect. "Size" means core and copper weight; "LF" means
bass at full power and f_L; "HF" means f_H and resonance.

<div class="scroll">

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

</div>

### 4 · Optimization recipes

<div class="recipes">

<div>

**Lightest core for the job**

- Raise f_pw to the lowest note you need at full power (82 Hz standard
  tuning).
- B_ac at 65–75 % of B_lim; peak 95 %.
- Rating depth 12 dB and a realistic duty; J 3–3.5 A/mm² if ΔT stays
  under the limit.
- Grain-oriented steel; stack 1.5–2 a; fill 85 %.
- Run "Compare cores and materials" and pick the knee of the curve.

</div>

<div>

**Most bass**

- Lower f_pw, keep B_ac moderate, and accept the weight (∝ f^(−3/4)).
- Lower the source resistance: UL tap, cathode winding, triode.
- Single-ended: more peak margin lets Auto close the gap for more L.

</div>

<div>

**Widest bandwidth**

- Fewer turns: higher f_pw or B_ac.
- More interleave sections (P–S–P–S–P), thin insulation, a short turn
  for the area (toroid; on a given lamination a deeper stack cuts turns
  faster than it lengthens each turn).
- Watch the capacitance: more sections add C and lower the resonance.

</div>

<div>

**Lowest distortion**

- More L at low level: higher μ_i (but mind DC imbalance), lower source
  resistance.
- Lower B_ac at the lowest frequency; a small gap linearizes
  single-ended cores.
- Check the THD columns at 0.1 W and 1 W in the comparison.

</div>

<div>

**Highest efficiency**

- Lower J (copper loss ∝ J²) and a larger core; balance copper and core
  loss.
- Thin laminations and lower B_ac cut core loss.

</div>

<div>

**Highest power density**

- High B_ac, high J, high fill and a toroid; temperature becomes the
  limit, so watch ΔT.

</div>

<div>

**Lowest cost**

- Non-oriented or GO EI with standard laminations, few sections, no
  exotic wire.
- Deeper stacks are cheaper than larger laminations for the same area.

</div>

</div>

### 5 · Guitar output transformers

- **Rating.** Clipped output: the flux per half cycle grows by k_f (1.31
  at 6 dB, 1.44 at 12 dB, π/2 for a square wave) and the output by k_I²
  (1.56P … 2P). Rhythm players at full overdrive for long stretches need
  the square-wave limit and 100 % duty; lead and clean players can use
  6–12 dB and less duty.
- **Bass.** Standard tuning E2 = 82 Hz, drop D 73 Hz, drop C 65 Hz,
  7-string B 62 Hz, bass VI E1 41 Hz. Full power below the lowest note
  is wasted weight.
- **Saturation as tone.** Classic guitar OTs run high flux and saturate
  slightly on low notes at full overdrive, which compresses and softens
  the bass. A B_ac % that is "too high" for hi-fi can be intentional
  here.
- **Reference.** A classic 50 W EL34 OT is EI-96 (3¾") with a ≈39 mm
  stack and a ≈3.6 kΩ plate-to-plate load: around 2 kg.
- **f_L.** Rarely matters: the turns the flux needs already give tens to
  hundreds of henries.

### 6 · Single-ended, push-pull, gap and DC

- **Single-ended.** The full DC flows in one direction, so the core
  needs a gap: B_dc = μ_0NI_dc/(l_g + l_c/μ). The gap sets L, and the
  material's μ barely matters; J_s and B_lim decide. Expect roughly
  twice the core of a push-pull of the same power.
- **Push-pull.** DC cancels, apart from imbalance (default 5 %).
  Ungapped cores give huge L, but high-μ alloys saturate on a few
  milliamps of imbalance, more so with more turns.
- **Gap modes.** Auto scans the gap for the largest L with the peak flux
  under the limit; Manual takes your gap; None means no gap and no
  residual.

### 7 · Bandwidth: leakage and capacitance

- Leakage ∝ N²: anything that cuts turns (higher f_pw, higher B_ac,
  larger A_c) helps.
- Interleaving divides leakage by m² but adds a capacitance per
  interface; the response card shows both.
- The winding-end correction (Rogowski) lowers calculated leakage by
  5–15 % for short, thick windings, in line with measurements.
- Pentode sources (high R_src) push f_H up but make the resonance peak;
  triode and UL damp it.

### 8 · Distortion

- The magnetizing current is nonlinear; its harmonics flow through R_src
  ∥ R_load. THD ≈ R_par·\|i_harm\|/V, so it rises at low frequency (i ∝
  1/f) and with source resistance.
- At very low flux the curve's flat foot (initial μ) and the Rayleigh
  hysteresis loop dominate, so THD at 0.1 W can be higher than at 1 W.
  High-μ_i materials help there.
- Near saturation THD rises steeply: that is the flux limit doing its
  job.
- A gap makes the core more linear but lowers L, so the magnetizing
  current rises.

### 9 · Heat, efficiency, power density

- ΔT comes from all losses over the outer surface. Larger cores run
  hotter at the same J; drop J with size.
- Guitar rating heating = time at full overdrive × full-overdrive
  losses + DC copper loss.
- Insertion loss is copper (R_p + R_s) against the load; damping factor
  is the load over the output resistance.

### 10 · Checks before you wind

- Fill under the limit with real wire and insulation (the window drawing
  is to scale).
- Peak flux under the limit at the lowest full-power frequency,
  including DC and imbalance.
- ΔT under the limit for the rated duty.
- f_H and the resonance peak with the real source resistance; leakage
  with the winding-end correction.
- Insulation rated for B+ plus the inductive swing (about 2–3 × B+ on a
  push-pull half primary).

The **Diagnostics** card (button in the section bar) runs these checks
on every change. Thresholds used:

<div class="scroll">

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

</div>

It also fails inputs that cannot be physical (B_lim above J_s, AC limit
above the peak limit, ID ≥ OD, negative insulation, a bobbin wall that
fills the window, single-ended DC with no gap) and repeats every
calculation warning, such as copper that does not fit the window.

### 11 · Tube lab, library and sessions

**Interpolation lab** (tube stage, second tab). Load a datasheet plot,
calibrate it with two known grid points, add a family of traces and drag
their points onto the curves. Then pick a model family and fit, or press
**Compare all models** to fit every family to the same points and see
the RMS and worst-point errors side by side.

<div class="scroll">

| Family                          | Law                                                                                                                                                   | Use it when                                                                                                                          |
|---------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------|
| Koren                           | physical: I_p from E_1 = (v_p/k_P) ln(1 + e^(k_P(1/μ + v_g1/√(k_VB + v²)))), I = 2E_1^(γ)/k_G1 (pentodes: the screen sets E_1, an arctan knee in v_p) | The default: 5–6 parameters, smooth, and it extrapolates sensibly where the load line leaves your traces.                            |
| Power law                       | I = K (v_g1 + v_x/μ + V_0)^(γ), pentodes × (1 − e^(−v_p/V_sat))(1 + λ v_p)                                                                              | A quick 4–6 parameter law; less accurate near cutoff and at the knee.                                                                |
| Polynomial surface (degree 2–4) | least squares of I^(2/3) in the control voltage and v_p (√v_p for pentodes), reweighted to current error                                              | Close inside the traced area. It can bend wrongly outside it: trace everything the load line visits, down to the knee and to cutoff. |
| Interpolated table              | monotone cubic along each plate trace and across the grid voltages                                                                                    | Exact on your data and nothing beyond it. Needs plate-curve traces at one screen voltage; other screen voltages shift it by μ_s.     |

</div>

More parameters always lower the error on the points; what matters is
the curve between and beyond them. A fitted model goes to the tube stage
with **Use the fitted model**, keeping the plate and screen ratings and
heater of the tube in use.

**Tube library** (third tab). Save the current tube, or any fitted model
from the lab, with a name and notes. A saved tube appears in the tube
selector under *Your library*; tubes fitted in the lab keep their traces
and calibrated image, so **Open in lab** brings them back for refitting.
In the installed desktop app with full access, each tube is a file
`name.tube.json` in the library folder (default
`~/Documents/Transformer Designer/Tube library`); delete moves the file
to the Trash. In a browser the library is kept in this browser, and
Export / Import move tubes as files.

**Sessions** (Notes and files). A session file `name.txsession.json`
holds every design (all output and power transformer cases), the
amplifier topology, your settings and the plot images. In the desktop
app it is written to the sessions folder (default
`~/Documents/Transformer Designer/Sessions`) and listed there to reopen;
in a browser it is downloaded, and opened again with **Open session
file**. Both folders are set in Settings → Files & folders.

</div>
