# Chapter 14: The cathode-driven output stage as a topology (decided 2026-12-06)

Notation of docs/12-notation.md. Builds on chapter 13 (worked case) and tasks 003 to 005.

## Idea
A cathode-driven stage is one output stage (OPS) made of two parts: a **drive stage** (a power tube and an interstage transformer) and the **output tube**. It is chosen in the Connection card as a topology, next to single-ended and push-pull, and has its own Load line and quiescent point card that holds what that card does for a grid-driven stage plus the interaction between the parts. It is not an add-on of the Driver tab.

## Decisions (owner, 2026-12-06)
1. The power driver moves out of the Driver tab into the composite. The Driver tab is renamed **Voltage driver** (Spanish: Excitador de tensión) and its options (common cathode, long-tailed pair, cathodyne, preamp upstream) stay available with every topology. For the cathode-driven stage the voltage driver feeds the grid of the drive stage; only a single output (common cathode) fits.
2. Separate supplies: $E_b$ for the output tube, $E_{bd}$ for the drive tube. Power supply and power-transformer analysis come later.
3. The idle current $I_{dq}$ of the drive tube is a result of the DC balance (chapter 13, task 005), with a manual override.
4. Saved designs: a design saved with the driver topology set to cathode drive is moved to the new topology on load (below); the old selector entry is retired.
5. Diagnostics: nothing is left out; groups listed below.
6. Output tube: full triode and full pentode. Triode and triode-connected first (task 006), pentode with every screen feed (task 007).
7. The input of the stage is the drive stage's grid: one drive slider in volts at that grid (the equivalent cathode swing is shown beside it).
8. Terms: *drive stage* is a power stage, not a voltage stage; *voltage driver* is the Driver tab.

## One stage result for the transformer
The output transformer is specified from a stage result: $P_{max}$, $R_{aa}$, $R_{src}$, $I_{dc}$, the winding currents (AC rms and DC per winding) and the maximum drive. Today it comes from the grid-driven simulation (`TUBE.run`, read by `linkTube` and `applyWindings`). With the cathode-driven stage it comes from the composite at its own maximum drive:
- $P_{max}$ = $P_o$ at the drive limit (A1 or A2 as chosen); $R_{aa}=R'_L$;
- $R_{src}=Z_o=\dfrac{r_{po}+(\mu_o+1)R_{th}}{1+k_{fb}\mu_o}$ (small signal, from the composite);
- $I_{dc}$ = the output tube's mean current at idle, winding currents from the output tube's $i_p$ (and screen terms for a pentode) at maximum drive.
Worked case before this change: the transformer is specified for the grid-driven 7.6 W while the stage delivers 10.9 W, so primary AC current is about 20 % low and $R_{src}$ is the tube's own $r_{po}$, several times too low.

## Connection card
Topology list: single-ended, push-pull, single-ended cathode-driven (saved as `S.tube.conn = 'cd'` with `S.topo` staying `'SE'` for the transformer; push-pull cathode drive later, with the data kept per side).
Fields (all from tasks 003 to 005): output tube, model and screen feed; $E_b$; $V_{G,o}$ (the output grid supply: with the cathode returned to ground through $R_{is}$ there is no cathode resistor on the output tube, so cathode bias modes are hidden); drive tube from the power list or the library, $E_{bd}$, common cathode or cathode follower, $n_i$, $R_{ip}$, $R_{is}$, sense $s$, $k_{fb}$, bias split $\alpha$. The OPT cathode winding is not offered in this topology. The schematic is the composite one (`SCHEM.driver`, cathode drive).

