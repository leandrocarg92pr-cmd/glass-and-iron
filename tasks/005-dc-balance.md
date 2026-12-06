# Task 005: cathode drive, interstage DC balance, driver bias split, new defaults
STATUS: ready. Decided with the owner 2026-12-06: flattened driver bias for the 300B classic; DC residual optimization now, flux optimization later (interstage transformer card); three program densities.
Purpose: the interstage DC residual $\Delta=n_i\bar i_d-\bar i_k$ (mA per secondary turn; net DC force $N_s\Delta$) moves with drive because the output's mean current rises about with $v^2$. Make it visible, let the user place the cancel point, and let a driver bias split flatten it. Design notes and all numbers: project doc `claude/13-cathode-drive-worked-case.md` (the numbers needed here are repeated below). Builds on tasks 003, 004 (`tube.js`: `kdrvQ`, `kdrvLarge`, `kdrvMax`, `kdrvNetlist`, `kdrvTranNetlist`; `drvui.js`).

## Part 0: records (separate commit)
- docs/11-roadmap.md: replace the "Pending" item by "Done in task 005 (design: claude/13-cathode-drive-worked-case.md)".
- HANDOFF.md: task 005 brief ready; owner decisions above.
- No code in this commit.

## Part A: engine (`tube.js`)
Notation: $V_{k0}$, $R_k$ = the driver's idle cathode voltage and resistor from `kdrvQ` (`R.d.Vk`, `R.d.Rk`); $I_{dq}$ = `R.d.I`.
1. **Bias split $\alpha$** in `D.alpha` (undefined or 1 = today, bit-identical results and netlist text). Common cathode only (cathode follower ignores it). The driver cathode voltage follows $V_{dk}=V_{k0}+\alpha R_k(\bar i_d-I_{dq})$: $\alpha=1$ is the bypassed $R_k$ of today, $\alpha=0$ a fixed cathode voltage (bypassed zener, grid at ground), in between a zener of $(1-\alpha)V_{k0}$ in series with $\alpha R_k$, bypassed. In `kdrvLarge` the third residual becomes `Vdk - (R.d.Vk + alpha*Rk*(m(id) - R.d.I))`; `kdrvMax`, `kdrvA1` and anything that calls `kdrvLarge` must pass it (read it from `D`, not from an options argument). `kdrvQ`, `kdrvSmall` unchanged.
2. **Netlist** (`kdrvNetlist`, `kdrvTranNetlist`): for $\alpha<1$ replace `RK dk 0 R` by `VZ dk nz (1-alpha)*Vk0` and `RK nz 0 alpha*Rk`, keep `CK dk 0 ...`. For $\alpha=1$ the text is unchanged.
3. **`TUBE.kdrvDC(D, R, o)`**: $\Delta(v)$ in mA at drive levels $v=f\,v_{max}$, $f$ from a list (default 13 linear points 0..1), $v_{max}$ from `kdrvMax` (A2 off), `N = 64`; returns `{ v, f, d, vmax, why }`. Reuse `x0` between points.
4. **`TUBE.kdrvBalance(D, R, mode, o)`** returns the idle current $I_{dq}$ that optimizes $\Delta$, as `{ Idq, d, max, rms }`. Iterate $I\leftarrow I-g/n_i$ (slope of $\Delta$ against $I_{dq}$ is $n_i$; checked 2.0 for $n_i=2$) with $g$ from `kdrvDC` at fixed $v_{max}$ of the starting design, until $|g|<0.01$ mA, at most 6 passes. Modes:
   - `theta`, $\theta\in[0,1]$: $g=\Delta(\theta v_{max})$ (cancel point).
   - `minimax`: $g=(\max\Delta+\min\Delta)/2$ over 13 linear points ($\theta=1/\sqrt2$ for a quadratic curve).
   - `clean`: weighted mean of $\Delta$ over 13 log-spaced points $f=0.01..1$, equal weights (equal time per dB, −40 dB to 0).
   - `uniform`: mean over 13 linear points, equal weights.
   - `pushed`: weights $f^2$ over the 13 linear points.
5. **`TUBE.kdrvFlatten(D, R)`**: sets $I_{dq}=I_{ok}/n_i$ (cancel at idle), then bisects $\alpha\in[0,1]$ (16 steps) so that $\Delta(v_{max})=0$. Returns `{ ok, alpha, Idq, dMax, Vz, Rs }` ($V_z=(1-\alpha)V_{k0}$, $R_s=\alpha R_k$) or `{ ok: false, dAt0, dAt1, hint }` when $\Delta(v_{max})$ at $\alpha=0$ is still negative (hint text: "the output's DC shift is stronger than this driver can match: try a driver with more curvature (6L6T), a higher $n_i$ or a lower $E_{bd}$").

