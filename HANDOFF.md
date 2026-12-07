# Handoff (keep under 30 lines; overwrite, do not append)
Updated 2026-12-07.
## State
- PUBLISHED 2026-12-07 (version 1796625528-aa3a, from main 91c70f3): Heun hysteresis integrator (task 009), class AB page-error fix (abui.js), Spanish nested-span fix (i18n.js) (task 010). docs/08 written to the project. Source folder on the PC NOT updated (the computer was not linked); Claude Code can copy it.
- Earlier work published: tasks 001-006b (cathode-driven output stage, DC balance, Class AB card). Task 007 (pentode and tetrode cathode-driven) brief ready, NOT started: tasks/007-cathode-driven-pentode.md. Roadmap: docs/11-roadmap.md.
- Test work: 008 baseline repaired (frontend/tests/baseline; `pnpm test:baseline -t legacy` 0 failed on Windows and Linux; the TypeScript port has 41 known failures, it predates tasks 001-006). 009 Heun. 010 levels: `python release.py static|ui|engine|full|changed [--jobs N]`.
  Windows: static 34 s, ui 106 s, engine 285 s, full 1162 s (--jobs 3) or 892 s (--jobs 4). Linux 2 cores: static 21 s, ui 69 s.
- Limits left by 010: `changed` is conservative (abui.js selects 35 steps, i18n.js 49) because tests/map.json records which parts a check executes, not which functions a change can reach. Almost every check*.py only prints (no failure path); literal sleeps 301 s remain (check32, check34, check44, harvest kept them); regr.js not run (needs fr/tube.bak.js).
- Hysteresis in deep saturation (THD above 100 %, up to 15 % error just past the knee): future task, in docs/11-roadmap.md.
## Next session: task 011 (brief written: tasks/011-function-level-changed.md, not started)
- Function-level `changed`: map diff hunks to the functions they touch, and each check to the functions it executes (JS coverage per function), so a UI edit selects a handful of checks. Fall back to the part-level map for unknown ranges. Alternative below stays open.
- Alternative: turn print-only checks into assertions or baseline cases (list in tasks/010-result.md).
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