## Load line and quiescent point card
One drive slider at the top (volts at the drive stage's grid, with the equivalent output-cathode swing), one maximum drive for the whole stage (the first limit hit: drive cutoff, drive grid at 0 V, output grid onset or A2 as chosen). Three panes:
1. **Output tube:** the existing card: plate curves, DC load line, Q, rating lines (V_a, P_a, I_k), readouts. The locus under drive is drawn in the tube's own plate-to-cathode frame because the cathode moves (the frame is already in the code for cathode windings): the dynamic path is a curve, not a line, and the maximum-drive locus is drawn.
2. **Drive tube:** the same kind of card for the drive tube: DC load $R_{ip}$ plus its cathode part, AC load $R_{ip}+n_i^2(R_{is}+Z_{in,k})$, its Q (from the balance), rating lines, locus under the same drive.
3. **Interaction:** the interstage DC balance (task 005: $\Delta(v)$, cancel point $\theta$, Flatten, the four modes, optimize-for toggle), $P_o$ and THD against drive, waveforms, the drive budget (which limit is first and how far the others are), $A$, $Z_o$, power and efficiency over both supplies, the comparison with the same output tube grid-driven.
The Analysis tab keeps its tables; the cathode-drive tables move to these panes and to the Analysis groups below.

## Diagnostics (groups; every existing check is kept and moved, nothing dropped)
- **Output stage:** plate dissipation (idle, maximum), $V_{ak}$ idle and peak against the ratings, $I_k$ mean and peak, screen items for a pentode (task 007), heater-cathode voltage (the cathode carries the drive), grid supply and leak against the datasheet maximum, A2 grid current and the dissipation in the grid, drive limit (info).
- **Drive stage:** plate dissipation (idle, maximum), $V_{ak}$ idle and peak, $I_k$ mean and peak, heater-cathode voltage, drive-grid headroom (grid 0 V), cutoff ratio $I_{ok}/(n_iI_{dq})$ (task 005 bands), bias part: $R_k$ or zener plus $R_s$ dissipation and the shift under drive, input network (leak against the datasheet maximum, Miller input capacitance, pole), voltage driver headroom into this grid.
- **Interstage:** net DC $\Delta$ (info until flux comes), idle tolerance $\pm10\,\%$, sense warning ($s=+1$ adds the DC), copper loss in $R_{ip}$, $R_{is}$, interstage peak voltage; flux and saturation come with the interstage transformer card.
- **Whole stage:** $P_o$, THD, gain, $Z_o$, input sensitivity, power drawn from each supply and efficiency, comparison with grid drive.
- **Output transformer:** the usual group, with an info row stating that its specification comes from the cathode-driven stage.

## Saved designs
Old: `S.tube.drv = { topo: 'kdrv', key, Vb, kmode, Iqd, ni, Rip, Ris, kfb, ks, ka2, kvmax, kvpk, kal, kth, ... }`. New: `S.tube.conn = 'cd'` and `S.tube.cd` holding those fields (names kept); the voltage driver becomes `drv` off unless the old session had a preamp. A migrated design must give the same numbers as before to within $10^{-9}$ (the check loads the 300B classic as saved by task 005).

## Pentode screen (task 007)
Screen feeds as in the Connection card: fixed screen supply, ultralinear tap, separate screen winding, triode strap. The cathode swings, so the screen reference matters; a selector offers both, default to ground:
- **Screen decoupled to ground:** $v_{g2k}=V_{g2}-e_k$ swings opposite to the cathode; the screen current returns through the drive winding, which carries $i_p+i_{g2}$.
- **Screen decoupled to the cathode:** $v_{g2k}$ is fixed at its DC value; the AC screen current circulates through the capacitor, the drive winding carries $i_p$ plus the mean screen current.
Ultralinear and separate-winding feeds move the screen with the plate by the tap fraction $x$. Small signal: the linear pentode two-port (task 002) replaces $\mu_o$, $r_{po}$. Acceptance as before: small signal within 1 % and power within 5 % of ngspice with the same tube law.

## Open, later
Push-pull cathode drive; the interstage transformer design card (flux optimization, DC cancellation $n_pI_1=n_kI_2$); combined frequency response of the interstage with the output transformer; supply and power transformer analysis.
