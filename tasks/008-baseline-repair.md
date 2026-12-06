# Task 008: repair the engine baseline (frontend/tests/baseline)
STATUS: ready. Written 2026-12-06 after a profiling session. Independent of task 007; do not touch the legacy engines, the TypeScript engines or the app.

Purpose: `pnpm test:baseline` is the fast numeric tier of the test plan (about 8 s for 327 tests), but today it is red: in a Linux run with Node 22, 74 of 330 tests failed, 44 of them on the `legacy` implementation against its own fixtures. A red baseline is noise, so nobody can use it to skip the 26-minute Playwright suite. Make it trustworthy: find why legacy disagrees with its fixtures, fix the cause (not the symptom), and add a guard so it cannot go stale silently.

## Observed (Linux, Node 22.23, legacy implementation, tolerance $|a-b|\le10^{-12}+10^{-9}\max(|a|,|b|)$)
- `domain › classics`: fixture lacks `300bkd`; `6v6pp.design.ei.S` is 50 in the fixture, 35 now.
- `tx-design › template/OPT-SE-EI`: `result.resp.peak` fixture $-0.074$, now $6.9\times10^{-4}$; `resp.tFull[0..5]` differ by $3\times10^{-4}$ to 4 %. The TypeScript port matches the fixture on `peak` and not on `tFull`, which is suspicious.
- `tube-model › convertModel/EL34/pow`: $\sim10^{-7}$ relative (`K`, `V0`, `Vk`, `ex`).
- `tube-stage › extractLin/fixed/EL34/SE`: `gm` $\sim10^{-7}$, `mu` $\sim3\times10^{-6}$, `mus` 9.78 vs 4.67.
- `tx-material › hysteresis/NO35`: `loopEnergy[3]` $2.7\times10^{-9}$ relative (fails on both implementations).
- Counts: legacy 44 failed (tx-design 31, tube-model 8, tube-stage 3, domain 1, tx-material 1), typescript 30 (tx-design 27, tube-model 2, tx-material 1).
These are observations, not diagnoses. Do not assume a cause.

## Part A: diagnose first (write nothing to fixtures yet)
1. Use Node ≥ 24.15 (`.nvmrc`). Run `pnpm install`, then `pnpm test:baseline --reporter=json --outputFile=<tmp>/before.json`. Record OS, `node -v`, counts per implementation and per group.
2. **Stale?** Find the commit that last changed `frontend/tests/baseline/fixtures/` and diff `engine.js tube.js templates.js ui.js` since it (`git diff <commit>..HEAD -- <files>`). Tasks 004 to 006 changed legacy code; list which failing cases are explained by a deliberate change (name the change).
3. **Order dependence?** `impls.ts` builds one shared legacy instance and all cases run on it in sequence, so a case that mutates its result or an engine-internal cache can change a later case. Run every case alone on a fresh `loadLegacy()` and compare with its in-sequence result. Any difference is state leakage: find which case mutates what.
4. **Determinism.** Run every case twice in one process and in two separate processes (no state shared). Any difference means the case depends on `Math.random`, `Date`, iteration order or similar; name it.
5. **Platform noise.** For iterative cases (`convertModel`, `extractLin`, `jaRun`, `loopEnergy`, `respond`) measure the largest relative difference between this run and the fixture, per case, after the stale and leakage causes are removed.
6. Classify every failing case into exactly one class: **stale** (legacy changed on purpose), **leak** (order dependence), **nondeterministic**, **noise** (same code, same order, last digits), **near-zero** (value close to 0 so the absolute floor is too small), **unexplained**. Write the table to the result file. Anything unexplained stops that case: do not recapture it, do not loosen it, report it.

## Part B: fixes
1. **Leaks and nondeterminism:** fix in `cases.ts` / `impls.ts` (clone inputs, fresh engine per group, seed or remove the random source in the case). Never edit `engine.js`, `tube.js`, `templates.js`, `ui.js` or the TypeScript engines in this task.
2. **Tolerances.** Add an optional `tol` to `add(group, id, run, tol?)` in `cases.ts` and use it in `baseline.test.ts`. Add to `Tolerance` an optional `scaleRel` so a value near zero is compared against the largest magnitude in its own array or object: pass when $|a-b|\le \text{abs}+\text{rel}\max(|a|,|b|)+\text{scaleRel}\cdot\text{scale}$. The default stays $\text{rel}=10^{-9}$, $\text{abs}=10^{-12}$, `scaleRel` off, so every case that passes today keeps its strictness. A loosened case needs a comment with the measured maximum difference and the reason (iterative solver, fit, near-zero). Set the tolerance to about 10 times the measured maximum difference between two platforms or two runs, never above $10^{-4}$ without a note in the result file for the owner to approve.
3. **Recapture** (`pnpm baseline:capture`) only for the stale class, after Parts A and B1 and B2 are in. Commit the fixtures in their own commit; the message lists the groups changed and the cause. Report lines changed per fixture file and read the diff of `domain.json` and `tx-design.json`.
4. **Staleness guard.** At capture, store in `fixtures/_meta.json` a SHA-256 of the legacy sources the cases read: `engine.js`, `tube.js`, `templates.js` and the four `ui.js` slices that `legacy.ts` extracts (`fxSrc`, `keyOfSrc`, `gradeSrc`, `healSrc`), with `\r\n` turned into `\n` before hashing so Windows and Linux agree. Add a test `fixtures were captured from the current legacy sources` that fails with "legacy engine changed since the baseline was captured: run pnpm baseline:capture" when the hash differs. `readFixtures()` must skip `_meta.json`. Document in the README that a legacy engine edit now needs a deliberate recapture, and that the recapture diff is what you review.
5. **Fast tier script.** In `frontend/package.json` add `"check": "tsc --noEmit && eslint && vitest run"` after `next typegen` where `typecheck` needs it (reuse `pnpm typecheck`). If `tsc` or `eslint` already fail, do not fix them here: record the counts in the result file and keep `check` as the intended gate.
6. README of `tests/baseline`: add the tolerance rules, the guard, the platform where the fixtures were captured (OS and Node version) and the command to run before and after changing legacy code.

## Acceptance
- On the machine you run on (Node ≥ 24.15): `pnpm test:baseline` ends with 0 failed for both `legacy` and `typescript`, or every remaining failure is a TypeScript-port difference listed with numbers in the result file (port bugs are reported, not fixed here). `legacy` must have 0 failed.
- `pnpm test:run`: 0 failed except the same listed port differences. Time of `pnpm test:baseline` under 20 s.
- The classification table covers every failure from Part A, 0 in "unexplained", or each unexplained case is named and left red.
- The guard test fails when you add a blank statement to `engine.js` (try it, then revert) and passes after a recapture.
- Every loosened case has its measured maximum difference in a comment; a table of them is in the result file.
- `git status` shows changes only under `frontend/tests/baseline/`, `frontend/package.json`, `tasks/`.

## Not in this task
Fixing port differences, adding cases for `diagnostics()`, `tubeParams()`, `optui.js` or `linkPT`, any change to `release.py` or the Playwright checks, ngspice. The levels plan (static, ui, engine, full) is a later task that builds on this baseline.

## Result file
`tasks/008-result.md`, under 25 lines: environment, counts before and after, the classification table, tolerance table, fixture lines changed, anything left red and why. After the Windows run, the chat session reruns `pnpm test:baseline` on Linux to measure cross-platform noise; leave the tolerances at what the Windows evidence supports and say so.

Commit in two parts: harness fixes first, fixtures second. Pull main, commit with author Leandro Cargnelutti <leandrocarg92pr@gmail.com>, push.
