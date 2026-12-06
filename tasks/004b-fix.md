# Task 004b: finish the task 004 review fixes
Base: main at 68faf58.

## 1. Apply the patch (done and checked in chat)
`git apply 004b-fix.patch`
- schem.js: subscripts in the cathode-drive schematic; the k_fb label no longer runs into the output tube.
- tasks/004-result.md: the 300B preset's driver-current check is red (1.25), not yellow.

## 2. Reword the diagnostic "Driver current for the output swing" (drvui.js, kdDiag)
Calculation and grading stay as they are. Replace the rule text (last argument of that chk call) with:
"the driver supplies the output cathode current divided by n_i; the ratio is for a full swing to output cutoff, I_ok / (n_i I_dq): above 1 × the driver would cut off first. In A2, or when the DC adds, the upward swing can exceed I_ok, so it is not a bound there"
Spanish entry (i18n.js, following the rules in CLAUDE.md; numbers in keys become ⟨n⟩; match the app's existing terms):
"el excitador entrega la corriente de cátodo de salida dividida por n_i; la relación corresponde a una excursión completa hasta el corte de la salida, I_ok / (n_i I_dq): por encima de 1 × el excitador cortaría antes. En A2, o cuando las continuas se suman, la excursión hacia arriba puede superar I_ok, así que allí no es una cota"
Remove the old Spanish entry. Update the manuals only if they quote the old text.

## 3. Test and record
- `python release.py` must end ALL GREEN.
- Look at the cathode-drive Driver tab and Diagnostics in English and Spanish (schematic labels, new text).
- One line in docs/08-app-features.md; update HANDOFF.md (004 and 004b done, not published).
- Write tasks/004b-result.md (under 20 lines), commit and push.
