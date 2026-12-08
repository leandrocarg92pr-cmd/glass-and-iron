# Handoff (keep under 30 lines; overwrite, do not append)
Updated 2026-12-08 (task 007 published).
## State
- PUBLISHED 2026-12-08 (version 1796702223-9091, code of 9674c4f): task 007 pentode/tetrode cathode drive, the two task 013 Spanish strings. Windows full run ALL GREEN (63/63; its only local change was the untracked 004b-fix.patch, already in history as 0c5d036). docs/08 written to the project.
- Earlier work published: tasks 001-006b (cathode-driven output stage, DC balance, Class AB card). Roadmap: docs/11-roadmap.md.
- Test work: 008 baseline repaired (frontend/tests/baseline; `pnpm test:baseline -t legacy` 0 failed on Windows and Linux; the TypeScript port has 41 known failures, it predates tasks 001-006). 009 Heun. 010 levels: `python release.py static|ui|engine|full|changed [--jobs N]`.
  Windows: static 34 s, ui 106 s, engine 285 s, full 1162 s (--jobs 3) or 892 s (--jobs 4). Linux 2 cores: static 21 s, ui 69 s.
- Task 011 DONE (main 3925f5a, no app change, nothing to publish): `changed` is function-level (tests/fplan.py, tests/fmap.json; `--explain`, `--parts`). abApply edit: 1 check (was 35); setMaterial: 2 (was 49); abKnee still 28 (the AB card redraws on every push-pull redraw); top-level code (consts, I18N tables) and engine.js stay part-level. Mutation test: red checks were all selected. mkmap about 28 min; full --jobs 4 890 s ALL GREEN. Open limits: almost every check*.py only prints (no failure path); literal sleeps 301 s remain (check32, check34, check44, harvest); regr.js not run (needs fr/tube.bak.js).
- Task 012 DONE (no app change, nothing to publish): 35 print-only checks compare their output with tests/golden/*.txt (tests/golden.py; `release.py --update-golden [names]` is the only way to change one). `changed`: start-up functions and top-level code now select every page check (the ui level missed check2). Mutants: 3 of 4 killed; survivor abSim η (Class AB card "η full" column, no check reads it). check30 and check32 are not deterministic (fixes listed in tasks/012-result.md).
- Hysteresis in deep saturation (THD above 100 %, up to 15 % error just past the knee): future task, in docs/11-roadmap.md.
- Task 013 DONE, pushed (tasks/013-result.md): `python bg.py` (full + mkmap in the background on a worktree), saved/harvest in 3 pieces, ngspice cache. Linux 2 CPUs: full 876 -> 770 s, mkmap 1381 -> 1215 s. Windows (--jobs 3): full 964 s, mkmap 1929 s.
## Next session
- Pick from docs/11-roadmap.md (next after task 007: interstage transformer). Small test follow-ups: make check30/check32 deterministic and add them to golden.SCOPE; a check that prints the Class AB "η full" column.
- UI nit seen at publish: the "Screen feed" dropdown cuts off its longest options ("Separate screen winding with its o…").
## Windows notes
- saved.py 600 s and harvest 642 s with --jobs 3; release.py gives heavy checks 600-900 s (others 300 s). harvest.py uses Edge on Windows (headless shell crashes on cath/ltp in Spanish).
- `git pull` on main once said "Already up to date" while behind; check `git status -sb` after pulling. checks print UTF-8: use PYTHONIOENCODING=utf-8 when running one by hand.
## Linux notes
- ngspice may need `apt-get install ngspice`; without it `full` fails unless `--allow-skips`. check44's migration comparison needs 1e-6 on Linux (1e-9 on Windows).
- frontend needs `pnpm install` (static level: lint and baseline).
## Waiting on Leandro
- Filled tube ratings: data/filled.csv, then `python3 data/make_ratings.py`, `node data/apply_library.js`, rebuild. Later: voltages and currents for the regulated supply. Open: look at the cathode-drive screens and decide on retuning the default.
## Ideas, not requested
- Feedback tab (RC / local feedback, stability, THD). Class AB helper: knee from the designed screen voltage; overdrive past the class AB onset.
