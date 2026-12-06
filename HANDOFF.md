# Handoff (keep under 30 lines; overwrite, do not append)
Updated 2026-12-06.
## State
- Tasks 001-003 and the PP DC fix are merged and PUBLISHED (version 1796516760-eb85).
- Task 004 (cathode-drive large signal, power-tube drivers) and 004b (review fixes) DONE and pushed, NOT published:
  see tasks/004-result.md, tasks/004b-result.md.
  PUBLISHED 2026-12-06, docs/08 written to the project, source copied to the Source folder.
- Worked cathode-drive case DONE (project doc claude/13-cathode-drive-worked-case.md). Decisions 2026-12-06: flattened driver bias
  for the 300B classic, DC-residual optimization now (flux later), three densities, 300B preset unchanged.
- Task 005 (DC balance card, bias split, new defaults, 300B cathode-drive classic) DONE: tasks/005-result.md.
- Task 005 PUBLISHED 2026-12-06 (version 1796538174-72a9); notation rows 24-27 approved; docs/08 and Source folder done.
- Task 006 (cathode-driven stage as a topology, triode) DONE 2026-12-06: tasks/006-result.md. Next: tasks/007-cathode-driven-pentode.md.
- Tasks 006 and 006b PUBLISHED 2026-12-06 (version 1796554735-161a); docs/08 written to the project; Source copied. On Linux check44's migration comparison needs 1e-6 (float noise ~1e-8; also on the 006 commit); Windows still matches to 1e-9.
- Task 006b (stale marker, Rebalance, Restore previous, Keep balanced) DONE 2026-12-06: tasks/006b-result.md.
- Many checks only print values: ALL GREEN mostly means no crash, page error or failed assertion. Roadmap: docs/11-roadmap.md; after 007 the interstage transformer.
- Open: Leandro to look at the cathode-drive screens (large signal, sense, A2) and decide on retuning the default.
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
