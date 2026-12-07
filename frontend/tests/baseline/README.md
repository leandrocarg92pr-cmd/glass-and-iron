# Engine baseline (golden master)

The legacy engines (`engine.js`, `tube.js`, `templates.js`, and the grading and healing functions in `ui.js`, all
at the repository root) are run on fixed inputs. Their outputs, stored in `fixtures/`, are the reference the
TypeScript port must reproduce.

```bash
pnpm test:baseline      # check every implementation in impls.ts against fixtures/
pnpm baseline:capture   # rerun the legacy engines and rewrite fixtures/
```

Capture only when the legacy code changes on purpose, or when cases are added. A capture runs the legacy code twice
and writes nothing if the two runs differ.

## Before and after changing legacy code

1. Before: `pnpm test:baseline` must show 0 failed for `legacy`.
2. Change `engine.js`, `tube.js`, `templates.js` or the grading and healing parts of `ui.js`.
3. `pnpm test:baseline` now fails on **fixtures were captured from the current legacy sources**: `fixtures/_meta.json`
   holds a SHA-256 of every legacy text the cases read (CRLF counted as LF), so an edit can't leave the fixtures stale
   silently. The other failures show what your change moved.
4. `pnpm baseline:capture`, then review `git diff fixtures/`: **the recapture diff is what you review**. Every changed
   line should be explained by your change. Commit the fixtures in their own commit naming the groups and the cause.

The current fixtures were captured on Windows 11 x64, Node 26.14 (`_meta.json` records it).

## Tolerances

Default: \|a − b\| ≤ 1e-12 + 1e-9 · max(\|a\|, \|b\|). A case may pass `tol` as the fourth argument of `add()` in
`cases.ts`: `rel`, `abs`, and `scaleRel`, which compares a value near zero against the largest magnitude in its own
array or object (+ scaleRel · scale). Rules: loosen only with a comment giving the measured maximum difference (two
platforms or two runs) and the reason (iterative solver, fit, near-zero); set it to about 10 times that difference;
nothing above 1e-4 without the owner's approval. Cases that pass at the default keep it.

A tolerance can also depend on the value: `at(path, expected)` returns overrides for one number. `GROUP_TOL` and
`CASE_TOL` in `cases.ts` hold the group and per-case rules, each with its measurement.

Known sensitive output: `resp.tFull` (THD of the magnetizing current at full power, 10 to 250 Hz) in `tx-design`. It comes
from `jaRun` in `engine.js`, the hysteresis loop. With the first-order step (before task 009) the sub-step count jumped
with the input and a 1e-15 change moved saturated points by up to 3.7e-1; the second-order (Heun) step removed that.
What is left: points with expected THD above 100 % (core saturated, 10 to 17 Hz at full power) use rel 3e-2 (measured up
to 3.3e-3 between Linux and Windows); 1 % to 100 % use rel 1e-8 (measured 1.1e-9); below 1 % the default. About 1 % integration
error remains in deep saturation (a future task); it does not affect the comparison, which is against the legacy engine itself.

| File | Role |
|---|---|
| `engines.ts` | The contract: the functions of `TX`, `TUBE` and the domain module that the cases call |
| `legacy.ts` | Loads the legacy files unchanged, with their globals passed in explicitly |
| `cases.ts` | 163 cases in 8 groups (domain, tx-material, tx-geometry, tx-design, tube-model, tube-run, tube-stage, tube-driver) |
| `normalize.ts` | Drops functions, rounds to 12 significant digits, tags NaN and ±Infinity |
| `compare.ts` | Tolerant comparison (see Tolerances); reports the path of each difference |
| `impls.ts` | Implementations under test: `legacy` and the TypeScript port |
| `fixtures/*.json` | The captured outputs, one case per line |
| `fixtures/_meta.json` | Hash of the legacy sources at capture, OS and Node version |
| `capture.mjs` | Runs the suite with `UPDATE_BASELINE=1` on any OS |

## Adding the TypeScript port

Build `{ TX, TUBE, domain }` from the new modules with the shapes in `engines.ts`, then add it to `impls.ts`.
Every case then runs on both implementations against the same fixtures. If a group isn't ported yet, add an
adapter that passes through to the legacy implementation for that part.

## Not covered

- `diagnostics()` and `tubeParams()` in `ui.js` read the page's global state, so they can't be loaded alone. The
  tube cases rebuild the parameters `tubeParams` would produce. Extract both as pure functions during the port and
  add cases for them.
- The optimization search (`optui.js`) and the PT winding link (`linkPT` in `ui.js`) are UI-bound in the same way.
- The ngspice comparisons stay in the old `check31.py` and `check33.py`.