## Part B: Driver tab, cathode drive (`drvui.js`)
New card **DC balance in the interstage** below the interstage DC readout. Everything saved in the design (`kal` for $\alpha$, `kth` for the last cancel point), none of it changes a saved design that lacks it.
- **Driver bias** selector: *Self-bias, bypassed cathode resistor* ($\alpha=1$, default) / *Zener plus resistor* (shows $\alpha$ field, and the parts: $V_z=(1-\alpha)V_{k0}$ and $R_s=\alpha R_k$ with the note "the series resistance includes the zener's dynamic resistance"). Button **Flatten**: runs `kdrvFlatten`, writes $\alpha$ and $I_{dq}$; if not ok, shows the hint and changes nothing.
- **Cancel point slider** $\theta$ (0 = idle, 1 = full drive; label "DC cancels at: idle ... full drive"). Moving it sets $I_{dq}$ through `kdrvBalance(.., 'theta')` (debounced; the typed $I_{dq}$ field follows and a typed value clears the slider mark). Buttons: **Minimax**, **Clean**, **Uniform**, **Pushed** with a one-line description each (clean = equal time per dB from −40 dB to maximum; uniform = equal weight on every drive amplitude; pushed = weighted by power) and "cancels at the weighted rms drive" in the help text.
- **Optimize for** toggle: *DC residual* (active) | *Core flux* (disabled, label "comes with the interstage transformer card").
- **Plot** $\Delta(v)$: x = drive amplitude as a % of the maximum (second axis $P_o$ in W at the same points), y = $\Delta$ in mA with a zero line. Curves: the current design (bold), ghosts for $\theta=0$ and $\theta=1$ at the current bias (thin, grey), markers at idle, at the cancel point and at the worst point; a shaded band for the idle tolerance $\pm10\,\%$ of $I_{ok}$ and $I_{dq}$ ($\pm$ the resulting $\Delta_0$ spread), clearly labelled as such. Readouts: $I_{dq}$, ratio $I_{ok}/(n_iI_{dq})$, $\Delta$ at idle and at maximum, max $|\Delta|$, rms, and the cancel point $\theta$ when the curve crosses zero.
- Symbols: $\Delta$, $\theta$, $\alpha$, $V_z$, $R_s$, $V_{k0}$ are new on screen: check they are unused in the UI files first and report any clash in the result file (rule of docs/12-notation.md); do not pick other symbols.
- Schematic (`SCHEM.driver`, cathode drive): for $\alpha<1$ draw the zener and $R_s$ in the driver cathode with the bypass across both.

