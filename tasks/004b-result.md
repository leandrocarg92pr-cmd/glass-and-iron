# Task 004b result
Base: main at 68faf58. Not published.
- Patch applied: schem.js cathode-drive subscripts (n_i, R_ip, R_is, R_k, V_G,o, k_fb) as tspans; the k_fb label
  now ends left of the output tube. tasks/004-result.md: 300B preset driver-current check is red (1.25).
- drvui.js kdDiag: "Driver current for the output swing" rule text replaced as specified; grading unchanged.
- i18n.js: old Spanish entry removed, new one added before I18N_RULES ("1 ×" keyed as ⟨n⟩ ×).
- Manuals only paraphrase the diagnostic ("flags a driver that cuts off before the output swing ends"): unchanged.
- `python release.py`: 52 passed, 0 failed, ALL GREEN (2216 s, Windows).
- Looked at 300B preset + EL34T cathode drive, k_fb 0.05, in English and Spanish: schematic subscripts render,
  k_fb label clear of the 300B, new rule text shown in Diagnostics (red, 50.0 mA against 40.0 mA).
- docs/08-app-features.md: one line; HANDOFF.md: 004 and 004b done, not published.
- Seen in passing, not fixed: Spanish Diagnostics shows "of" untranslated in "100 kΩ of 50 kΩ" (grid leak)
  and "0.69 T (35 % of J_s)" (DC flux).
