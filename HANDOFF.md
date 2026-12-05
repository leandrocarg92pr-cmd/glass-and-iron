# Handoff (keep under 30 lines; overwrite, do not append)
Updated 2026-12-05.
## State
- Task 002 (linear pentode two-port, plate and screen rows, usable with screen windings): merged into main
  (d3cf1ce) and published. See tasks/002-result.md.
- UL tap at 0 % fix (schem.js, ui.js applyWindings, i18n.js): built, ALL GREEN (48/48), checked by screenshot
  (SE, PP shared and separate R_k), pushed to main, published (artifact version 1796507764-6696).
  Still to do from a chat session: write docs/08 to project claude/08-app-features.md (Claude Code has no tool
  for project docs). Source NOT copied to Leandro's Source folder. No check covers the 0 % case yet.
- Task 001 (push-pull class AB design card, abui.js) built, tested, published, pushed.
- Roadmap: docs/11-roadmap.md (= project claude/11-roadmap.md). Next: SE cathode drive
  (driver common cathode OR cathode follower), then interstage transformer design.
- Many checks only print values: ALL GREEN mostly means no crash, page error or failed assertion.
- Grid current for A2 agreed in two stages (see roadmap). SE overdrive uses the clipped sine (roadmap, 3b).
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
- Analysis tab at ~1450 px: preamp and driver tables clip their value column (seen in task 002 screenshots).
