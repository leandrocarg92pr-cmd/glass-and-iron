# Task 008 result: engine baseline repair (2026-12-06)
Env: Windows 11 x64, Node 26.14.0, pnpm 12.18.0 (via npx; no global pnpm). `baseline:capture` was broken on Windows (`VAR=1 cmd`); now `node tests/baseline/capture.mjs`.
Before: 327 tests, 67 failed: legacy 41 (tx-design 31, tube-model 6, tube-stage 3, domain 1), typescript 26 (tx-design 26). Linux-only failures in the brief (convertModel/EL34/pow, hysteresis/NO35) pass here.
After: 328 (+ guard), legacy 0 failed, typescript 41 failed (below). Vitest 15–17 s; `pnpm test:run` 41 failed / 290 passed, same 41.
Leak: none (every case alone on a fresh `loadLegacy()` = in sequence = repeated). Nondeterminism: none (two processes identical).
Method: ran legacy at every commit since the capture (5521d1a) against the fixtures; a case's first failing commit names the cause.

| Class | Cases | Cause |
|---|---|---|
| stale | domain/classics | 4e177fd (6v6pp stack 50→35 mm), bb76519 (300bkd classic) |
| stale | tx-design ×31 | 866ab47/46f1cbf (resp.vt, zin; peak from 1 kHz), 987680f (PP DC: equal halves, joint gap; PT cases) |
| stale | parseSpice ×6 | 25e205d (notice lines); Koren_Tube.lib also ca7b973 (ratings) |
| stale | extractLin ×3 | d3cf1ce (task 002 pentode two-port: Vcs, gms, gsp, mus) |
| noise | typescript tx-design ×26 | resp.tFull only; port = legacy@5521d1a exactly, which differs from the fixture there too (max 16.5 %) |
| leak, nondeterministic, near-zero, unexplained | 0 | |

The 26 legacy tx-design cases also had the tFull noise; their stale differences decided the class. tFull is ill-conditioned: a 1-ulp change in Math.sin/exp/pow/log moves it by up to 27 % (template/OPT-PP-EI); fixture platform unknown, so this is the likely cause.
Tolerances: none loosened (Windows runs are bit-identical). `tol` per case and `scaleRel` added, unused. For the Linux rerun: expect tFull failures (owner decision: tol ≫ 1e-4 or drop tFull from the cases), convertModel/EL34/pow ~1e-7 and hysteresis/NO35 loopEnergy 2.7e-9 per the brief's Linux run.
Fixtures recaptured (stale only; noise-only lines kept): domain 1 line, tube-model 6, tube-stage 3, tx-design 31; tube-run and template/PT-TOR, PT-60Hz-120V unchanged. Diffs read: domain = 300bkd added, 6v6pp ei.S 35; tx-design matches the changes named above.
Guard: `_meta.json` SHA-256 (CRLF→LF); a `;` appended to engine.js fails it with the required message; passes after revert and after recapture.
Left red: typescript 41 = exactly the 41 recaptured cases; the port predates tasks 001–006 (e.g. template/OPT-PP-EI Lm 92.0 vs port 130.6 H, Rgap 8798 vs 0). Port bugs, not fixed here.
`check` added (`pnpm typecheck && eslint && vitest run`): tsc 0 errors, eslint 0 errors / 10 warnings (pre-existing), vitest fails only on those 41.
Note: engine.js `kCache` keys on k, c, kh, beta, jaBR only, not the whole material; no leak with the current cases.
