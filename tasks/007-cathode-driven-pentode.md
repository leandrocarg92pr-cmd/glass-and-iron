# Task 007: cathode-driven output stage with a pentode or tetrode (all screen feeds)
STATUS: after task 006 is merged. Design: docs/14-cathode-driven-ops.md, section "Pentode screen".
Purpose: the output tube of the cathode-driven stage may be a pentode or beam tetrode with any screen feed of the Connection card: fixed screen supply, ultralinear tap, separate screen winding, triode strap (done in 006). Large signal, small signal, netlists, diagnostics, transformer link.

## Part 0: records (separate commit)
HANDOFF.md and docs/11-roadmap.md: task 007 started.

## Part A: engine (`tube.js`)
Work the case first in a scratch script and keep its numbers for the result (Ayumi EL34 or KT88 output, 400 V screen supply or UL 43 %, 300B-like load; driver EL34T), then build.
1. **Screen reference** `D.out.g2ref`: `'gnd'` (default) or `'cath'`. Output cathode voltage $e_k$ (drive-winding secondary plus $R_{is}i_k$), grid fixed at $V_{G,o}$:
   - `gnd`: $v_{g2k}=V_{g2}-e_k$ for a fixed supply; the cathode current is $i_p+i_{g2}$, so the drive winding carries both.
   - `cath`: $v_{g2k}=V_{g2}-V_k$ (DC value) with the screen decoupled to the cathode; the winding carries $i_p$ plus the mean screen current (screen AC current circulates through the capacitor).
   - UL tap fraction $x$ and separate screen winding ratio $x$: the screen voltage follows the plate by $x$ of the primary swing: $e_{g2}=E_b-x(E_b-e_p)$ for a tap, with the screen supply of the winding case as in `state()`; reuse the Connection-card equations and `isTri`, `g2Mode`, `TUBE.limitsFor`. State in the result how the primary current is counted (plate only, or plate plus screen at the tap), as `applyWindings` does (`wind.plate`, `wind.screenPart`).
2. **`kdrvLarge`** (quasi-static, per-sample roots on $e_p$): replace the output currents `currents(M, vgk, vpk)` by the pentode form with $v_{g2k}$ per the above; add the screen current to the output cathode current as specified; keep the triode path bit-identical (regression: 006's numbers). Returns also `ig2` samples, mean and peak, screen dissipation.
3. **Small signal** (`kdrvSmall` or its present name): for pentodes use the linear pentode two-port of task 002 (`TUBE.linPorts`, own slopes) at the operating point: $A$, $Z_o$, $Z_{in,k}$ from the nodal solve with $v_{gk}=-v_k$, $v_{pk}=v_p-v_k$, $v_{g2k}$ per the screen reference and tap. Triode results unchanged.
4. **Maximum drive** `kdrvMax`: limits as before; screen dissipation $P_{g2}$ and screen voltage limits are reported, not limiting.
5. **Netlists** (`kdrvNetlist`, `kdrvTranNetlist`): pentode subcircuit with its screen pin: supply, UL tap or screen winding, capacitor to ground or to the cathode as selected. Pentode models that carry no Child–Langmuir SPICE form: say so and disable the netlist as for other models today.

## Part B: UI
- Connection card: when the output tube is a pentode or tetrode and the topology is *cathode-driven*, show the screen feed controls of the existing card (fixed supply, UL tap, separate winding, triode strap) and a new selector *Screen decoupled to: ground / cathode* (default ground; saved as `S.tube.cd.g2ref`; Spanish "Pantalla desacoplada a: masa / cátodo"). The restriction to triodes is lifted; the "needs a triode" note goes.
- Output tube pane: screen current and screen dissipation readouts and rating lines. Schematic: the screen connections (extend `SCHEM.driver` as `SCHEM.draw` does for the grid-driven case: no wire crosses core bars or parts).
- Diagnostics: screen dissipation, screen voltage (peak and DC) against ratings, screen current, screen-to-cathode voltage swing (info), screen resistor if the feed has one; the existing output-stage checks apply with the screen terms.
- Transformer link (`stageOut()`): primary and screen winding currents as above; `wind.screen`, `wind.screenPart`; `applyWindings` produces the same winding set it makes for a grid-driven pentode (UL split, separate screen winding), with $R_{src}$ = the small-signal $Z_o$ of the two-port.

## Part C: manual, i18n, docs
Manual (en/es): the screen reference and what it does. Spanish for every string. docs/08. docs/12 only if a symbol clashes (report first).

## Acceptance
- Triode and triode-connected cases bit-identical to task 006.
- Small signal against ngspice (same tube law): $A$, $Z_o$ within 1 % for fixed screen and UL, both screen references. Large signal: $P_o$ within 5 %, THD within 10 % relative (same as task 004); screen current waveform within 5 %. Print the table in the result.
- Ayumi pentodes with A2: grid current as in the existing A2 path (assumed $K_g=C/2$ is labelled).
- Classic designs unchanged; no new red or yellow in them.

## Tests
`check45.py`: the cases above, the netlists against live ngspice, UI in both languages with screenshots (Connection with screen feed, Output tube pane). `release.py` ALL GREEN.

## Do not touch
The grid-driven stage, the class AB card, the DC balance card numerics, the triode path. No publishing.

## Result
`tasks/007-result.md`, under 20 lines: commits, numbers, deviations, clashes.
