# Task 010 result: test levels (Windows, 4 CPUs)

**Times.** Before: one serial full run, 2976-3060 s. After (`--jobs 3`, the default): static 34 s, ui 106 s (target 180), engine 285 s (480), full 1162 s (25 min = 1500). `full --jobs 4`: 892 s, all green, after check30 and check42-44 got 600 s (at 300 s check43 timed out in 3 runs of 3).
**Pass lists.** full --jobs 3 and the four --jobs 4 runs list the same 57 steps (the old 54 plus node --check, lint, baseline); only check43's timeout differed.
**Part A failures.** The new detector (FAIL/PAGEERR lines, tracebacks, non-empty `errs [...]`) failed check.py, check8, 9, 10, 26, 28: all one page error, "Cannot read properties of null (reading 'ab')". Cause: the class AB card queued a draw that ran after the case left the tube stage (switching to PT nulls `S.tube`, `tubeRes` keeps the last stage); `abState` then read `S.tube.ab`. Fixed in abui.js.
**Part D found a second app bug.** In Spanish, with the 300B cathode-driven classic, a Diagnostics cell whose translation equals its English text ("23.01 V pk, P_o 10.9 W") was re-translated every frame and gained one nested `span.xsw` per frame (341 after 6 s). Fixed in i18n.js; check43/44 timed out on it with `quiet()`.
**Scripts with no failure path** (they print, never exit non-zero or print FAIL): check.py, check2-check32, ro, boot, classic, fresh, libnames; harvest is judged by release.py from miss.json. ro, fresh and check30-32 print error lists without the `errs`/`errors` label, so a page error there still passes unless it raises.
**Waits.** tests/wait.py `quiet()` (DOM unchanged 300 ms) and `until()`; 18 scripts use it. Literal sleeps 715.7 s → 301.2 s. Kept as fixed sleeps because their output changed: check32 (EL34 model order and its numbers), check34 (Stop no longer caught a running search), check44's three Diagnostics waits (rows below green 3 → 0), harvest's snapshot. Harvest total unchanged (642).
**`changed` dry runs** (before the Part D files existed): i18n.js → 49 steps (48 mapped checks + the Spanish scan); engine.js → 25 (test.js, eng.js, drv.js, 9 engine checks, 14 mapped UI checks; no Spanish scan); README.md → 0 after static.
**Slowest steps now** (full --jobs 3): harvest 642 s, saved 600 s, check43 221 s, check30 202 s, check44 190 s.
**Screenshots** go to `fr/<script>_<name>.png` (47 paths in 25 checks), so parallel checks never overwrite each other.

**Not done / limits.**
- regr.js is not run: it needs a hand-made `fr/tube.bak.js`.
- i18n.js maps to nearly every check (translation runs on every redraw), so `changed` after a text edit is close to full.
- The skill glass-iron-ship disagrees (not edited): it says `./ship.sh quick` for a smoke run and about 15 min for the full run; now the levels are static/ui/engine/full/changed, `quick` = ui, and full is about 20 min with `--jobs 3`.
- The live artifact is not republished: the abui.js and i18n.js fixes reach users at the next ship.
