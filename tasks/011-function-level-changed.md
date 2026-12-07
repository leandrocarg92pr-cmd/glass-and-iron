# Task 011: function-level `release.py changed`
STATUS: ready. Written 2026-12-07 in chat. Depends on task 010 (`main` at c5b060e or later). Do the parts in order, one commit each, push at the end of each.

Purpose: a one-function edit in `abui.js` must not select 35 checks, nor `harvest.py` (642 s) and `saved.py` (600 s) when it has nothing to do with them. Today `tests/map.json` records which *parts* a check executes (abui.js: 35 checks, i18n.js: 49, engine.js: 25 steps). Add a second map at function level, map each diff hunk to the functions it touches, and select the checks that ran those functions. The part-level map stays, as the fallback and as `--parts`.
Do not change: app behaviour (no edit to any part), the check scripts, the engines, levels static/ui/engine/full, `tests/map.json` and its format.

## Design (decided; deviate only with a reason in the result file)
- **Baseline is the map's own blob, not `origin/main`.** Function extents are line ranges in the part text the map was built from. `mkmap.py` records, per part, the git blob id of that text. `changed` diffs each changed part against that blob (`git cat-file blob <id>` to a temp file, then `git diff --no-index -U0`), so every hunk is in the map's coordinates and commits made since the map are included (over-selects a little, never under-selects). If the blob is missing (dirty-tree map, shallow clone) or the part changed by more than 40 % of its lines, use the part-level rule for that part and say so. `mkmap.py` must refuse to write `fmap.json` when a part differs from HEAD (commit first), so the blob exists.
- **Hunk to line to function.** Old-side lines of each `-U0` hunk. A pure insertion after old line a touches a function only if start <= a and a+1 <= end. Each changed old line L touches: every function that starts or ends on L, plus the innermost function that strictly contains L. If neither exists the line is top-level.
- **Top-level or unknown** (outside every function: const tables, `Object.assign(I18N.es, ...)`, load-time statements): part-level rule for that part (all checks whose `map.json` entry lists it), as today. Print it.
- **Start-up functions** (run by the bare start-up, both layout flags): every check runs them, so they select the `ui` level (UI_SMOKE + UI_CHECKS), not all 57. Print `start-up function <name>: ui level`.
- **Function run by no check** (count 0 everywhere): select UI_SMOKE only and print `NOT COVERED: <part>:<name>:<lines>`. A syntax error is caught by static.
- **harvest.py** only when the part has user-visible text and a changed line (old or new side) contains a quote character (`'`, `"`, backtick), `TR(` or `I18N`, or the hunk is top-level; and, for function-level parts, the function map selects it. **saved.py**: selected by the function map like any check; keep the SAVED_PARTS rule only for parts using the part-level fallback.
- New flags: `--explain` (per hunk: part, lines, function name or `top-level`, checks chosen, and at the end `function-level N steps, part-level would be M`); `--parts` (today's behaviour exactly).

## Part A: exact function extents (tests/cov/sitecustomize.py)
1. Record for every function V8 reports (count 0 too) `[start, end, name]`, and mark those with count > 0 as ran. Today only start offsets of ran functions are kept.
2. Replace the `src.find(part text)` mapping by provenance: replay build.py's splice on `shell.html` as a list of chunks (text, part, offset in part), split at each marker, so the sub-parts spliced inside ui.js are handled. Trap: offsets inside ui.js are shifted by the length of everything spliced before them (I18N, SCHEM, ..., ABUI); today ui.js offsets are block offsets, not file offsets. Assert that the chunks joined equal `index.html`. Coverage offsets are in the inline script source: locate it in `index.html` (`html.find(src)`) and add the base. Offsets are UTF-16 units: convert to line numbers with `encode('utf-16-le')`, not `str` indices.
3. Self-test (put it in mkmap.py as `--selftest`): for 200 random functions the text at the mapped line range starts with `function`, `async`, an arrow or a method head; print 10 of them. Zero failures required.

## Part B: tests/fmap.json (tests/mkmap.py)
Written next to `map.json` in the same run (one coverage pass, not two). Compact JSON, no indent:
`{generated, parts: {part: blob}, functions: {part: [[startLine, endLine, name], ...]}, universal: {part: [idx]}, checks: {name: {part: [idx, ...]}}}`; indices into `functions[part]`, universal (start-up) functions listed once and removed from the checks. Budget 1.5 MB; if larger, store index runs as ranges. Checks that run engines in Node (check5, 33, 39, 41, 42, 43, test.js, eng.js, drv.js): try `NODE_V8_COVERAGE`; if the engine is loaded through `vm`/eval so the URL is lost, keep those entries part-level only (`"node": true`, no function list) and say so. A check missing from fmap.json is a failure of mkmap, like today. Rerun with names merges as today. Report the total mkmap time on Windows with --jobs 3.

## Part C: `release.py changed`
Implement the Design section. Keep the output of the existing rules (harness files, STATIC_ONLY, engine level, NODE_HELPERS, script itself, not-in-map) unchanged. An engine.js function edit still selects the engine level (Node tests); function level only prunes the browser checks that ran it. Code goes in a new `tests/fplan.py` imported by release.py, not into the 281 lines already there.

## Part D: acceptance (show every run in the result file, with `--dry-run --explain`)
1. One-line logic change (no quote) inside one `abui.js` function: static plus at most 8 steps, no harvest, no saved, no engine. Report the real number.
2. A `ui.js` function that the map says only 1 to 3 checks run: exactly those checks plus nothing else.
3. A string edit inside an `abui.js` function: that function's checks plus harvest.
4. A top-level `const` edit in `abui.js`: the part-level set of today (35 checks), explained as top-level.
5. A start-up function: ui level. A never-run function: smoke set and `NOT COVERED`.
6. An `engine.js` function run by 2 browser checks: engine level plus those 2, not the other 12 mapped UI checks.
7. `README.md`: static only. `Object.assign(I18N.es` string edit in `i18n.js`: as today (known limit, say so).
8. `--parts` output identical to the old `changed` for all of 1 to 7 (diff).
9. Soundness by mutation, on two functions (one `abui.js`, one `ui.js`): insert `throw new Error('mutant')` as the first statement, run `changed --dry-run`, then `python release.py full --jobs 4`; every red check must be in the selected set. Revert with `git checkout`. If a red check is not selected, the map is unsound: fix the cause (usually offsets) before anything else.

## Part E: docs
README.md test section and CLAUDE.md (Tests): `mkmap.py` now writes both maps; refresh it after large edits (the map ages by diff size and `changed` prints the lines changed since the map); the function-level rules above in 6 lines. Update `docs/08-app-features.md` only if README is mirrored there. Write `tasks/011-result.md` (under 20 lines: the runs of Part D, mkmap time, fmap.json size, what stayed part-level), commit, push.

## How to test
`python release.py --dry-run changed --explain` after each edit; `python tests/mkmap.py --selftest` after Part A; the full `--jobs 4` run only for the two mutants and once at the end (ALL GREEN, no app change so nothing to publish).
