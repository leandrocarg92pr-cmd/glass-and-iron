# Task 011 result: function-level `release.py changed` (Windows, 4 CPUs)

**Maps.** `mkmap.py --jobs 3`: 1694 s for both maps in one pass; map.json came out identical. fmap.json 65 509 bytes: 1904 functions, 847 start-up. `--selftest`: 200 functions, 0 failures (ui.js lines are file lines with SCHEM..SPICEUI spliced in it).
**Part D, `--dry-run changed --explain`** (function-level / part-level steps after static):
1. abApply, one-line logic (no quote): 1 (check37) / 35. Same edit in abKnee: 28 / 35: most abui.js functions run in 29 checks, because the AB card recomputes on every push-pull redraw.
2. ui.js setMaterial: 2 (check20, check22) / 49, nothing else.
3. String in abBodyHTML: its 28 checks + harvest (29) / 35.
4. Top-level `const AB_VIEWS` in abui.js: 35 / 35, printed as top-level.
5. abDraw (start-up): ui level + harvest (the line has a quote), 12 / 35. setDriveMax (no check runs it): smoke set (6) + `NOT COVERED: ui.js:setDriveMax:1074-1079` / 49.
6. engine.js MLT: 25 / 25, no gain. No engine.js function runs in exactly 2 browser checks; MLT (check.py, check28, check8) sits on one line inside `geometry` (59-83), a start-up function, so the rule for a strictly containing function adds the ui level.
7. README.md: 0 / 0. `Object.assign(I18N.es` string: 49 / 49, top-level (known limit: the table is not a function).
8. `--parts` output identical to the pre-task release.py for all of 1-7.
9. Mutants (`throw new Error('mutant')` first statement, full --jobs 4): abApply selected check37, red: check37; setMaterial selected check20, check22, red: exactly those two. No red check outside the selection.
**Final full --jobs 4:** 57 passed, ALL GREEN, 890 s.

**What stays part-level, and limits.**
- Engines run in Node (check5, 33, 39, 41, 42, 43, test.js, eng.js, drv.js) load them through new Function/eval, so V8 coverage loses the file: `_node`, part-level. An engine.js edit still runs the engine level.
- Top-level code (constants, the I18N tables) and parts more than 40 % changed since the map; a missing blob.
- V8 reports only functions it compiled: a function no check ever parsed is absent, and an edit in it falls to its enclosing function or top-level (selects more, never fewer).
- A one-line function inside a start-up function (case 6) selects the ui level.
