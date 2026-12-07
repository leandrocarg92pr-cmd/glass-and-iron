# Task 012: golden outputs for the print-only checks
STATUS: ready. Written 2026-12-07 in chat. Depends on task 011 (`main` at b379c05 or later). Do the parts in order, one commit each, push at the end of each.

Purpose: most `check*.py` print values and never compare them (`check3` prints `Output power (fundamental) 54.1 W` and passes whatever the number is). Since task 010 a thrown error turns them red, but a wrong number does not, so `changed` can select 28 checks for an `abKnee` edit and none of them can fail. Store each print-only check's current output as a golden file and fail when it differs (numbers with a tolerance, text exactly). No check script is rewritten.
Do not change: app behaviour (no edit to any part), the engines, the levels' membership, `tests/map.json` / `fmap.json`. Check scripts are not edited unless Part B says so; if one is, run `python tests/mkmap.py <name>` for it.

## Design (decided; deviate only with a reason in the result file)
- Golden = the script's stdout after normalisation, in `tests/golden/<script>.txt` (extras: `tests/golden/extra-<script>.txt`). Normalisation (in `tests/golden.py`): CRLF to LF, strip trailing spaces, drop lines that match a pattern from `tests/golden/IGNORE` (one regex per line with a `#` reason; timings, temp paths, wall-clock), blank lines dropped.
- Comparison: split each line into numeric tokens (ints, floats, `1e-5`, with a leading minus) and the text between them. Same number of lines, same text, numbers equal within relative 1e-6 / absolute 1e-9, per-script override in `tests/golden/tol.json` (Linux needed 1e-6 for check44's migration comparison; do not loosen below what two OSes need). Report the first 5 differing lines as `golden <script> line N: was ... now ...`.
- Scope: scripts with no failure path (no `sys.exit`, no `FAIL`/`ok` lines): the Part B inventory decides. Scripts that already assert (check37 style `ok`/`FAIL` lines) are left alone.
- A script in scope with no golden file is a failure (`no golden: run python release.py --update-golden <name>`), never a silent pass.
- `python release.py --update-golden [names]` is the only way a golden changes: it runs the named scripts, writes the files and prints a unified diff against the old ones. Never run implicitly, never by `full`.

## Part A: tests/golden.py
`normalise(text)`, `compare(golden, text, tol)` returning a list of differences, and `python tests/golden.py --selftest`: synthetic cases (equal, number inside tolerance, number outside, extra line, missing line, text change, IGNORE line, CRLF). All must pass.

## Part B: inventory and goldens
1. Classify every `check*.py` and the extras that run in `full` (boot, classic, fresh, ro, libnames, notice, saved, lat...): (a) asserts already; (b) print-only and deterministic; (c) print-only but nondeterministic or environment-dependent. Table in the result file (name, class, lines of output).
2. Run each (b) three times on Windows with `--jobs 4`; the normalised outputs must be identical. A differing line is either an IGNORE pattern (with its reason) or, if it is a real number that wanders, a reason to put the script in (c). Do not edit scripts to hide a print.
3. (c) scripts: say why, and either leave them as today or list the minimal change that would make them deterministic (not done here).
4. Commit the goldens (expect under 300 KB in total).

## Part C: release.py
Add a judge for scripts in scope (the `judge=` hook of `step`; code in `tests/golden.py`, a few lines in release.py): after the script exits 0, compare its output with the golden and record the differences as the failure detail. `--update-golden` as in the Design. `--dry-run` marks steps with a golden (`golden` after the name). A change to `tests/golden.py` or `tests/golden/*` is a harness change: full run. Two runs of `release.py full --jobs 4` must be ALL GREEN with the goldens in place.

## Part D: mutation test (acceptance, show every row in the result)
Pick 4 behavioural mutants that change a number a user sees, none a `throw`: a constant in a formula, a sign, a threshold, one coefficient. Two in `abui.js` (include `abKnee`, which `changed` selects 28 checks for), one in `ui.js`, one in `tube.js` or `engine.js`. For each, on a scratch edit that is reverted with `git checkout`:
1. `python release.py --dry-run changed --explain`: the selected steps.
2. `python release.py full --jobs 4`: which steps go red.
3. Report: killed (some step red) or survived; and whether every killer is inside the `changed` selection.
Targets: at least 3 of 4 killed by `full`; for every killed mutant at least one killer inside the `changed` selection. A survivor is a gap, not a failure: name the screen that shows the number and say why no check reads it. A killer outside the selection means the function map is unsound: stop and fix that first.

## Part E: docs and result
README.md (levels and tests) and CLAUDE.md (Tests): where goldens live, that `--update-golden` is the only way to change one and its diff must be read before committing, how to add an IGNORE pattern. Update HANDOFF.md. Write `tasks/012-result.md` (under 20 lines: inventory counts, the three-run determinism result, the IGNORE patterns, the four mutant rows, the two full runs), commit, push.

## How to test
`python tests/golden.py --selftest` after Part A; `python release.py --dry-run full` shows the steps with goldens; run single scripts through `python release.py changed` while developing (touching `tests/golden.py` forces full, so test the judge with `--dry-run` and a direct call first).