## Part C: defaults, diagnostics, classic
- **New-design driver defaults:** EL34T, $E_{bd}$ 400 V, $n_i$ 2, $R_{ip}$ 200 Ω, $R_{is}$ 40 Ω, $s=-1$, common cathode (was 350 V, 1.5, 150 / 40). Saved designs keep theirs.
- **$I_{dq}$ follows the output stage** when cathode drive is switched on and in the *Set I_dq* button: `kdrvBalance(.., 'minimax')` (self-bias, $\alpha=1$); a typed value stays. The button's old meaning ($I_{ok}/n_i$) goes (it is the Flatten starting point).
- **Diagnostic "Driver current for the output swing"** (ratio $I_{ok}/(n_iI_{dq})$): new bands blue ≤ 0.95, green ≤ 1.0, yellow ≤ 1.1, red above (it is a driver-cutoff warning, not a design target). Rule text adapted through `bandText()`; Spanish entry. Add an info row **Interstage DC (net)**: $\Delta$ at idle and at maximum drive, max $|\Delta|$ (not graded; limits come with the interstage card).
- **Leave the 300B preset (300 V / 75 mA) alone.**
- **New classic design** "300B cathode drive, about 11 W" (single-ended, cathode drive on, 350 V, 70 mA, $R'_L$ 3.5 kΩ, defaults above, zener-plus-resistor bias flattened). It must show only blue, green and info (check in the app; if a row is yellow or worse, report which and why, do not retune silently). If `CLASSICS` can hold the library's Ayumi 300B model, use it; otherwise use the built-in Koren 300B and the Koren numbers below (A2 stays off either way).

## Part D: manual, i18n, docs
Manual chapter on cathode drive (en/es): DC balance, the three densities, the bias split and Flatten, why flux optimization is not offered yet. Spanish entries for every new string. docs/08-app-features.md: new entry; the chat session writes it to the project. Update `docs/12-notation.md` with the new symbols (rows to be approved by the owner; list them in the result file).

## Acceptance (numbers from the app's solver, checked with ngspice 42; tolerances: $P_o$ 0.5 %, THD 0.1 points, $\Delta$ 0.15 mA, $\alpha$ 0.005, $I_{dq}$ 0.2 mA)
Base design: output 300B (Ayumi library model), $E_{bo}$ 350 V, $I_{ok}$ 70 mA, $R'_L$ 3.5 kΩ; driver EL34T (Ayumi), CC, $E_{bd}$ 400 V, $n_i$ 2, $R_{ip}$ 200, $R_{is}$ 40, $k_{fb}$ 0, $s=-1$, $I_{dq}$ 35 mA (idle: $V_{k0}$ 31.395 V, $R_k$ 897.0 Ω).
1. $\Delta$ at maximum drive, mA, against $\alpha$ (the maximum drive is A1-bound, 23.0 to 23.6 V pk):
| $\alpha$ | 1 | 0.75 | 0.5 | 0.25 | 0 |
|---|---|---|---|---|---|
| $\Delta$(max) | −8.39 | −7.64 | −6.38 | −3.83 | +4.59 |
| $P_o$ W | 10.70 | 10.72 | 10.74 | 10.80 | 10.92 |
| THD % | 10.8 | 10.6 | 10.4 | 10.0 | 9.0 |
$\alpha=1$ and the old netlist: bit-identical to task 004 (check42 values unchanged).
2. Flatten on the base design: $\alpha=0.088$, $I_{dq}=35.0$ mA, $V_z=28.6$ V, $R_s=78.9$ Ω; maximum drive 23.01 V, $P_o$ 10.859 W, THD 9.51 %, mean $i_d$ 40.94 mA, mean $i_k$ 81.88 mA, max $i_k$ 168.0 mA; $|\Delta|\le0.2$ mA on 11 points from idle to maximum. Half drive (11.50 V): $P_o$ 2.662 W, THD 4.46 %, $\Delta$ 0.07.
3. ngspice (netlist of Part A.2, `kdrvTranNetlist`) on the same two drives: $P_o$ 10.857 / 2.662 W, THD 9.51 / 4.46 %, mean $i_d$ 40.96 / 36.43 mA, max $i_k$ 167.8 / 113.4 mA; $P_o$ within 0.5 %, THD within 0.1 points, $\Delta$ ($2\bar i_d-\bar i_o$ from the run) within 0.5 mA.
4. Flatten on other cases ($\alpha$; residual over the sweep must be below 0.2 mA): $n_i$ 1.5 (150 Ω, $I_{dq}$ 46.7 mA) 0.073; $n_i$ 3 (300 Ω, 23.3 mA) 0.124; $E_{bd}$ 350 V 0.121; 7591T driver 0.037; KT66T driver 0.116; $R'_L$ 5 kΩ 0.064; 300B 300 V / 75 mA, 3 kΩ ($I_{dq}$ 37.5 mA) 0.078; 300B 400 V / 60 mA, 5 kΩ (30 mA) 0.082. 6550AT 400 V / 70 mA, 3.5 kΩ with the EL34T driver: not ok (Δ at $\alpha=0$ is −4.27 mA, hint shown); with the 6L6T driver, $n_i$ 2, 400 V: ok, $\alpha$ near 0 ($\Delta$ +0.03 at $\alpha=0$).
5. Balance at $\alpha=1$ on the base design (start $I_{dq}$ 35 mA): `theta` 0.707 or `minimax` $I_{dq}$ 37.1 mA, max $|\Delta|$ 4.3; `uniform` 36.4 mA (max $|\Delta|$ 5.5, rms 2.7); `pushed` 37.6 mA; `theta` 1 39.4 mA ($\Delta$ at idle +8.9); `theta` 0 35.0. `clean`: report the value in the result file (expected about 35.5 mA).
6. Built-in Koren 300B instead of the Ayumi model (same stage, $I_{dq}$ 35 mA): $\alpha=1$: $P_o$ 10.246 W, THD 10.32 %, $\Delta$(max) −7.4; Flatten: $\alpha=0.107$ ($V_z$ 28.0 V, $R_s$ 95.7 Ω), maximum drive 22.64 V, $P_o$ 10.381 W, THD 9.28 %, max $|\Delta|$ 0.18 mA, grid-driven compare 7.324 W (×1.417); self-bias minimax $I_{dq}$ 36.9 mA.
7. UI: every control above works in English and Spanish; the plot redraws on slider and button changes; ratio diagnostic bands as in Part C; the classic loads with only blue, green and info; `release.py` ALL GREEN.

## Tests
New `check43.py` (tables 1, 2, 4, 5, 6 against the engine; table 3 against live ngspice; UI walk). `check42.py` unchanged and passing. Screenshots: the card with the plot at $\alpha=1$ (minimax) and flattened, English and Spanish, and the schematic with the zener.

## Do not touch
`kdrvQ`/`kdrvSmall` results, cathode-follower results, any other topology, the 300B preset, existing classic designs, interstage magnetics (next task: it will take the flux optimization toggle).

## Result file
`tasks/005-result.md`, under 20 lines: commits, the numbers of the acceptance items that differ, the `clean` value, symbol clashes found, classic rows that are not blue/green/info, what was not done.
