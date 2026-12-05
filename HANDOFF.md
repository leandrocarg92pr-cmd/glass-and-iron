# Handoff (keep under 30 lines; overwrite, do not append)
Updated 2026-12-05.
## State
- Published and pushed: Zobel card (search includes the transformer and speaker), HF peaking measured from the 1 kHz level.
- Done: build and tests run on Windows and Linux from any folder (paths from `txpaths.py`; install list in README).
  `python release.py` prints only failures and a summary (`quick` = short run); `./ship.sh` prints every step.
- Full runs ALL GREEN, 46 steps: Windows PC ~30 min (ngspice 47 in C:\Spice64\bin); Linux 1146 s (ngspice 42).
- Commit 8d70a58 reviewed: assert/raise/exit lines unchanged; index.html unchanged and identical to the published app.
- Many checks only print values: ALL GREEN mostly means no crash, page error or failed assertion.
- Feature log: docs/08-app-features.md (= project claude/08-app-features.md).
## Windows notes
- saved.py takes ~440 s there; release.py gives it 900 s (others 300 s).
- harvest.py uses Edge on Windows: Playwright's headless Chromium shell crashes ~7 s after choosing the cath/ltp
  driver in Spanish (since the first commit; Edge is fine). The old ship.sh read a stale miss.json when harvest died,
  so earlier Linux "ALL GREEN" did not prove the Spanish scan finished. release.py deletes it first.
- On Windows harvest.py skips the PP output-transformer combined search ("opt", "opt none" wait 120 s); it takes
  ~5 s on a fresh page, so the scan's page state is the cause. Those screens are not scanned there.
## Linux notes
- harvest.py alone: 371 s, 575 strings, no page errors, no crash on cath/ltp, "opt" steps did not time out.
  Three 30 s skips: "bias cath each", "bias zener each", one click after the PP cathode driver.
## Next session
- Brainstorm a new batch of updates from the screenshots in project upload `Analysis topologies.zip` before coding.
## Waiting on Leandro
- Filled tube ratings: save as data/filled.csv, then `python3 data/make_ratings.py`, `node data/apply_library.js`, rebuild.
## Ideas, not requested
- Feedback tab: RC networks / local feedback, stability, THD, gain and response against open loop.
- Find why the headless shell crashes in Spanish on Windows; fix the harvest "opt" skip there.
- Shorter feature log.
