# 002 result: linear pentode two-port
Branch task-002 (base bcd6e52). Not published, not merged.

- Linear model now has plate and screen rows (six conductances), voltage-source or current-source form, screen row
  "own slopes" (default for a new linear model) or "constant β" (old model; older saved designs keep it).
  Works with all screen feeds; readout gives per-tube G and g_f with a screen winding or UL tap.
- check38.py all ok: 6V6 Koren / Ayumi partials within 0.5 %, constant-β row, winding k = 0.4 (G 164.10 µS,
  g_f 3.4158 mA/V), smallSignal 0.1 % / full model 1 %, previous release reproduced (worst 2.4e-13),
  ngspice both screen rows (worst 8e-8), four screen feeds, power-transformer link, old saved design, triode.
- Finished here (Windows): short readout rows, shorter dropdown options (screen row, extraction), winding formulas
  in the note, Spanish for every new string (figure aria-label via TR), manual section in both languages,
  docs/08, HANDOFF. Design critique and accessibility pass: no blocking issues.
- Spanish scan: release.py gives harvest.py 900 s (546 s alone, over 600 s late in a full run);
  harvest.py writes miss.json as UTF-8.
- ./ship.sh on Windows: ALL GREEN, 48 steps, 1918 s.
- Left: publish the artifact, write docs/08 to project claude/08-app-features.md, merge to main,
  copy source files to Leandro's Source folder.
