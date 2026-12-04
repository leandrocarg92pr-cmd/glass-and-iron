# Engine baseline (golden master)

The legacy engines (`engine.js`, `tube.js`, `templates.js`, and the grading and healing functions in `ui.js`, all
at the repository root) are run on fixed inputs. Their outputs, stored in `fixtures/`, are the reference the
TypeScript port must reproduce.

```bash
pnpm test:baseline      # check every implementation in impls.ts against fixtures/
pnpm baseline:capture   # rerun the legacy engines and rewrite fixtures/
```

Capture only when the legacy code changes on purpose, or when cases are added. A capture runs the legacy code twice
and fails if the two runs differ.

| File | Role |
|---|---|
| `engines.ts` | The contract: the functions of `TX`, `TUBE` and the domain module that the cases call |
| `legacy.ts` | Loads the legacy files unchanged, with their globals passed in explicitly |
| `cases.ts` | 163 cases in 8 groups (domain, tx-material, tx-geometry, tx-design, tube-model, tube-run, tube-stage, tube-driver) |
| `normalize.ts` | Drops functions, rounds to 12 significant digits, tags NaN and ±Infinity |
| `compare.ts` | Tolerant comparison: \|a − b\| ≤ 1e-12 + 1e-9 · max(\|a\|, \|b\|); reports the path of each difference |
| `impls.ts` | Implementations under test: `legacy` now; add the TypeScript engines here |
| `fixtures/*.json` | The captured outputs, one case per line |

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
