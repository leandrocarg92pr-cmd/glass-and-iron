# Task 006: the cathode-driven output stage as a topology (triode and triode-connected)
STATUS: ready. Design: docs/14-cathode-driven-ops.md (read it first; project doc claude/14-cathode-driven-ops.md is the same text). Decided with the owner 2026-12-06. Pentode screens are task 007, not here.
Purpose: today cathode drive is a Driver-tab option and the output transformer is specified from the grid-driven simulation. Make it a topology in the Connection card with its own Load line card, and make the output transformer read the composite stage. No engine physics changes: `kdrvQ`, `kdrvLarge`, `kdrvMax`, `kdrvDC`, `kdrvBalance`, `kdrvFlatten` and their numbers stay as they are.

## Part 0: records (separate commit)
- HANDOFF.md: task 006 started. docs/11-roadmap.md: add "Cathode-driven output stage as a topology: tasks 006 (triode), 007 (pentode)".
- docs/12-notation.md already has the three new Terms rows (approved 2026-12-06); do not add them again.

## Part A: saved designs and the stage result
1. **Topology field.** `S.tube.conn` = `'ge'` (grid-driven, default for old designs without it) or `'cd'`. `S.topo` stays `'SE'` for the transformer when `conn='cd'`. Single-ended only; push-pull keeps `'ge'`.
2. **Migration on load** (`healStore`/`healAll` style, silent): a design with `S.tube.drv.topo === 'kdrv'` becomes `conn='cd'`, `S.tube.cd` = the old kdrv fields (same names: `key, Vb, kmode, Iqd, ni, Rip, Ris, kfb, ks, ka2, kvmax, kvpk, kal, kth` and any others in `DRV_DEF.kdrv`), and `S.tube.drv` becomes the voltage driver defaults with `on:false` (keep a preamp if one was on). The migrated 300B classic must give the same numbers as before to $10^{-9}$ (use the values in tasks/005-result.md). New designs and `Reset this case` follow the same layout. `CLASSICS` entry `300bkd` is rewritten in the new layout (same numbers).
3. **One stage-result accessor** `stageOut()` returning what `linkTube`, `applyWindings` and the transformer need today from `tubeRes`: `P1max`, `P.Raa`, `ss.Rsrc`, `ss.phi`, `Iq`, `condMax`, `wind` ({plate, screen, screenPart, cath} each {dc, ac}), `Vmax`, `P` fields they read. For `conn='ge'` it returns `tubeRes` unchanged (bit-identical for every existing design: run the engine regression). For `conn='cd'` it returns a result built from the composite at its maximum drive (`kdLarge()` result `Lmax`):
   - `P1max` = `Lmax.Po`; `P.Raa` = $R'_L$; `ss.Rsrc` = $Z_o$ from the small-signal block; `ss.phi` = 1 (state in the result that copper share inside the cathode feedback is not modelled);
   - `Iq` and `Idc` = the output tube idle current; `condMax` from the output tube current;
   - `wind.plate` = {dc: mean, ac: rms of ($i_p$ − mean)} from the output tube waveform at maximum drive; `wind.cath`: unused (no OPT cathode winding in this topology, force `c = 0` and hide the cathode-winding fields);
   - `Vmax` = the drive limit in volts at the drive grid.
   Every place that reads `tubeRes` to feed the transformer, the diagnostics or the Voltage gain tab reads `stageOut()` instead; places that draw the grid-driven plate plot stay on `tubeRes`.
4. `tubeRes` (grid-driven run of the output tube) keeps running in `cd` mode: it is the "same output tube grid-driven" comparison (7.58 W in the worked case) and the plate-curve model. It must not feed the transformer in `cd` mode.

## Part B: Connection card
- Topology selector gets *Single-ended, cathode-driven*. When chosen, the card shows the composite fields (from `drvui.js`, moved): output tube and model (triode or triode-connected only; otherwise say so, as today), $E_b$, $V_{G,o}$ (cathode bias modes and the cathode winding are hidden); drive tube list (small signal / power / library), $E_{bd}$, common cathode / cathode follower, $n_i$, $R_{ip}$, $R_{is}$, sense $s$, $k_{fb}$, $I_{dq}$ with a *Set* button and a manual override (typing a value marks it as overridden; Minimax resets it), the bias selector and $\alpha$ (task 005). The schematic is `SCHEM.driver` cathode drive.
- Two supplies are two fields. No power-supply analysis.
- The Driver tab is renamed **Voltage driver** (tab label, help, manual, Spanish "Excitador de tensión"); `data-ttab="drv"` keeps its id. It no longer contains the cathode-drive card; in `cd` mode its output feeds the drive stage grid and only a single output (common cathode) is offered.

