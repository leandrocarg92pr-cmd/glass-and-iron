# Handoff (keep under 30 lines; overwrite, do not append)
Updated 2026-12-05.
## State
- Task 002 (linear pentode two-port, plate and screen rows, usable with screen windings): merged into main
  (d3cf1ce) and published. See tasks/002-result.md.
- UL tap 0 % fix: ALL GREEN, pushed, published (version 1796507764-6696), project doc 08 up to date.
  Source NOT copied to Leandro's Source folder. Task 001 (class AB card) done and published.
- Roadmap: docs/11-roadmap.md (= project claude/11-roadmap.md).
- Many checks only print values: ALL GREEN mostly means no crash, page error or failed assertion.
- Grid current for A2 agreed in two stages (see roadmap). SE overdrive uses the clipped sine (roadmap, 3b).
- Notation registry docs/12-notation.md approved (one symbol, one meaning; report new clashes to Leandro).
- Task 003 (notation, 0 % tap check, Analysis tables, SE cathode drive small signal) and the PP DC fix
  (check41.py; 6v6pp classic S 35 mm) are merged and PUBLISHED (version 1796516760-eb85); project docs 06, 08,
  11, 12 up to date. Source NOT copied to Leandro's Source folder.
- Open: look at the cathode-drive screens; settle the new symbol clashes (tasks/003-result.md); Leandro to rerun
  his two search cases. Next: cathode-drive large signal (task 004), then interstage transformer design.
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
