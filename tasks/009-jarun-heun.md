# Task 009: second-order integration in the hysteresis model (jaRun, Heun)
STATUS: ready. Decided with the owner 2026-12-06 after a prototype in chat (numbers below). Depends on task 008 (baseline repaired, `main` at a09dfb3 or later). Do not start before 008 is merged.

Purpose: `jaRun` (engine.js) integrates the Jiles-Atherton loop with forward Euler and `ns = ceil(|tot|/dBmax)` sub-steps. The step count jumps with the input, which in a saturated core amplifies last-digit noise to $4\times10^{-2}$ to $3.7\times10^{-1}$ in `resp.tFull`, and the first-order error is up to 7 % on that curve. Replace the Euler step by Heun (RK2). Same step count, same cycles, same $k$ calibration code. Nothing else in the engine changes.

## The change (legacy `engine.js`, and the same function in `frontend/src/lib/engine/transformer.ts`)
In `jaRun`, replace `goTo` by:
```js
const goTo = Bt => {
  const tot = Bt - MU0 * (H + M), ns = Math.min(20000, Math.max(1, Math.ceil(Math.abs(tot) / dBmax))), dB = tot / ns, dl = dB >= 0 ? 1 : -1;
  const f = (h, mi) => { const man = Man(h), d = man - mi, chi = dl * d > 0 ? d / (dl * P.k) : 0, dMdH = (1 - P.c) * chi + P.c * dMan(h), dH = dB / (MU0 * (1 + dMdH)); return [dH, chi * dH]; };
  for (let s = 0; s < ns; s++) {
    const [a1, b1] = f(H, Mirr), [a2, b2] = f(H + a1, Mirr + b1);   // Heun (RK2): mean of the slopes at both ends of the step
    H += 0.5 * (a1 + a2); Mirr += 0.5 * (b1 + b2);
  }
  M = (1 - P.c) * Mirr + P.c * Man(H);
};
```
Keep the rest of `jaRun` (`jTab`, `dBmax`, the cycle loop, `out[i] = H`) as it is. Add one comment line above `goTo` saying the integrator is Heun and why (the step count is data dependent, task 009). Do not change `ns`, `dBmax`, `jaParams`, `kNode`, `coreH`, `loopEnergy`.

## Measured with a prototype (Linux, Node 22, each integrator calibrated on its own)
- Jump sensitivity, drive perturbed by up to $10^{-11}$ relative: OPT-SE-EI saturated points $4.3\times10^{-2}\to3.8\times10^{-9}$; OPT-PP-EI points 5 to 24 $2.7\times10^{-1}\to3.0\times10^{-10}$.
- Error of `tFull` against a 16 times finer reference: saturated points 4 % → 0.2 to 0.8 %; other points up to 7 % → up to 1 %. About 1 % remains (probably the kink where the irreversible term switches at each reversal).
- Headline figures: `fL`, `fH`, `peak` identical. Larger than $10^{-3}$ relative only: `resp.thdOp` ($7\times10^{-3}$ to $1.4\times10^{-2}$; OPT-PP-EI 0.1664 → 0.1642 %), `PhystJA` (up to 1.8 %), `jaP.k` (about $4\times10^{-3}$). The THD curves and the magnetizing-current waveform change at the percent level.
- Time of a fresh design (includes the $k$ calibration): 44 ms → 61 ms.

## Work
1. Measure before: time `TX.design` on OPT-PP-EI (fresh process, 5 runs) and record `thdOp`, `PhystJA`, `jaP.k` for the six templates and `6v6pp`.
2. Apply the change in `engine.js` and in `transformer.ts`. Build.
3. **Acceptance numbers** (reproduce them; if one is outside, stop and report rather than adjust):
   - jump test: perturb `V` inside `thd()` by a relative $10^{-11}$ (temporary local copy, do not commit): `tFull` changes by less than $10^{-7}$ at every point for OPT-SE-EI and OPT-PP-EI;
   - `fL`, `fH`, `peak` unchanged to $10^{-9}$ on the six templates;
   - `thdOp` within 2 % of the before values; `PhystJA` within 3 %; `jaP.k` within 1 %;
   - fresh `TX.design` OPT-PP-EI under 2 times the before time.
4. `python3 tests/extra/classic.py` prints an empty list; every classic still shows only blue, green and info.
5. Baseline: `pnpm baseline:capture` (the guard will say the legacy sources changed; that is expected). Review the diff by group: expect changes in `tx-design`, `tube-run`, `tube-stage` and `tx-material` hysteresis and loop cases, none in `domain` other than classics that embed a design. Report lines changed per fixture file. Commit fixtures separately, message says "task 009: Heun in jaRun".
6. Then `pnpm test:baseline -t legacy` must show 0 failed and `pnpm test:baseline` the port equal to legacy on every hysteresis-related case it matched before; the 41 known port failures may remain (record the new count and list).
7. Leave the `tFull` tiers and per-case tolerances in `cases.ts` as they are; they are tightened in chat after a Linux rerun measures the new cross-platform noise.
8. One full `python release.py` at the end. If a check fails on a number that moved, say which check and by how much; do not edit a check to pass unless the change is explained by the integrator, and say so.
9. docs/08-app-features.md: an entry saying the hysteresis integrator is now second order, with the headline drift figures above. User manual: if a text describes the hysteresis integration, correct it (search `manual.js` and `manual_es.js` for "Euler" and "step"; the reference list entry for Jiles and Atherton needs no change).

## Not in this task
Accuracy in deep saturation (core driven past the knee, THD above 100 %, about 1 % residual error): recorded as a future task in docs/11-roadmap.md. Changing `ns`, `dBmax`, the cycle count, `jaParams` or the optimization search. Fixing the 41 port failures. The test levels plan.

## Result file
`tasks/009-result.md`, under 25 lines: before and after table (thdOp, PhystJA, jaP.k for the six templates and the classic), the acceptance numbers, timing, fixture lines changed per file, new port failure count, release.py outcome.

Commit in parts: engine change (both files) first, fixtures second. Pull main first, author Leandro Cargnelutti <leandrocarg92pr@gmail.com>, push.