## Part C: Load line and quiescent point card for `cd`
One drive slider at the top: volts at the drive stage's grid, with the output-cathode swing shown beside it (use `kdLarge()`'s level and its limit lines). Three panes, same page, titles *Output tube*, *Drive tube*, *Interaction*:
1. *Output tube*: the existing plate plot and readouts for the output tube, loci from `kdrvLarge` at the chosen drive and at the maximum, drawn in the tube's own plate-to-cathode frame (the frame code for cathode winding exists in `tubeui.js`/`ui.js`: `u = B+ − Vk − (1+c)·v_t`; for `cd` the cathode swings, so draw the sampled $(v_{pk}, i_p)$ pairs, not a straight line); rating lines $V_{a,max}$, $I_{k,max}$ (solid DC, dashed peak) and $P_a$ hyperbola.
2. *Drive tube*: the same kind of plot for the drive tube from the existing `kdLarge` driver series (`vpkd`, `id`), DC and AC load lines, Q, ratings.
3. *Interaction*: the task 005 card (bias, Flatten, $\theta$, modes, optimize-for, $\Delta$ plot) moves here unchanged; below it the existing waveform plot (`cKdW`), $P_o$ and THD against drive, the drive-budget line (which limit is first and the margins to the others), gain $A$, $Z_o$, supply currents and power for each supply, efficiency $P_o/(E_bI_o+E_{bd}I_d)$, comparison with grid drive.
The existing cathode-drive tables stay (Driver-tab content moves; Analysis tab rows are kept and grouped as in Part D). Plots must pass the screenshot check at 1450 and 700 px in both languages.

## Part D: diagnostics and the transformer link
- Groups, none dropped (see docs/14): *Output stage*, *Drive stage*, *Interstage*, *Whole stage*, with the existing 'Cathode drive' checks distributed into them (same grades and rules; names may gain "Output"/"Drive" prefixes, keep Spanish entries). New checks: heater-cathode voltage for both tubes (use `TYPES` ratings; cathode DC is $V_k$ plus the swing), driver grid leak against the datasheet maximum and Miller input pole of the drive stage (input capacitance $C_{gk}+C_{ga}(1+|A_d|)$ with the stage's own gain), bias part dissipation for $\alpha<1$ ($V_z$ times current in the zener, $I^2R_s$), interstage copper loss, interstage peak voltage (info). Rainbow, black, red, yellow, green, blue, info rules unchanged; classic design must stay blue, green, info.
- `linkTube`, `applyWindings`, the Voltage gain tab and the OPT specification take `stageOut()`. In `cd` mode the OPT group shows an info row "Specification source: cathode-driven stage (P, R_src, winding currents at maximum drive)".
- Voltage gain tab: chain input → preamp → voltage driver → drive stage → output tube → transformer → speaker; the sensitivity target is at the voltage driver's input.

## Part E: manual, i18n, docs
Use the Terms already in docs/12 in the manual, help texts and labels. Manual (en/es) chapter on the topology: what moved, how the transformer is now specified, migration note. Spanish for every new string (`harvest.py` clean). docs/08 entry. No new symbols.

## Acceptance
- Migrated 300B classic: $P_o$ 10.857 W, THD 9.51 %, $\alpha=0.0879$, $I_{dq}$ 35.00 mA, minimax 37.16 mA (task 005 numbers) to the tolerance of check43.
- Transformer link in `cd`: `el.P` = $P_o$ at the drive limit (10.86 W for the classic), `el.Rsrc` = $Z_o$ (print the value and the grid-driven $r_{po}$ beside it in the result), winding AC primary current about $\sqrt{10.86/7.58}$ times the grid-driven one (print both). `applyWindings` uses them.
- Every `conn='ge'` design unchanged: bit-identical results (engine regression of 680 values, `check42.py`/`check43.py` engine tables).
- Screenshots (en/es, 1450 and 700 px) of the Connection card (cd), the three panes, flat and minimax; look at them.

## Tests
- New `check44.py`: migration (old saved kdrv session from `tests/fixtures/` → same numbers), topology selector, stage result values above, transformer link, tab rename in both languages, diagnostics groups present, classic design list empty of red/yellow/black. Adapt `check42.py` and `check43.py` selectors to the moved cards (say so in the result).
- Full `release.py` must end ALL GREEN.

## Do not touch
`kdrvQ`, `kdrvLarge`, `kdrvMax`, `kdrvDC`, `kdrvBalance`, `kdrvFlatten`, `kdrvNetlist` numerics; the class AB card; the Optimization section; pentode and ultralinear paths (task 007). Do not rename saved keys other than those listed. No publishing.

## Result
`tasks/006-result.md`, under 20 lines: commits, numbers that differ from the brief, what moved where, symbol or string clashes found, anything you could not do.
