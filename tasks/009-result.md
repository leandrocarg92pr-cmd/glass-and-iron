# Task 009 result: Heun (RK2) in jaRun (2026-12-06)
Env: Windows 11 x64, Node 26.14.0. Change exactly as briefed, in `engine.js` and `transformer.ts`; index.html rebuilt. Manuals: no text on the integration (no "Euler"; only the Jiles–Atherton reference), unchanged.

| Case | thdOp % Euler → Heun | PhystJA W Euler → Heun | jaP.k Euler → Heun |
|---|---|---|---|
| OPT-SE-EI | 0.16127 → 0.16010 (−0.72 %) | 0.3036 → 0.3056 (+0.65 %) | 22.086 → 22.169 (+0.37 %) |
| OPT-SE-TOR | 0.09881 → 0.09880 (−0.01 %) | 0.1767 → 0.1767 (−0.04 %) | 18.986 → 19.076 (+0.47 %) |
| OPT-PP-EI | 0.16642 → 0.16416 (−1.36 %) | 1.6102 → 1.6095 (−0.04 %) | 22.086 → 22.169 (+0.37 %) |
| OPT-PP-TOR | 0.08589 → 0.08613 (+0.27 %) | 0.7620 → 0.7618 (−0.02 %) | 18.986 → 19.076 (+0.47 %) |
| PT-EI | – | 3.1166 → 3.1742 (+1.85 %) | 50.644 → 50.865 (+0.44 %) |
| PT-TOR | – | 1.0378 → 1.0388 (+0.10 %) | 18.986 → 19.076 (+0.47 %) |
| 6v6pp | 0.07760 → 0.07651 (−1.41 %) | 1.1274 → 1.1268 (−0.05 %) | 22.086 → 22.169 (+0.37 %) |

Acceptance (all inside): jump test ($10^{-11}$ on V in thd()) OPT-SE-EI 2.7e-2 → 4.1e-9, OPT-PP-EI 5.4e-2 → 3.0e-10 (< 1e-7); fL, fH, peak bit-identical on the six templates; thdOp ≤ 1.41 % (< 2), PhystJA ≤ 1.85 % (< 3), k ≤ 0.47 % (< 1).
Timing, fresh-process TX.design OPT-PP-EI, 5 runs: Euler 127–168 ms (median 146), Heun 169–178 ms (median 176), ratio 1.20 (< 2).
Accuracy vs Heun with 16× finer steps (tFull): OPT-SE-EI Euler 6.7 % → Heun 0.84 %, OPT-PP-EI 38 % → 1.0 %, 6v6pp 9.4 % → 1.4 %. Outside the brief's prototype: OPT-PP-TOR 61 % → 15 % (point [7], 2.32 → 6.84 %, ref 5.93), rating-sine 40 % → 12 %, NI50 material 2814 % → 175 % at THD > 1000 % (deep saturation, future task); the 12–15 % points sit just past saturation.
classic.py: `[]` (needs PYTHONIOENCODING=utf-8 on Windows: the ✓ in its print crashed cp1252). Both classics, 6v6pp 44 rows and 300bkd 46, only blue/green/info.
Fixtures (commit 39eabe9): tx-design 32 lines, tx-material 3 (hysteresis GO-EI, NO35, NI80), _meta 1; domain, tube-model, tube-stage unchanged. The brief expected tube-run and tube-stage changes: they don't call jaRun, nothing moved; the recapture rewrote 9 tube-run near-zero noise lines, restored as in 008. Largest: NO35 loopEnergy at 1.2 B_lim 100107 → 357 J/m³ (Euler blow-up); tFull points up to 3× (above).
Baseline: `-t legacy` 164 passed, 0 failed; full 41 failed / 287 passed, exactly the same 41 port cases as task 008. The port now matches legacy on every tx-material hysteresis case (same as before); cases.ts tolerances untouched.
release.py (full): 54 passed, 0 failed, ALL GREEN, 2976 s; no check needed a change.
Not done here: publishing and copying to the Source folder (not asked); docs/08 not written to the claude.ai project.
