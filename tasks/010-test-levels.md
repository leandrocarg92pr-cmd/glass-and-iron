# Task 010: test levels, real failure detection, faster full run
STATUS: ready. Written 2026-12-06 after profiling in chat. Depends on tasks 008 and 009 (baseline repaired, Heun in jaRun; `main` at 18e12c6 or later). Do the parts in order, one commit each.

Purpose: renaming a UI variable must not start a 50-minute run. Give `release.py` levels (static, ui, engine, full, changed), make "ALL GREEN" mean what it says, and shorten the full run. Do not change app behaviour, the engines, or the baseline harness; the one allowed app edit is the `'ab'` fix in Part A.

## Measured before (2026-12-06)
- Linux, 2 cores, serial, no ngspice: 1598 s (26.6 min) for 54 steps. Windows, `python release.py`, task 009: 2976 s (about 50 min), 54 passed.
- Four steps are 61 % of the Linux time: `harvest.py` 403 s, `check44.py` 237 s, `saved.py` 199 s, `check43.py` 130 s. The 44 `check*.py` have a median of 13 s; slowest after those: `check34` 47 s, `check30` 40 s, `check32` 37 s, `check29` 33 s, `check40` 27 s.
- Literal `wait_for_timeout` calls (no loops counted): about 684 s over the suite. Largest: `check44` 85 s, `check43` 82 s, `harvest` 32 s, `check29` 30 s, `check32` 29 s, `check42` 26 s, `check38` 23 s, `check39` 18 s, `check33` 15 s, `check28` 15 s, `check36` 13 s, `boot` 12 s, `check13` 12 s, `check37` 11 s.
- `release.py` marks a failure only on exit code != 0 or the regex `Traceback|pageerror|Error:`. The checks print `PAGEERR` (32 places) and `FAIL` (17), which the regex does not match. `check.py`, `check8`, `9`, `10`, `26`, `28` print `PAGEERR Cannot read properties of null (reading 'ab')` and still pass. Only 12 scripts end with `sys.exit(1 if bad else 0)`; the rest pass whenever they do not crash.
- Many checks write screenshots to bare names (`s1.png`, `k1.png`, `J1.png`, ...) in the current folder, which is the repository root.
- Fresh frontend baseline: `pnpm test:baseline -t legacy` 7 to 15 s.

## Part A: failure detection (first, alone)
1. In `release.py` replace `BAD` by a multiline pattern that matches a line starting with `FAIL` or `PAGEERR`, plus `Traceback` and `pageerror:`. Check the existing outputs: lines like `ok   ...` and `no page errors []` must not match.
2. Run the full suite once with it. List every check that turns red. The six known: `check.py`, `check8`, `9`, `10`, `26`, `28` (`'ab'`).
3. Find the cause of `Cannot read properties of null (reading 'ab')` (open the page in Playwright, print the stack from the `pageerror` event). If the fix is up to 5 lines in the app, make it in its own commit with a message that names the cause, and rebuild. If it is larger or unclear, stop: leave those checks red, do not hide them, and describe the cause and the proposed fix in the result file.
4. Prove the detector: add a temporary `throw new Error('x')` at the end of the ui.js start-up, run `python release.py ui` (after Part B) or any single check, confirm it goes red, revert.
5. List in the result file the scripts that have no failure path (no `sys.exit(1)`, no `FAIL` print), with what they print. Do not convert them in this task.

## Part B: levels in `release.py`
`python release.py [static|ui|engine|full|changed] [--jobs N] [--verbose]`; `./ship.sh <level>` passes through. `quick` stays as an alias of `ui`. Default (no argument) stays `full`.
- **static** (target under 60 s on Windows, not counting the first install): build, user folder, `node --check` on every `.js` part, a lint for undefined identifiers on the built bundle (extract the inline script of `index.html` to the temp folder; use the ESLint already in `frontend/node_modules` with a config under `tests/lint/` that sets browser globals, `sourceType: "script"`, rule `no-undef` as error and the globals the parts share; if `frontend/node_modules` is missing print `SKIP lint (run pnpm install in frontend)` and count it as skipped, never as passed), and `pnpm test:baseline -t legacy` (skipped the same way when missing). The port tests are not part of static while 41 cases are red.
- **ui** (target under 3 min): static plus the smoke set: `boot`, `classic`, `fresh`, `ro`, `notice`, `libnames` and the 4 to 6 fastest `check*.py` that Part C says cover the most UI parts. `saved.py` and `harvest.py` are not in it.
- **engine** (target under 8 min on Windows): static plus `test.js`, `check41`, `check5`, `check31`, `33`, `38`, `39`, `42`, `43`, `44` and the engine regression extras (`tests/extra/eng.js`, `regr.js`, `drv.js`, `pre.js` if they run today).
- **full**: what runs today, plus the parallelism of Part E.
- **changed**: see Part C.
- Missing tools: if `ngspice` or Node is missing, the checks that need them print `SKIP <name>: <tool> not found` and the level ends `GREEN WITH SKIPS (n)`, never `ALL GREEN`. `full` fails on a missing tool unless `--allow-skips` is given.
- Every run prints at the end the 10 slowest steps and writes `fr/timings.json` (name, seconds, exit code).

