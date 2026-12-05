# Handoff (keep under 30 lines; overwrite, do not append)

Updated 2026-12-05.

## State
- Published and pushed: Zobel card (search includes the transformer and speaker), HF peaking measured from the 1 kHz level.
- Done: build and tests run on Windows and Linux from any folder. Paths come from `txpaths.py`; `python release.py`
  prints only failures and a summary (`quick` for the short run); `./ship.sh` = the same, every step. Install list in README.
- Full run on Leandro's Windows PC: ALL GREEN, 46 steps, ~30 min (ngspice 47 in C:\Spice64\bin).
- Feature log: docs/08-app-features.md (= project claude/08-app-features.md).

## Windows notes
- saved.py takes ~440 s there; release.py gives it 900 s (others 300 s).
- harvest.py uses Edge on Windows: Playwright's headless Chromium shell crashes ~7 s after choosing the cath/ltp
  driver in Spanish (since the first commit; Edge is fine). The old ship.sh read a stale miss.json when harvest died,
  so earlier Linux "ALL GREEN" did not prove the Spanish scan finished. release.py deletes it first.
- harvest.py skips the PP output-transformer combined search ("opt", "opt none" wait 120 s): the search finishes in
  ~5 s on a fresh page, so the scan's page state at that step is the cause. Those screens are not scanned.

## Waiting on Leandro
- Filled tube ratings: save as data/filled.csv, then `python3 data/make_ratings.py`, `node data/apply_library.js`, rebuild.

## Ideas, not requested
- Feedback tab: RC networks / local feedback, stability, THD, gain and response against open loop.
- Find why the headless shell crashes in Spanish (cath/ltp driver); fix the harvest "opt" skip.
- Shorter feature log. Project upload `Analysis topologies.zip` not yet discussed.
