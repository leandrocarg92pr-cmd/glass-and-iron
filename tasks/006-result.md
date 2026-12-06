# Task 006 result
- Commits: 449dd70 (part 0, records), then parts A-E in one commit (topology, Load line card, stage result, diagnostics, manual, check44).
- Migration: the task-005 session (tests/fixtures/kdrv-300b-task005.*) opens as conn 'cd' with kdRun, kdLarge, kdBal and minimax equal to 1e-9
  (check44): P_o 10.8594 W (brief 10.857 is the ngspice figure), THD 9.51 %, α 0.0879, I_dq 35.00, minimax 34.97 at α 0.0879, 37.16 at α 1.
- Transformer link: el.P 10.86 W, el.Rsrc = Z_o 2978 Ω (grid-driven r_po 727 Ω). AC primary current 55.70 mA against 46.30 mA grid-driven
  (ratio 1.203; √(10.86/7.58) = 1.197). Plate DC 81.9 mA, the output tube's mean at maximum drive. Grid-driven same tube: 7.58 W to its own
  A1 onset (kdGridCompare), 7.49 W at the tube stage's own maximum drive (both shown, labelled).
- Classic 300bkd: f_L target 5 → 13 Hz. With R_src = Z_o the old OPT showed three yellows (insertion 0.84 dB, Rac/Rdc 1.53, copper/core);
  now blue, green and info only. A migrated design keeps its own transformer settings, so the fixture shows those three yellows.
- Moved: output-tube fields to the Connection card (topology button "Single-ended, cathode-driven"); drive tube, interstage, bias split,
  R_g,d, sense, A2 to the Connection card; sliders, tables, plots and the DC balance card to the Load line card (Output tube / Drive tube /
  Interaction); "What the transformer sees" to Analysis. Driver tab renamed Voltage driver / Excitador de tensión; it now feeds the drive grid,
  and the preamp works with cathode drive. New checks: heater–cathode (output, drive), drive grid leak, drive input pole, interstage copper loss.
- Clashes: in the drive-stage tables and some kept diagnostic rows "driver" / "excitador" still means the drive tube (task-005 labels),
  next to the new "voltage driver"; the manual says so in the cathode-drive paragraph. No new symbols.
- Tests: check39, check42, check43 selectors adapted (Connection-card fields, CD button, tables in #cdOp); engine tables untouched.
  check43 uses Edge on Windows (the headless shell crashed in Spanish). harvest.py crawls the cd topology; no English left.
- `python release.py`: 54 passed, 0 failed, ALL GREEN (2465 s, Windows). Screenshots looked at (en/es, 1450 and 700 px, Connection and Load line, flat and minimax).
- Not done: publishing, docs/08 to the project, copy to the Source folder (not asked). I_dq does not re-balance when other inputs change.
