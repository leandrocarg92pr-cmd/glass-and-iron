// ===== User manual: workflow, scaling laws and optimization recipes =====
const MANUAL_HTML = `
<div class="man">
<nav class="mantoc" aria-label="Manual contents">
  <a href="#" data-go="man-flow">1 · Workflow</a><a href="#" data-go="man-laws">2 · Scaling laws</a><a href="#" data-go="man-table">3 · What each parameter does</a>
  <a href="#" data-go="man-recipes">4 · Optimization recipes</a><a href="#" data-go="man-guitar">5 · Guitar output transformers</a><a href="#" data-go="man-se-pp">6 · SE, PP, gap and DC</a>
  <a href="#" data-go="man-hf">7 · Bandwidth: leakage and capacitance</a><a href="#" data-go="man-dist">8 · Distortion</a><a href="#" data-go="man-heat">9 · Heat, efficiency, power density</a><a href="#" data-go="man-checks">10 · Checks before you wind</a><a href="#" data-go="man-tubes">11 · Tube lab, library and sessions</a><a href="#" data-go="man-fom">12 · Figures of merit</a><a href="#" data-go="man-spice">13 · SPICE models and validation</a><a href="#" data-go="man-refs">14 · References</a>
</nav>

<h3 data-sec="man-flow">1 · Workflow</h3>
<p>Work top to bottom; each step uses only what is fixed above it.</p>
<ol>
<li><b>Tube stage</b> (output transformers): tube, B+, idle current, plate load, screen feed, cathode winding and two drive sliders. The screen feed is a fixed supply (pentode), an ultralinear tap on the primary (screen DC from B+), a separate screen winding of ratio x with its own supply V_s, or triode connection; the plotted connection curves and every result follow it, and the rebuild button adds the screen windings G2a/G2b to the transformer. <b>Maximum drive</b> is the full-drive design point: the transformer, the power transformer link and Diagnostics all use it. <b>Drive level</b> runs from 0 to that maximum for exploring; the tables show both columns. The grid-current onset (the drive at which V_g1k first reaches 0 V) is marked on the maximum slider, and "Hold maximum at grid-current onset" keeps the maximum there as the operating point moves. With "Feed the transformer" ticked the stage sets power, load, DC and source resistance continuously; "Apply windings to the transformer" rebuilds the winding list (taps, cathode windings, currents) once.</li>
<li><b>Specification</b> (Specification and material card): output power, load, speaker load, lowest full-power frequency f<sub>pw</sub>, rating (guitar or sine), f<sub>L</sub> target.</li>
<li><b>Material</b>: J<sub>s</sub>, permeability, loss and your usable flux limit B<sub>lim</sub>. The AC flux and the peak flux are set as percentages of B<sub>lim</sub>, so changing material keeps the same margin.</li>
<li><b>Turns</b>: the larger of the flux rule and the f<sub>L</sub> rule. For push-pull output transformers the flux rule almost always wins.</li>
<li><b>Core</b>: in the <b>Optimization</b> section, "Find the lightest core" or "Find the smallest core" (outside volume), across the ticked materials, sizes and stacks, designed as specified; or "Compare cores and materials" (weight or volume against bass, with losses, efficiency, inductance and low-level THD).</li>
<li><b>Recipes</b> (top of the combined search): one click fills in the limits and the aim and runs the search. Output transformers: Guitar amp (lightest, 70 Hz to 10 kHz, 85 % efficiency), Hi-fi bandwidth (lightest, 20 Hz to 40 kHz, at most 1 dB peaking), 92 % efficiency (lightest), Low distortion (lowest THD at full power within 1.5 times the present weight), Smallest box (85 % efficiency). Power transformers: Lightest (85 % efficiency, 10 % regulation), Stiff supply and Cool running (lowest regulation or temperature rise within 1.5 times the present weight), Smallest box (85 % efficiency). What the search may change is left as you set it, every limit stays editable, and "Back to my own limits" returns the ones you had.</li>
<li><b>Combined search</b> (same section): tick the limits the design must meet (weight, volume, efficiency, temperature rise, the −3 dB corners, HF peaking, insertion loss, damping factor, inductances, THD; for power transformers regulation and no-load current), set each as at most or at least, and choose the one figure to make lowest or highest. One button then tries core material, size and stack, interleaving (build orders with different numbers of sections), flux density and current density; untick whatever must stay as it is. Window fill, peak flux and ΔT<sub>max</sub> are always enforced. "Use" applies a row, and the design before it can be restored. If nothing meets every limit, the closest designs are listed with what each misses, and a table shows how many designs met each limit and the best value seen, which tells you which limit to relax. For a bandwidth window, tick both −3 dB rows and set their directions.</li>
<li><b>Diagnostics</b>: the card at the top of the design section (button in the section bar) grades the result against good practice and flags inputs that make no sense.</li>
<li><b>Gap</b> (single-ended): Auto gives the most inductance that keeps B<sub>dc</sub> + B<sub>ac</sub> under the peak limit.</li>
<li><b>Wire and build</b>: wire from current density J, layers and sections from the build order, interleaving for leakage.</li>
<li><b>Analysis</b>: frequency response, B–H swing, magnetizing current, distortion, efficiency against input level and against frequency, losses and heat. The analysis sliders (frequency and input) are shared by these cards and follow the design frequency.</li>
</ol>

<h3 data-sec="man-laws">2 · Scaling laws</h3>
<p>These explain almost every trade in the app. Symbols: P power, f frequency, B̂ flux amplitude, J current density, k<sub>u</sub> window fill, A<sub>c</sub> core area, A<sub>w</sub> window area, N turns.</p>
<div class="eqs">
<p><b>Turns from flux.</b> N = k<sub>f</sub>·√2·V / (2π f A<sub>c</sub> B̂). k<sub>f</sub> = 1 for a sine, up to π/2 for a square wave (guitar rating). Twice the frequency or twice the core area halves the turns.</p>
<p><b>Area product.</b> A<sub>p</sub> = A<sub>w</sub>A<sub>c</sub> ≈ 2k<sub>f</sub>k<sub>I</sub>·P / (4.44 f B̂ J k<sub>u</sub>). The primary takes about half the window. Linear size ∝ A<sub>p</sub><sup>1/4</sup>; weight ∝ A<sub>p</sub><sup>3/4</sup>.</p>
<p><b>So weight</b> ∝ (k<sub>f</sub>k<sub>I</sub>·P / (f B̂ J k<sub>u</sub>))<sup>3/4</sup>. Examples: f<sub>pw</sub> 65 → 82 Hz saves 16 % weight; B̂ +20 % saves 13 %; J 2.5 → 3.5 A/mm² saves 22 %; the square-wave guitar rating (k<sub>f</sub>k<sub>I</sub> = 2.22) costs 82 % more weight than a sine rating at the same peak.</p>
<p><b>Power density</b> P / weight ∝ P<sup>1/4</sup>(f B̂ J k<sub>u</sub>)<sup>3/4</sup>: big transformers are more weight-efficient, and so are high flux, high J and good fill.</p>
<p><b>Primary inductance.</b> Ungapped: L = μ<sub>0</sub>μ N² A<sub>c</sub>/l<sub>c</sub>. Gapped: L ≈ μ<sub>0</sub>N²A<sub>c</sub>/(l<sub>g</sub> + l<sub>c</sub>/μ). With N set by flux, L ∝ μ(NA<sub>c</sub>)²/(A<sub>c</sub>l<sub>c</sub>), so an ungapped push-pull core gives far more L than f<sub>L</sub> needs.</p>
<p><b>Low corner.</b> f<sub>L</sub> = R<sub>par</sub>/(2πL<sub>p</sub>), R<sub>par</sub> = R<sub>src</sub> ∥ Z<sub>aa</sub>. Lower source resistance (triode, UL, cathode feedback, negative feedback) lowers f<sub>L</sub> without more turns.</p>
<p><b>Leakage.</b> L<sub>l</sub> ≈ μ<sub>0</sub>N²·MLT·(Σb/3 + Σt)/(h·m²): N² turns, mean turn length MLT, winding builds b and insulation gaps t, winding length h, m primary–secondary interfaces. Interleaving m = 2 → 4 cuts leakage by 4.</p>
<p><b>High corner.</b> f<sub>H</sub> ≈ (R<sub>src</sub> + R′<sub>L</sub>)/(2πL<sub>l</sub>), and the resonance 1/(2π√(L<sub>l</sub>C)) with shunt capacitance C ∝ m·(layer area)/(insulation thickness). Almost all of an output transformer's capacitance is charged by the primary's high voltage, so it sits across the primary, ahead of the leakage. With a high-impedance (pentode) source the corner is then about 1/(2πC·R<sub>src</sub> ∥ R′<sub>L</sub>).</p>
<p><b>Losses.</b> Copper P<sub>cu</sub> = ρJ²·V<sub>cu</sub>; core P<sub>fe</sub> = [k<sub>h</sub>fB̂<sup>β</sup> + (π²d²/6ρ)f²B̂² + k<sub>ex</sub>(fB̂)<sup>1.5</sup>]·mass. Efficiency peaks when P<sub>cu</sub> ≈ P<sub>fe</sub>.</p>
<p><b>Temperature.</b> ΔT ≈ P<sub>loss</sub>/(h<sub>c</sub>A<sub>surf</sub>). At fixed J and B̂, losses grow as size³ but surface as size², so ΔT ∝ size: larger transformers need lower J.</p>
</div>

<h3 data-sec="man-table">3 · What each parameter does</h3>
<p>Effect of <b>raising</b> each parameter with everything else fixed. ↑ more, ↓ less, ≈ little effect. "Size" means core and copper weight; "LF" means bass at full power and f<sub>L</sub>; "HF" means f<sub>H</sub> and resonance.</p>
<div class="scroll"><table class="res mant">
<tr><th>Raise…</th><th>Size</th><th>Efficiency</th><th>LF</th><th>HF</th><th>Distortion</th><th>ΔT</th><th>Notes</th></tr>
<tr><td>Output power P</td><td>↑ (P<sup>3/4</sup>)</td><td>≈</td><td>≈</td><td>↓</td><td>≈</td><td>↑</td><td>more volts: more turns per core, more leakage</td></tr>
<tr><td>Plate load Z<sub>aa</sub></td><td>↑ slight</td><td>≈</td><td>↓ (needs more L)</td><td>≈ leakage ∝ Z, but so is R; capacitance matters more</td><td>≈</td><td>≈</td><td>V = √(PZ): turns ∝ √Z, current ∝ 1/√Z</td></tr>
<tr><td>Source resistance R<sub>src</sub></td><td>≈</td><td>≈</td><td>↓ (f<sub>L</sub> ↑)</td><td>↑ corner, but a peakier resonance</td><td>↑</td><td>≈</td><td>pentode ≫ UL &gt; triode / cathode feedback</td></tr>
<tr><td>Lowest full-power f<sub>pw</sub></td><td>↓ (f<sup>−3/4</sup>)</td><td>↑</td><td>↓ bass headroom</td><td>↑ (fewer turns)</td><td>↑ at the lowest notes</td><td>↓</td><td>the main size lever for guitar OTs</td></tr>
<tr><td>B<sub>ac</sub> % of B<sub>lim</sub></td><td>↓</td><td>≈ (more core loss, less copper)</td><td>↓ headroom, earlier saturation</td><td>↑</td><td>↑ near saturation</td><td>≈</td><td>guitar OTs run high and saturate a little by design</td></tr>
<tr><td>Peak flux % of B<sub>lim</sub></td><td>↓ (SE: smaller gap)</td><td>≈</td><td>↑ L (SE)</td><td>≈</td><td>↑ near the knee</td><td>≈</td><td>margin for DC, imbalance and line overvoltage</td></tr>
<tr><td>Material B<sub>lim</sub>, J<sub>s</sub></td><td>↓</td><td>≈</td><td>↑</td><td>↑</td><td>≈</td><td>≈</td><td>GO 1.6 T &gt; M19 1.45 T &gt; 50 % Ni 1.2 T &gt; 80 % Ni 0.6 T</td></tr>
<tr><td>Initial permeability μ<sub>i</sub></td><td>≈</td><td>≈</td><td>↑ (ungapped)</td><td>≈</td><td>↓ at low level</td><td>≈</td><td>but high μ saturates on DC imbalance</td></tr>
<tr><td>Lamination thickness</td><td>≈</td><td>↓ (eddy loss ∝ d²)</td><td>≈</td><td>↓ (μ rolls off sooner)</td><td>≈</td><td>↑</td><td>0.35 mm for audio; 0.1 mm for wideband</td></tr>
<tr><td>Overdrive depth</td><td>↑</td><td>↓</td><td>↓ headroom</td><td>≈</td><td>—</td><td>↑</td><td>flux ×1.31 (6 dB) … ×π/2 (square)</td></tr>
<tr><td>Time at full overdrive</td><td>↑ (wire)</td><td>↓</td><td>≈</td><td>≈</td><td>≈</td><td>↑</td><td>heating only; flux is set by the peak</td></tr>
<tr><td>f<sub>L</sub> target (lower)</td><td>↑ only if it binds</td><td>↓</td><td>↑</td><td>↓</td><td>↓</td><td>↑</td><td>usually does not bind for PP</td></tr>
<tr><td>Current density J</td><td>↓ (J<sup>−3/4</sup>)</td><td>↓</td><td>≈</td><td>↑ (thinner build)</td><td>≈</td><td>↑</td><td>2.5 A/mm² continuous; 3–4 if ΔT allows</td></tr>
<tr><td>Window fill limit</td><td>↓</td><td>≈</td><td>≈</td><td>≈</td><td>≈</td><td>≈</td><td>above 85 % is hard to wind on a bobbin</td></tr>
<tr><td>Stack S/a (deeper, same lamination)</td><td>≈ (more iron, less copper)</td><td>↑ (fewer turns)</td><td>↑</td><td>↑ (fewer turns outweigh the longer turn)</td><td>≈</td><td>≈</td><td>1–2 typical; 1.25–1.5 a good default</td></tr>
<tr><td>Interleave sections m</td><td>↑ slight (insulation)</td><td>≈</td><td>≈</td><td>↑ (L<sub>l</sub> ∝ 1/m²) until C takes over</td><td>≈</td><td>≈</td><td>more C, more labour; 2–3 sections for guitar</td></tr>
<tr><td>Insulation thickness</td><td>↑</td><td>≈</td><td>≈</td><td>↓ leakage up, C down</td><td>≈</td><td>≈</td><td>set by voltage rating</td></tr>
<tr><td>Gap (SE)</td><td>≈</td><td>≈</td><td>↓ L</td><td>≈</td><td>↓ (linearizes), ↑ at very low L</td><td>≈</td><td>Auto: largest L that keeps the peak in limits</td></tr>
<tr><td>DC imbalance (PP)</td><td>≈</td><td>≈</td><td>↓ (B<sub>dc</sub> eats headroom)</td><td>≈</td><td>↑ (even harmonics)</td><td>≈</td><td>worst with high-μ, ungapped cores</td></tr>
<tr><td>UL tap / cathode winding</td><td>≈</td><td>≈</td><td>↑ (lower R<sub>src</sub>)</td><td>↑</td><td>↓</td><td>≈</td><td>extra windings need coupling; interleave them</td></tr>
<tr><td>Toroid instead of EI</td><td>↓ (higher B, no gap)</td><td>↑</td><td>↑</td><td>↑ (short MLT, wound all round)</td><td>↓</td><td>≈</td><td>no gap: avoid with DC (SE)</td></tr>
</table></div>

<h3 data-sec="man-recipes">4 · Optimization recipes</h3>
<div class="recipes">
<div><b>Lightest core for the job</b><ul>
<li>Raise f<sub>pw</sub> to the lowest note you need at full power (82 Hz standard tuning).</li>
<li>B<sub>ac</sub> at 65–75 % of B<sub>lim</sub>; peak 95 %.</li>
<li>Rating depth 12 dB and a realistic duty; J 3–3.5 A/mm² if ΔT stays under the limit.</li>
<li>Grain-oriented steel; stack 1.5–2 a; fill 85 %.</li>
<li>Run "Compare cores and materials" (Optimization section) and pick the knee of the curve.</li></ul></div>
<div><b>Most bass</b><ul>
<li>Lower f<sub>pw</sub>, keep B<sub>ac</sub> moderate, and accept the weight (∝ f<sup>−3/4</sup>).</li>
<li>Lower the source resistance: UL tap, cathode winding, triode.</li>
<li>Single-ended: more peak margin lets Auto close the gap for more L.</li></ul></div>
<div><b>Widest bandwidth</b><ul>
<li>Fewer turns: higher f<sub>pw</sub> or B<sub>ac</sub>.</li>
<li>More interleave sections (P–S–P–S–P), thin insulation, a short turn for the area (toroid; on a given lamination a deeper stack cuts turns faster than it lengthens each turn).</li>
<li>Watch the capacitance: more sections add C and lower the resonance.</li></ul></div>
<div><b>Lowest distortion</b><ul>
<li>More L at low level: higher μ<sub>i</sub> (but mind DC imbalance), lower source resistance.</li>
<li>Lower B<sub>ac</sub> at the lowest frequency; a small gap linearizes single-ended cores.</li>
<li>Check the THD columns at 0.1 W and 1 W in the comparison.</li></ul></div>
<div><b>Highest efficiency</b><ul>
<li>Lower J (copper loss ∝ J²) and a larger core; balance copper and core loss.</li>
<li>Thin laminations and lower B<sub>ac</sub> cut core loss.</li></ul></div>
<div><b>Highest power density</b><ul>
<li>High B<sub>ac</sub>, high J, high fill and a toroid; temperature becomes the limit, so watch ΔT.</li></ul></div>
<div><b>Lowest cost</b><ul>
<li>Non-oriented or GO EI with standard laminations, few sections, no exotic wire.</li>
<li>Deeper stacks are cheaper than larger laminations for the same area.</li></ul></div>
</div>

<h3 data-sec="man-guitar">5 · Guitar output transformers</h3>
<ul>
<li><b>Rating.</b> Clipped output: the flux per half cycle grows by k<sub>f</sub> (1.31 at 6 dB, 1.44 at 12 dB, π/2 for a square wave) and the output by k<sub>I</sub>² (1.56P … 2P). Rhythm players at full overdrive for long stretches need the square-wave limit and 100 % duty; lead and clean players can use 6–12 dB and less duty.</li>
<li><b>Bass.</b> Standard tuning E2 = 82 Hz, drop D 73 Hz, drop C 65 Hz, 7-string B 62 Hz, bass VI E1 41 Hz. Full power below the lowest note is wasted weight.</li>
<li><b>Saturation as tone.</b> Classic guitar OTs run high flux and saturate slightly on low notes at full overdrive, which compresses and softens the bass. A B<sub>ac</sub> % that is "too high" for hi-fi can be intentional here.</li>
<li><b>Reference.</b> A classic 50 W EL34 OT is EI-96 (3¾") with a ≈39 mm stack and a ≈3.6 kΩ plate-to-plate load: around 2 kg.</li>
<li><b>f<sub>L</sub>.</b> Rarely matters: the turns the flux needs already give tens to hundreds of henries.</li>
</ul>

<h3 data-sec="man-se-pp">6 · Single-ended, push-pull, gap and DC</h3>
<ul>
<li><b>Single-ended.</b> The full DC flows in one direction, so the core needs a gap: B<sub>dc</sub> = μ<sub>0</sub>NI<sub>dc</sub>/(l<sub>g</sub> + l<sub>c</sub>/μ). The gap sets L, and the material's μ barely matters; J<sub>s</sub> and B<sub>lim</sub> decide. Expect roughly twice the core of a push-pull of the same power.</li>
<li><b>Push-pull.</b> DC cancels, apart from imbalance (default 5 %). Ungapped cores give huge L, but high-μ alloys saturate on a few milliamps of imbalance, more so with more turns.</li>
<li><b>Gap modes.</b> Auto scans the gap for the largest L with the peak flux under the limit; Manual takes your gap; None means no gap and no residual.</li>
</ul>

<h3 data-sec="man-hf">7 · Bandwidth: leakage and capacitance</h3>
<ul>
<li>Leakage ∝ N²: anything that cuts turns (higher f<sub>pw</sub>, higher B<sub>ac</sub>, larger A<sub>c</sub>) helps.</li>
<li>Interleaving divides leakage by m² but adds a capacitance per interface; the response card shows both.</li>
<li>The winding-end correction (Rogowski) lowers calculated leakage by 5–15 % for short, thick windings, in line with measurements.</li>
<li>Pentode sources (high R<sub>src</sub>) push f<sub>H</sub> up but make the resonance peak; triode and UL damp it.</li>
</ul>

<p><b>Zobel network</b> (card under the frequency response). A resistor and capacitor in series across the load, or across the whole primary. Choose the load model: a resistor, or a speaker voice coil (R<sub>e</sub> in series with L<sub>e</sub>). For a coil, "Calculate R and C" starts from R = R<sub>e</sub> and C = L<sub>e</sub> / R<sub>e</sub>² (on the primary side, R = n²R<sub>e</sub> and C = L<sub>e</sub> / (n²R<sub>e</sub>²)), which makes the coil and network together look resistive, and then, if the response peaks with that speaker, searches around those values with the transformer included for the widest response that stays within 0.2 dB above and 0.5 dB below the 1 kHz level up to 20 kHz while keeping the load on the tubes above 60 % of nominal; if no single pair does, it gives the closest. For a resistive load it searches for the widest response with at most 0.2 dB of peaking, and says so if there is no peak. HF peaking, here and in the headline response table, is measured from the 1 kHz level. The card plots the response and the impedance the tubes see, with and without the network, and gives the resistor dissipation and capacitor peak voltage for a full-power sine; with a network on, the main response plot shows the result too. The voice coil model has no mechanical resonance or eddy-current losses, and the headline figures, diagnostics, optimization and SPICE export keep the resistive load without a network.</p>
<h3 data-sec="man-dist">8 · Distortion</h3>
<ul>
<li>The magnetizing current is nonlinear; its harmonics flow through R<sub>src</sub> ∥ R<sub>load</sub>. THD ≈ R<sub>par</sub>·|i<sub>harm</sub>|/V, so it rises at low frequency (i ∝ 1/f) and with source resistance.</li>
<li>At very low flux the curve's flat foot (initial μ) and the Rayleigh hysteresis loop dominate, so THD at 0.1 W can be higher than at 1 W. High-μ<sub>i</sub> materials help there.</li>
<li>Near saturation THD rises steeply: that is the flux limit doing its job.</li>
<li>A gap makes the core more linear but lowers L, so the magnetizing current rises.</li>
</ul>

<h3 data-sec="man-heat">9 · Heat, efficiency, power density</h3>
<ul>
<li>ΔT comes from all losses over the outer surface. Larger cores run hotter at the same J; drop J with size.</li>
<li>Guitar rating heating = time at full overdrive × full-overdrive losses + DC copper loss.</li>
<li>Insertion loss is copper (R<sub>p</sub> + R<sub>s</sub>) against the load; damping factor is the load over the output resistance.</li>
</ul>

<h3 data-sec="man-checks">10 · Checks before you wind</h3>
<ul>
<li>Fill under the limit with real wire and insulation (the window drawing is to scale).</li>
<li>Peak flux under the limit at the lowest full-power frequency, including DC and imbalance.</li>
<li>ΔT under the limit for the rated duty.</li>
<li>f<sub>H</sub> and the resonance peak with the real source resistance; leakage with the winding-end correction.</li>
<li>Insulation rated for B+ plus the inductive swing (about 2–3 × B+ on a push-pull half primary).</li>
</ul>
<p>The <b>Diagnostics</b> card (button in the section bar) runs these checks on every change. Hover over (or tab to) a row for what drives it, how to fix it and which parameters it depends on. </p>
<p>Each check gets one of five codes. <b>Blue</b>: fine, with room to spare. <b>Green</b>: fine, near the limit. <b>Yellow</b>: acceptable but under spec. <b>Red</b>: significantly under spec. <b>Black</b>: a hazard, an absolute maximum broken (power, voltage, current or temperature), where the part can fail catastrophically. Only checks with an absolute maximum can turn black. A sixth code, <b>Rainbow</b>, marks a nonsensical read: an input that cannot be physical, a value that is not a number, or a result outside physics (efficiency above 100 %, negative inductance); it ranks above black, because while it stands no other number can be trusted. Thresholds used:</p>
<div class="scroll"><table class="res mant">
<tr><th>Check</th><th>Blue</th><th>Green</th><th>Yellow</th><th>Red</th><th>Black</th></tr>
<tr><td>Temperature rise</td><td>≤ 30 °C</td><td>≤ 40 °C (and your limit)</td><td>≤ 55 °C</td><td>≤ 65 °C</td><td>&gt; 65 °C (class A insulation, 40 °C ambient)</td></tr>
<tr><td>Efficiency at full power (≥ 20 W; lower bands at lower power)</td><td>≥ 93 %</td><td>≥ 90 %</td><td>≥ 85 %</td><td>below</td><td>—</td></tr>
<tr><td>Insertion loss (OPT)</td><td>≤ 0.3 dB</td><td>≤ 0.5 dB</td><td>≤ 1 dB</td><td>&gt; 1 dB</td><td>—</td></tr>
<tr><td>Current density</td><td>≤ 2.5 A/mm²</td><td>≤ 3 A/mm²</td><td>≤ 4.5 A/mm²</td><td>≤ 8 A/mm²</td><td>&gt; 8 A/mm²</td></tr>
<tr><td>Window fill (EI build / width)</td><td>≤ 75 %</td><td>≤ 85 %</td><td>≤ 95 %</td><td>&gt; 95 % (&gt; 100 % does not fit)</td><td>—</td></tr>
<tr><td>Layer-to-layer stress</td><td>≤ 3 kV/mm</td><td>≤ 5 kV/mm</td><td>≤ 8 kV/mm</td><td>≤ 12 kV/mm</td><td>&gt; 12 kV/mm</td></tr>
<tr><td>Peak flux</td><td>≤ 0.9 × your limit</td><td>≤ your limit</td><td>≤ 1.1 × your limit</td><td>≤ 0.97 J<sub>s</sub></td><td>&gt; 0.97 J<sub>s</sub> (saturation)</td></tr>
<tr><td>Magnetizing ÷ load current at f<sub>pw</sub></td><td>≤ 15 %</td><td>≤ 30 %</td><td>≤ 45 %</td><td>&gt; 45 %</td><td>—</td></tr>
<tr><td>Low −3 dB</td><td>≤ 0.35 f<sub>pw</sub></td><td>≤ ½ f<sub>pw</sub></td><td>≤ f<sub>pw</sub></td><td>&gt; f<sub>pw</sub></td><td>—</td></tr>
<tr><td>High −3 dB</td><td>≥ 30 kHz</td><td>≥ 20 kHz</td><td>≥ 10 kHz (enough for guitar)</td><td>&lt; 10 kHz</td><td>—</td></tr>
<tr><td>HF resonance peak</td><td>≤ 0.5 dB</td><td>≤ 1 dB</td><td>≤ 3 dB</td><td>&gt; 3 dB</td><td>—</td></tr>
<tr><td>R<sub>ac</sub>/R<sub>dc</sub> at 20 kHz</td><td>≤ 1.2</td><td>≤ 1.5</td><td>≤ 3</td><td>&gt; 3</td><td>—</td></tr>
<tr><td>Plate, screen, preamp and driver dissipation</td><td>≤ 60 % of rating</td><td>≤ 70 %</td><td>≤ 85 %</td><td>≤ 100 %</td><td>&gt; 100 %</td></tr>
<tr><td>Plate voltage (DC and peak), cathode current (DC and peak), screen voltage</td><td>≤ 80 % of maximum</td><td>≤ 92 %</td><td>≤ 100 %</td><td>—</td><td>&gt; 100 %</td></tr>
<tr><td>R<sub>k</sub> or zener dissipation</td><td>≤ 40 % of rating</td><td>≤ 50 %</td><td>≤ 75 %</td><td>≤ 100 %</td><td>&gt; 100 %</td></tr>
<tr><td>Preamp and driver headroom</td><td>≥ 6 dB</td><td>≥ 3 dB</td><td>≥ 0 dB</td><td>&lt; 0 dB (clips)</td><td>—</td></tr>
<tr><td>Preamp and driver heater–cathode voltage</td><td>≤ 60 % of maximum</td><td>≤ 80 %</td><td>≤ 95 %</td><td>≤ 100 %</td><td>&gt; 100 %</td></tr>
<tr><td>Mains: no-load current, regulation</td><td>≤ 5 %, ≤ 6 %</td><td>≤ 10 %, ≤ 10 %</td><td>≤ 18 %, ≤ 15 %</td><td>above</td><td>—</td></tr>
<tr><td>Mains: peak flux at +10 % line</td><td>≤ 0.85 J<sub>s</sub></td><td>≤ 0.92 J<sub>s</sub></td><td>≤ 0.95 J<sub>s</sub></td><td>≤ J<sub>s</sub></td><td>&gt; J<sub>s</sub></td></tr>
</table></div>
<p>It also fails inputs that cannot be physical (B<sub>lim</sub> above J<sub>s</sub>, AC limit above the peak limit, ID ≥ OD, negative insulation, a bobbin wall that fills the window, single-ended DC with no gap) and repeats every calculation warning, such as copper that does not fit the window.</p>
<h3 data-sec="man-tubes">11 · Tube lab, library and sessions</h3>
<p><b>Tube stage tabs</b>, in the order the decisions are made: <b>Connection</b> (topology, tube and model, screen feed, UL tap and cathode winding, bias, input network, with the schematic beside them), <b>Load line and quiescent point</b> (B+, idle current, load, drive, the feed to the transformer), <b>Preamp</b>, <b>Driver</b> and <b>Voltage gain</b>, <b>Interpolation lab</b> and <b>Tube library</b> (to bring in or refit a tube, then go back to Connection), and <b>Analysis</b> last (power, distortion, dissipation, bias and input network, small-signal figures).</p>
<p><b>Class AB design</b> (Analysis tab, push-pull). Ideal straight-line tubes with the per-tube load R<sub>B</sub> = Z<sub>aa</sub>/4, plate-to-cathode supply E<sub>b</sub>, α* = 2I<sub>q</sub>R<sub>B</sub>/E<sub>b</sub> and drive level α = v̂/E<sub>b</sub>, from 0 to ᾱ = 1 − V<sub>kn</sub>/E<sub>b</sub> (V<sub>kn</sub>, I<sub>kn</sub>: knee voltage and current). Output P = α²E<sub>b</sub>²/(2R<sub>B</sub>). Dissipation per tube P<sub>D</sub> = E<sub>b</sub>I<sub>q</sub>(1 − α²/2α*) for α ≤ α*, and above it P<sub>D</sub> = E<sub>b</sub>I<sub>q</sub>[(2/π) asin(α*/α) + (2/πα*)√(α² − (α*)²) − α²/2α*]. Efficiency η = P/(2P<sub>D</sub> + P). Class A lasts the fraction α*/ᾱ of the signal, (α*/ᾱ)² of the power. For α* ≤ 1/π, P<sub>D</sub> has a local maximum at α′ = (√2/π)√(1 + √(1 − π²(α*)²)), where P<sub>D</sub> = E<sub>b</sub>I<sub>q</sub> f(α*) and f = asin(πα*)/π + (1 + √(1 − π²(α*)²))/(π²α*). Only for α* &lt; α*<sub>crit</sub> = 0.23065 does it exceed the idle value E<sub>b</sub>I<sub>q</sub>. <i>Design from the dissipation:</i> with a reference dissipation P<sub>ref</sub> per tube (normally the plate rating), for p<sub>0</sub>P<sub>ref</sub> at idle and p<sub>max</sub>P<sub>ref</sub> at the worst drive (p<sub>max</sub> &gt; p<sub>0</sub>), solve f(α*) = p<sub>max</sub>/p<sub>0</sub>; then E<sub>b</sub> = (p<sub>0</sub>P<sub>ref</sub>/α*I<sub>kn</sub>)[1 + √(1 − 2α*V<sub>kn</sub>I<sub>kn</sub>/p<sub>0</sub>P<sub>ref</sub>)], I<sub>q</sub> = p<sub>0</sub>P<sub>ref</sub>/E<sub>b</sub> and Z<sub>aa</sub> = 4(E<sub>b</sub> − V<sub>kn</sub>)/I<sub>kn</sub>. The card draws these against the full simulation at the same α; its efficiency counts the plate supply only. The selector above the plot shows both models or either one.</p>
<p><b>Bias.</b> Fixed bias returns each grid to a negative supply. Cathode bias puts R<sub>k</sub> (bypassed by C<sub>k</sub>) under the cathode: the grids return to ground, V<sub>g1k</sub> = −V<sub>k</sub> and the plates and screens see B+ − V<sub>k</sub>, so the load line is drawn in plate-to-cathode volts (also whenever a cathode winding moves the cathode, so the datasheet curves, the V<sub>g1k</sub> = 0 boundary and the locus share one axis). In push-pull the bias part (bias supply, R<sub>k</sub> ∥ C<sub>k</sub> or zener) is shared or separate for each tube. A zener in the cathode holds V<sub>k</sub> fixed (its dynamic resistance r<sub>z</sub> and an optional capacitor set its small-signal impedance). Leave R<sub>k</sub> or V<sub>z</sub> blank to make the idle current the decision and the part follow; type a value to make the part the decision and the idle current follow. Under drive the bypass capacitor holds V<sub>k</sub> at R<sub>k</sub> × the average cathode current, which rises in class AB: the bias shifts more negative and the output falls (the app iterates this at each drive level). A zener does not shift.</p>
<p><b>Maximum ratings on the plots.</b> The output, driver and preamp load-line plots draw the tube’s maximum plate voltage as a vertical line and its maximum cathode current as horizontal lines (solid: DC average; dashed: peak). The plate voltage and DC current maximums limit averages, so the instantaneous locus may cross them during a cycle; the table under the plot gives the average and peak cathode current (plate plus screen) to compare, while the horizontal line on a pentode plot ignores the screen current. Values come from TDSL and manufacturer datasheets, can be edited under <b>Model and ratings</b>, and stay blank where none is on file: most tubes publish no peak figure.</p>
<p><b>Plate voltage and cathode current in Diagnostics.</b> The output, preamp and driver stages are each checked four ways. Plate voltage: plate-to-cathode at idle against the DC maximum. Peak plate voltage: the highest value reached at full drive against the peak maximum. DC cathode current (plate plus screen): the larger of the idle value and the average at full drive. Peak cathode current: the highest instantaneous value at full drive. Where no rating is on file the row only reports the value, in grey; type the rating under <b>Model and ratings</b> to have it graded. The few peak plate voltage figures on file are mostly television pulse ratings, so passing that row says little about an audio stage. The 6V6 carries no cathode current figure: the 35 or 40 mA found in some tables belongs to triode-connected television vertical deflection service.</p>
<p><b>Input network and response.</b> Driver output resistance → coupling C<sub>c</sub> → grid leak R<sub>g</sub> → grid stopper R<sub>gs</sub> → the grid, loaded by C<sub>in</sub> + C<sub>ga</sub>(1 + |A|) (Miller). Blank C<sub>in</sub>, C<sub>ga</sub> and R<sub>g</sub> max take typical datasheet values for the built-in tubes. The cathode part adds (1 + μ)Z<sub>k</sub> to the source the transformer sees below the bypass corner (single-ended, or one per tube in push-pull; a shared push-pull cathode carries no differential signal). The response card shows the transformer, the tube stage, or both combined: when the stage feeds the transformer the combination is coupled (the transformer driven through that source impedance), then multiplied by the input network.</p>

<p><b>Driver and voltage gain.</b> The <b>Driver</b> tab (after the load line, before the lab and library) chooses the stage that feeds the output grids. Its outputs must match what the output stage takes: a single-ended stage takes one grid signal (common cathode), a push-pull stage takes two antiphase signals (long-tailed pair, or cathodyne). Options that do not fit, or that come later (a common-cathode stage into an interstage transformer with a split secondary, floating paraphase), are listed but disabled. Coupling is capacitive now; DC and transformer coupling are reserved in the same layout. Each output is loaded by the output stage's grid leak R<sub>g</sub>; the driver's output resistance becomes the source resistance of the output stage's input network. The app solves the DC operating point of every triode, the small-signal gain to each output, the output resistances and the balance, the largest clean output (the input at which a triode draws grid current or cuts off, checked at the two peaks), and the distortion at the drive the output stage needs at its maximum. The <b>Voltage gain</b> tab lays out the chain from the input to the speaker at full power, with each stage's gain, and compares the input sensitivity with your target: gain to spare is available as global feedback (feedback factor 10<sup>dB/20</sup>); gain missing calls for a preamp stage or a higher-μ driver.</p>
<p><b>Preamp.</b> The <b>Preamp</b> tab adds an optional common-cathode triode ahead of the driver (12AX7, 12AT7 or a library triode), cathode biased by R<sub>k</sub> with or without a bypass capacitor C<sub>k</sub>, with a plate load R<sub>a</sub> and a coupling capacitor C<sub>c</sub> into the driver grid and its leak R<sub>g</sub>. It needs the driver stage. The load it drives is the driver's input resistance: R<sub>g</sub> itself for a common-cathode driver, and R<sub>g</sub>/(1 − k) for a long-tailed pair or cathodyne, whose grid leak returns to a point that follows the input by the fraction k (bootstrapping). The coupling corner is 1/(2πC<sub>c</sub>(R<sub>out</sub> + R<sub>in</sub>)), and the preamp's output resistance in parallel with that load becomes the source resistance that drives the driver's Miller capacitance. The app gives the operating point, gain, largest clean output and input, distortion at the level the driver needs and plate dissipation, and the stage enters the voltage gain chain and the tube-stage response. Distortion is computed stage by stage, each into a resistive load; in the real circuit the second harmonics of two stages can partly cancel, so the sum is not a prediction of the whole chain. Gain to spare beyond what you use for feedback belongs to a volume control, which is not modelled.</p>
<p><b>Interpolation lab</b> (tube stage, second tab). Load a datasheet plot, calibrate it with two known grid points, add a family of traces and drag their points onto the curves. Then pick a model family and fit, or press <b>Compare all models</b> to fit every family to the same points and see the RMS and worst-point errors side by side.</p>
<div class="scroll"><table class="res mant">
<tr><th>Family</th><th>Law</th><th>Use it when</th></tr>
<tr><td>Koren</td><td>physical: I<sub>p</sub> from E<sub>1</sub> = (v<sub>p</sub>/k<sub>P</sub>) ln(1 + e<sup>k<sub>P</sub>(1/μ + v<sub>g1</sub>/√(k<sub>VB</sub> + v²))</sup>), I = 2E<sub>1</sub><sup>x</sup>/k<sub>G1</sub> (pentodes: the screen sets E<sub>1</sub>, an arctan knee in v<sub>p</sub>)</td><td>The default: 5–6 parameters, smooth, and it extrapolates sensibly where the load line leaves your traces.</td></tr>
<tr><td>Power law</td><td>I = K (v<sub>g1</sub> + v<sub>x</sub>/μ + V<sub>0</sub>)<sup>x</sup>, pentodes × (1 − e<sup>−v<sub>p</sub>/V<sub>k</sub></sup>)(1 + λ v<sub>p</sub>)</td><td>A quick 4–6 parameter law; less accurate near cutoff and at the knee.</td></tr>
<tr><td>Polynomial surface (degree 2–4)</td><td>least squares of I<sup>2/3</sup> in the control voltage and v<sub>p</sub> (√v<sub>p</sub> for pentodes), reweighted to current error</td><td>Close inside the traced area. It can bend wrongly outside it: trace everything the load line visits, down to the knee and to cutoff.</td></tr>
<tr><td>Interpolated table</td><td>monotone cubic along each plate trace and across the grid voltages</td><td>Exact on your data and nothing beyond it. Needs plate-curve traces at one screen voltage; other screen voltages shift it by μ<sub>s</sub>.</td></tr>
</table></div>
<p>More parameters always lower the error on the points; what matters is the curve between and beyond them. A fitted model goes to the tube stage with <b>Use the fitted model</b>, keeping the plate and screen ratings and heater of the tube in use.</p>
<p><b>Tube library</b> (third tab). Save the current tube, or any fitted model from the lab, with a name and notes. A saved tube appears in the tube selector under <i>Your library</i>; tubes fitted in the lab keep their traces and calibrated image, so <b>Open in lab</b> brings them back for refitting. In the installed desktop app with full access, each tube is a file <code>name.tube.json</code> in the library folder (default <code>~/Documents/Glass and Iron/Tube library</code>); delete moves the file to the Trash. In a browser the library is kept in this browser, and Export / Import move tubes as files.</p>
<p><b>Sessions</b> (Notes and files). A session file <code>name.txsession.json</code> holds every design (all output and power transformer cases), the amplifier topology, your settings and the plot images. In the desktop app it is written to the sessions folder (default <code>~/Documents/Glass and Iron/Sessions</code>) and listed there to reopen; in a browser it is downloaded, and opened again with <b>Open session file</b>. Both folders are set in Settings → Files &amp; folders.</p>
<h3 data-sec="man-fom">12 · Figures of merit</h3>
<p>A figure of merit is a ratio that ranks designs fairly across size, power or source. The <b>Figures of merit</b> card shows them for the current design; the core comparison adds specific power and L<sub>p</sub>/L<sub>l</sub> as columns. Click any table heading to rank by that column (click again to reverse, a third time to restore the order).</p>
<div class="scroll"><table class="res mant">
<tr><th>Figure</th><th>Definition</th><th>Why it is a fair comparison</th></tr>
<tr><td>Specific power</td><td>ρ<sub>m</sub> = P / (m<sub>Fe</sub> + m<sub>Cu</sub>)</td><td>From A<sub>p</sub> ∝ k<sub>f</sub>k<sub>I</sub>P/(f B̂ J k<sub>u</sub>) and m ∝ A<sub>p</sub><sup>3/4</sup>: ρ<sub>m</sub> ∝ P<sup>1/4</sup>(f B̂ J k<sub>u</sub>)<sup>3/4</sup>. Compare at similar power, or watch how a change moves it.</td></tr>
<tr><td>Volumetric power</td><td>ρ<sub>V</sub> = P / V<sub>box</sub></td><td>Same scaling as ρ<sub>m</sub>; for chassis space rather than weight.</td></tr>
<tr><td>Flux, window and thermal utilization</td><td>B̂<sub>pk</sub>/B<sub>lim</sub>, build/(k<sub>fill</sub>w), ΔT/ΔT<sub>max</sub></td><td>Each is 100 % when that resource is used up. A design is size-optimal when the binding one is near 100 %; a low one says what is oversized.</td></tr>
<tr><td>Loss balance</td><td>P<sub>Cu</sub>/P<sub>Fe</sub></td><td>With P<sub>Cu</sub> ∝ N² and P<sub>Fe</sub> ∝ B̂<sup>β</sup> ∝ N<sup>−β</sup>, total loss is least where βP<sub>Fe</sub> = 2P<sub>Cu</sub>, close to equal losses. Output transformers run copper-heavy because flux, not loss, sets their turns.</td></tr>
<tr><td>Surface loss density</td><td>q = P<sub>loss</sub>/A<sub>surf</sub></td><td>ΔT = q/h<sub>c</sub>: q compares the thermal load without trusting the heat-transfer coefficient h<sub>c</sub>.</td></tr>
<tr><td>Inductance ratio</td><td>M<sub>L</sub> = L<sub>p</sub>/L<sub>l</sub></td><td>f<sub>L</sub> = R<sub>s</sub>R′<sub>L</sub>/((R<sub>s</sub>+R′<sub>L</sub>)2πL<sub>p</sub>), f<sub>H</sub> = (R<sub>s</sub>+R′<sub>L</sub>)/(2πL<sub>l</sub>), so f<sub>H</sub>/f<sub>L</sub> = M<sub>L</sub>(R<sub>s</sub>+R′<sub>L</sub>)²/(R<sub>s</sub>R′<sub>L</sub>): the transformer's share of the bandwidth, whatever tube drives it.</td></tr>
<tr><td>Resonance margin</td><td>f<sub>r</sub>/20 kHz, f<sub>r</sub> = 1/(2π√(L<sub>l</sub>C<sub>sh</sub>))</td><td>L<sub>l</sub>C<sub>sh</sub> depends only on the winding geometry; it bounds the usable top end and the ringing.</td></tr>
<tr><td>Magnetizing ratio</td><td>I<sub>m,rms</sub>/I<sub>L</sub> at f<sub>pw</sub></td><td>The nonlinear current the core adds to the load line at the lowest full-power note.</td></tr>
<tr><td>Low-level THD, damping factor</td><td>THD at 0.1 W and 1 W; DF = R<sub>L</sub>/Z<sub>out</sub></td><td>Initial permeability and the Rayleigh loop at low level; copper resistance at the speaker.</td></tr>
<tr><td>Regulation, no-load current, line headroom (power transformers)</td><td>(V<sub>0</sub>−V<sub>FL</sub>)/V<sub>FL</sub>, I<sub>0</sub>/I<sub>p,FL</sub>, J<sub>s</sub>/(1.1B̂<sub>pk</sub>)</td><td>Supply stiffness, idle losses and hum field, and saturation margin at +10 % mains.</td></tr>
</table></div>
<h3 data-sec="man-spice">13 · SPICE models and validation</h3>
<p><b>Tube model families.</b> The tube stage selector offers the tube's own model plus Koren, Ayumi, Child–Langmuir and Linear. Choosing a family the tube was not given in refits that family to the tube's own curves over the plot's voltage and current range (the RMS difference is shown), so you can see how much a result depends on the model. The Interpolation lab fits the same families to digitized datasheet points.</p>
<p><b>Linear model (two-port).</b> A pentode is linearized as two ports to the cathode, plate and screen: di<sub>p</sub> = g<sub>mp</sub> dv<sub>g</sub> + g<sub>pp</sub> dv<sub>pk</sub> + g<sub>ps</sub> dv<sub>sk</sub> and di<sub>s</sub> = g<sub>ms</sub> dv<sub>g</sub> + g<sub>sp</sub> dv<sub>pk</sub> + g<sub>ss</sub> dv<sub>sk</sub>, with r<sub>p</sub> = 1/g<sub>pp</sub>, r<sub>s</sub> = 1/g<sub>ss</sub>. Each port is drawn either as a voltage source (μ<sub>pg</sub> = g<sub>mp</sub>r<sub>p</sub>, μ<sub>ps</sub> = g<sub>ps</sub>r<sub>p</sub>; μ<sub>sg</sub> = g<sub>ms</sub>r<sub>s</sub>, μ<sub>sp</sub> = g<sub>sp</sub>r<sub>s</sub>) in series with its resistance, or as a current source in parallel with it; the two forms are the same tube. The screen row is either <i>own slopes</i>, all six partials taken from the full model at Q, or <i>constant k<sub>2</sub></i>: i<sub>s</sub> = k<sub>2</sub> i<sub>p</sub> with k<sub>2</sub> = I<sub>S</sub>/I<sub>P</sub> at Q, which makes the screen row k<sub>2</sub> times the plate row (the model used before this choice existed; older saved designs keep it). Small-signal extraction takes the slopes at Q; large-signal extraction stretches g<sub>mp</sub> and g<sub>ms</sub> by one factor so the V<sub>g1k</sub> = 0 line reaches the full model's peak plate current, and keeps the other four at their tangents. Over the cycle i<sub>p</sub> is clipped at 0 and by the knee line v<sub>pk</sub>/R<sub>knee</sub>; i<sub>s</sub> is clipped at 0 and is 0 whenever the plate row is cut off. The knee does not move current to the screen. With a screen winding of ratio x (and ultralinear, where x is the tap), each tube is a source of conductance G = g<sub>pp</sub> + x(g<sub>ps</sub> + g<sub>sp</sub>) + x²g<sub>ss</sub> and transconductance g<sub>f</sub> = g<sub>mp</sub> + x g<sub>ms</sub>, referred to its half primary. The SPICE export writes the same two ports as a subcircuit.</p>
<div class="scroll"><table class="res mant">
<tr><th>Family</th><th>Law</th></tr>
<tr><td>Koren <sup class="cite">[1]</sup></td><td>I<sub>p</sub> = 2E<sub>1</sub><sup>x</sup>/k<sub>G1</sub>, E<sub>1</sub> = (v<sub>x</sub>/k<sub>P</sub>) ln(1 + e<sup>k<sub>P</sub>(1/μ + v<sub>g</sub>/v<sub>x</sub>)</sup>); pentodes × arctan(v<sub>p</sub>/k<sub>VB</sub>), screen (v<sub>g</sub> + v<sub>g2</sub>/μ)<sup>x</sup>/k<sub>G2</sub></td></tr>
<tr><td>Ayumi (v3) <sup class="cite">[2]</sup></td><td>above the shifted grid G = v<sub>g</sub> + G<sub>0</sub> ≥ 0: C (G + v<sub>x</sub>/μ)<sup>3/2</sup>; below it a remote-cutoff power K<sub>2</sub>(a<sub>1</sub>v<sub>x</sub>)<sup>b<sub>1</sub></sup>(a<sub>2</sub>(G + v<sub>x</sub>/μ<sub>2</sub>))<sup>1.5−b<sub>1</sub></sup>, continuous at G = 0; limited by the diode line K<sub>d</sub>v<sub>p</sub><sup>3/2</sup>; pentodes split the current with a knee e<sup>−15v<sub>p</sub>/v<sub>g2</sub></sup>, a screen share and a plate slope (v<sub>p</sub> + E<sub>A</sub>)/(v<sub>g2</sub> + E<sub>A</sub>)</td></tr>
<tr><td>Child–Langmuir <sup class="cite">[3,4]</sup></td><td>K (v<sub>g</sub> + v<sub>x</sub>/μ)<sup>3/2</sup>; pentodes (Leach/Rydel): cathode K (v<sub>g</sub> + v<sub>g2</sub>/μ + v<sub>p</sub>/μ<sub>p</sub>)<sup>3/2</sup>, plate α·min(that, K(v<sub>g2</sub>/μ)<sup>3/2</sup>v<sub>p</sub>/V<sub>k</sub>)</td></tr>
</table></div>
<p><b>Importing SPICE models.</b> Tube library → Import reads Koren (triode and pentode, including the Sofia variant), Ayumi v3 (LTspice and TINA forms) and Leach/Rydel Child–Langmuir subcircuits from .inc, .lib, .txt and .cir files, and shows a list to pick from. SPICE files carry no ratings: plate and screen ratings and heaters come from a table of tube types built into the app (TDSL and datasheet values); a type with no plate rating on file gets a 10 W placeholder marked “?” to edit. Rectifiers, multi-section tubes and other formulations are listed as not imported.</p>
<p><b>Netlist export.</b> Notes and files → SPICE writes the output stage as a netlist for LTspice or ngspice: the tubes as behavioural subcircuits of the model in use, the bias (a grid supply, or R<sub>k</sub> ∥ C<sub>k</sub> or a zener in the cathode, started at its idle voltage) and drive (maximum drive, at a test frequency), B+ and the screen supply, every winding as a coupled inductor (L ∝ N², its copper resistance, k from the leakage, L<sub>l</sub> = L<sub>p</sub>(1 − k²)), the winding capacitance and the speaker load. The large-signal file ends with .four and .meas directives (output power, plate current and dissipation, screen, supply) and uses L<sub>p</sub> at full-power flux. The frequency-response file uses the same small-signal circuit as the app's response: L<sub>p</sub> at the response level, core loss as a resistor across the primary, and the capacitance split as in the app. It measures f<sub>L</sub> and f<sub>H</sub> 3 dB below the 1 kHz level. Import the simulator's log back: the table compares SPICE with the app line by line, and the results stay with the session. The netlist's copper is at DC resistance, so f<sub>H</sub> is compared with the app's DC-copper value; the app's own f<sub>H</sub> also includes skin and proximity loss and is listed beside it. The magnetics are linear (no saturation).</p>

<h3 data-sec="man-refs">14 · References</h3>
<p>The models in the calculator follow these sources. Bracketed numbers in the model tables point here.</p>
<h4>Tube models</h4>
<ol class="refs">
<li id="ref-koren">Koren, N. (1996). <i>Improved vacuum-tube models for SPICE simulations.</i> Glass Audio 8(5); revised versions on normankoren.com.</li>
<li id="ref-ayumi">Nakabayashi, A. <i>Vacuum-tube SPICE models, version 3</i> (cathode-current law with a remote-cutoff region, grid current and diode-line limiting), published online with LTspice and TINA model files.</li>
<li id="ref-cl">Child, C. D. (1911). <i>Discharge from hot CaO.</i> Phys. Rev. 32, 492. Langmuir, I. (1913). <i>The effect of space charge and residual gases on thermionic currents in high vacuum.</i> Phys. Rev. 2, 450. The three-halves power law.</li>
<li id="ref-leach">Leach, W. M. (1995). <i>SPICE models for vacuum-tube amplifiers.</i> J. Audio Eng. Soc. 43(3), 117–126. Rydel, C. (1995). <i>Simulation of electron tubes with SPICE.</i> AES 98th Convention, preprint 3965. The Child–Langmuir pentode form used by the SPICE import.</li>
</ol>
<h4>Magnetics and windings</h4>
<ol class="refs" start="5">
<li id="ref-dowell">Dowell, P. L. (1966). <i>Effects of eddy currents in transformer windings.</i> Proc. IEE 113(8), 1387–1394. AC winding resistance, extended here to arbitrary layer MMF boundaries.</li>
<li id="ref-ja">Jiles, D. C. &amp; Atherton, D. L. (1986). <i>Theory of ferromagnetic hysteresis.</i> J. Magn. Magn. Mater. 61, 48–60. Hysteresis loop and loss.</li>
<li id="ref-steinmetz">Steinmetz, C. P. (1892). <i>On the law of hysteresis.</i> Trans. AIEE 9. Core-loss exponent. Venkatachalam, K., Sullivan, C. R., Abdallah, T. &amp; Tacca, H. (2002). <i>Accurate prediction of ferrite core loss with nonsinusoidal waveforms using only Steinmetz parameters.</i> IEEE COMPEL. The iGSE used for the guitar rating.</li>
<li id="ref-hanna">Hanna, C. R. (1927). <i>Design of reactances and transformers which carry direct current.</i> Trans. AIEE 46, 155–158. The gapped-core optimum.</li>
<li id="ref-mclyman">McLyman, C. W. T. (2004). <i>Transformer and Inductor Design Handbook</i> (3rd ed.). Marcel Dekker. Area product, window utilisation, temperature rise.</li>
<li id="ref-snelling">Snelling, E. C. (1988). <i>Soft Ferrites: Properties and Applications</i> (2nd ed.). Butterworths. Loss separation and incremental permeability.</li>
</ol>
<h4>Output stages and transformers</h4>
<ol class="refs" start="11">
<li id="ref-wolpert">Wolpert, T. (2004). <i>Audio Transformer Design Manual.</i> Benchmarked in the project notes, chapter 5.</li>
<li id="ref-ul">Blumlein, A. D. (1937). British Patent 496,883 (distributed screen loading). Hafler, D. &amp; Keroes, H. I. (1951). <i>An ultra-linear amplifier.</i> Audio Engineering, November 1951.</li>
<li id="ref-rdh">Langford-Smith, F. (ed.) (1953). <i>Radiotron Designer's Handbook</i> (4th ed.). Output stages, load lines, transformer and power-supply design.</li>
<li id="ref-blencowe">Blencowe, M. <i>Designing Valve Guitar Amplifiers</i>, and <i>Designing Power Supplies for Valve Amplifiers</i> (2nd ed., 2022). Guitar output stages and power supplies.</li>
</ol>
<p class="note">Model parameter values (e.g. Koren's published tube table) must always be checked against the device datasheet curves; the presets are starting points.</p>
</div>`;