## Part C: which files affect which checks (`changed`)
1. `python tests/mkmap.py` writes `tests/map.json`: for each check, the source parts it executes (the parts are the files `build.py` splices: engine.js, tube.js, templates.js, manual.js, manual_es.js, ui.js, libui.js, fomui.js, spiceui.js, i18n.js, schem.js, drvui.js, optui.js, zobui.js, abui.js, plus shell.html). Measure with Chromium JS coverage (CDP `Profiler.startPreciseCoverage`) through a small hook enabled by an environment variable, so the checks need no edits; map covered byte ranges of the inline script back to parts using the offsets of the splice in `build.py`. A part counts as executed only if at least one function body of it ran during the check beyond start-up (subtract what a bare `boot.py` executes). If coverage proves impractical in a day of work, fall back to a hand-written map in the same file format and say so in the result file.
2. `python release.py changed` takes the files changed against `origin/main` plus the working tree, always runs static, and adds: the checks whose map lists a changed part; `harvest.py` when any part with user-visible text changed (anything but engine.js, tube.js, wolpert.js, test.js); `saved.py` when ui.js, libui.js, templates.js or shell.html changed; everything (full) for an unknown file type or a changed `release.py`, `build.py`, `txpaths.py`, `tests/serve.py`; static only for `docs/`, `tasks/`, `*.md`, `frontend/` (the frontend runs its own `pnpm check`). Print each chosen check with the reason.
3. Acceptance: touching only `i18n.js` runs static, the checks that map to it and `harvest.py`, and not the engine checks; touching only `engine.js` runs static, engine-level checks and every check that maps to it, and not `harvest.py`; touching only `README.md` runs static only. Show the three runs in the result file.
4. The map is documentation of the dependency, so a check missing from it is a failure of `mkmap.py`, not a silent omission. Add `python tests/mkmap.py` to CLAUDE.md as the command to run when a check is added.

## Part D: waits on conditions
1. Add `tests/wait.py` with a helper `quiet(pg, quiet_ms=200, timeout_ms=15000)`: installs once per page a `MutationObserver` on `document` that records the time of the last mutation, and waits (`wait_for_function`) until no mutation has happened for `quiet_ms`. Also `until(pg, js, timeout_ms)` for a specific condition.
2. In the checks listed under "Measured before", replace each fixed `wait_for_timeout(N)` with `quiet` or `until` when the next step only reads state; keep a fixed wait where real time is the point (animations, a debounce with a known delay) and mark it `# real time`. Start with `check44`, `check43`, `check29`, `check32`, `check42`, `check38`, `check39`, `check33`, `check28`, `check36`, `boot`, `check13`, `check37`, `harvest`.
3. Rule: a check's printed numbers must be identical before and after for every check that is deterministic. Run each changed check before and after and diff the output; a difference means the wait was hiding real latency, so revert that replacement and keep the sleep. Report any that you reverted.
4. Target: literal sleeps summed over the suite under 180 s, and no change in what any check asserts.

## Part E: parallel full run
1. `--jobs N` (default `min(3, cpu_count)`; `--jobs 1` gives the old serial order). Run steps in a pool, longest first using the last `fr/timings.json` (fall back to the list order); build and user folder run first, alone; harvest and saved start first.
2. Make parallel runs safe: every screenshot goes to `fr()` (replace the bare names listed above); no two scripts write the same file; scripts that use the temp folder use their own names (check31 and check33 ngspice files, `harvest` output `fr/h/miss.json`, `pp.json` copy is made once by `release.py`). Verify by running `--jobs 4` three times in a row and comparing the pass lists.
3. Output: print each step when it finishes, final summary sorted by name; a failure prints the last 5 lines as today.
4. Memory: each Chromium takes roughly 300 to 500 MB; mention the number in the README next to `--jobs`.

## Acceptance
- Part A: detector proven by the injected throw; the six `'ab'` checks green (fixed) or red with the cause reported.
- `static` under 60 s, `ui` under 3 min, `engine` under 8 min, `full --jobs 3` under 25 min and `full --jobs 4` under 20 min on the Windows PC, all ending `ALL GREEN` and running the same checks as before (the 54 steps) plus the lint.
- Same pass list as before the task for `full` (apart from the six if Part A leaves them red), compared by step name.
- The three `changed` runs of Part C.
- Sum of literal sleeps under 180 s (print it with a one-line `grep`).
- A table of before and after times per level in the result file.

## Not in this task
Converting print-only checks to assertions, moving checks into the vitest baseline, the 41 port failures, CI, any physics change, speeding up `saved.py` internals (145 contexts; only parallelism helps it here), a UI test framework change.

## Docs
CLAUDE.md "Ship" and "Tests" sections and README: the levels and when to use them (UI-only edit: `python release.py changed` then `ui`; engine edit: `engine`; before publishing: `full`), `--jobs`, `tests/map.json` and `mkmap.py`, the lint config. docs/08-app-features.md: one line. Do not edit the `glass-iron-ship` skill; list in the result file which of its lines now disagree (it says `./ship.sh quick`, about 15 min), the owner updates it from chat.

## Result file
`tasks/010-result.md`, under 30 lines: before and after times per level, the failures Part A uncovered, the `'ab'` cause, the scripts with no failure path (names only), reverted waits, the three `changed` runs, remaining slowest 5 steps, what you could not do.

Commit in parts A, B, C, D, E; pull main first; author Leandro Cargnelutti <leandrocarg92pr@gmail.com>; push after each part so a stop leaves a working state.
