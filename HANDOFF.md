# Handoff (keep under 30 lines; overwrite, do not append)
Updated 2026-12-05.
## State
- Task 001 (push-pull class AB design card, abui.js) built, tested, published, pushed. See tasks/001-result.md.
  Then added: introduction with symbol definitions, and a plot selector (both / straight-line / full). Leandro confirmed
  the case C numbers in the app.
- NEXT: tasks/002-linear-two-port.md (full linear pentode two-port, usable with screen windings). Brief only,
  no code; confirm acceptance numbers and the (?) choices first.
- Roadmap: docs/11-roadmap.md (= project claude/11-roadmap.md). Next: SE cathode drive
  (driver common cathode OR cathode follower), then interstage transformer design.
- Last full runs ALL GREEN: Linux 47 steps, 1337 s (ngspice 42); Windows PC ~30 min, 46 steps before task 001 (ngspice 47).
- Many checks only print values: ALL GREEN mostly means no crash, page error or failed assertion.
- Grid current for A2 agreed in two stages (see roadmap).
- Note corrections worked and agreed; SE overdrive uses the clipped sine (roadmap, 3b).
## Windows notes
- saved.py takes ~440 s there; release.py gives it 900 s (others 300 s).
- harvest.py uses Edge on Windows (headless shell crashes on cath/ltp in Spanish) and skips the PP output-transformer
  combined search ("opt", "opt none" wait 120 s). release.py deletes the old miss.json first.
## Linux notes
- harvest.py alone: 371 s, 575 strings. Three 30 s skips: "bias cath each", "bias zener each", one click after the PP cathode driver.
- ngspice may need `apt-get install ngspice`.
## Waiting on Leandro
- Filled tube ratings: data/filled.csv, then `python3 data/make_ratings.py`, `node data/apply_library.js`, rebuild.
- Later: voltages and currents for the regulated supply.
## Ideas, not requested
- Feedback tab (RC / local feedback, stability, THD). Headless-shell crash in Spanish on Windows. Shorter feature log.
- Class AB helper: option to take the knee from the designed screen voltage; overdrive past ᾱ.
