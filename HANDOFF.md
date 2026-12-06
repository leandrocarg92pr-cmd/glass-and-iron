# Handoff (keep under 30 lines; overwrite, do not append)
Updated 2026-12-05.
## State
- Tasks 001-003 and the PP DC fix are merged and PUBLISHED (version 1796516760-eb85).
- Task 004 (cathode-drive large signal): brief DRAFT in tasks/004-cathode-drive-large.md, ngspice reference
  tasks/004-ref.py. Waiting for Leandro on symbol rows 14-23 (docs/12-notation.md, Proposed) and the (P) choices.
  Once approved: update docs/12 and the brief's status, push, give the Claude Code line.
- Many checks only print values: ALL GREEN mostly means no crash, page error or failed assertion.
- Roadmap: docs/11-roadmap.md. After 004: interstage transformer design.
- Open: Leandro to look at the cathode-drive screens and rerun his two search cases.
## Windows notes
- saved.py takes ~440 s there; release.py gives it 900 s (others 300 s).
- harvest.py uses Edge on Windows (headless shell crashes on cath/ltp in Spanish) and skips the PP output-transformer
  combined search ("opt", "opt none" wait 120 s). release.py deletes the old miss.json first.
- `git pull` on main once said "Already up to date" while 6 commits behind; check `git status -sb` after pulling.
## Linux notes
- harvest.py alone: 371 s, 575 strings. Three 30 s skips: "bias cath each", "bias zener each", one click after the PP cathode driver.
- ngspice may need `apt-get install ngspice`.
## Waiting on Leandro
- Filled tube ratings: data/filled.csv, then `python3 data/make_ratings.py`, `node data/apply_library.js`, rebuild.
- Later: voltages and currents for the regulated supply.
## Ideas, not requested
- Feedback tab (RC / local feedback, stability, THD). Headless-shell crash in Spanish on Windows. Shorter feature log.
- Class AB helper: option to take the knee from the designed screen voltage; overdrive past ᾱ.
