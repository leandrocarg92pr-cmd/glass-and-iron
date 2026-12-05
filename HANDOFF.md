# Handoff (keep under 30 lines; overwrite, do not append)
Updated 2026-12-05.
## State
- App unchanged this session. Brainstorm done from the 37 photos in project upload `Analysis topologies.zip`.
- Agreed roadmap: docs/11-roadmap.md (= project claude/11-roadmap.md). Order: class AB card, SE cathode drive
  (driver common cathode OR cathode follower), interstage transformer design.
- tasks/001-classab-card.md written with acceptance numbers; reference script tasks/001-ref.py. Not coded yet;
  show Leandro the numbers and get his OK first.
- Last full runs ALL GREEN, 46 steps: Windows PC ~30 min (ngspice 47); Linux 1146 s (ngspice 42).
- Many checks only print values: ALL GREEN mostly means no crash, page error or failed assertion.
- Grid current for A2 agreed in two stages (see roadmap).
- Note corrections worked and agreed; SE overdrive uses the clipped sine (roadmap, 3b).
## Windows notes
- saved.py takes ~440 s there; release.py gives it 900 s (others 300 s).
- harvest.py uses Edge on Windows (headless shell crashes on cath/ltp in Spanish) and skips the PP output-transformer
  combined search ("opt", "opt none" wait 120 s). release.py deletes the old miss.json first.
## Linux notes
- harvest.py alone: 371 s, 575 strings. Three 30 s skips: "bias cath each", "bias zener each", one click after the PP cathode driver.
## Waiting on Leandro
- OK on task 001 numbers.
- Filled tube ratings: data/filled.csv, then `python3 data/make_ratings.py`, `node data/apply_library.js`, rebuild.
- Later: voltages and currents for the regulated supply.
## Ideas, not requested
- Feedback tab (RC / local feedback, stability, THD). Headless-shell crash in Spanish on Windows. Shorter feature log.
