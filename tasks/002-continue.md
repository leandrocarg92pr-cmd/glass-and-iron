# 002 continue: finish the linear pentode two-port
Brief and acceptance: tasks/002-linear-two-port.md (numbers and both recommended choices approved by Leandro).
Base commit: bcd6e52. Changed so far: tube.js, ui.js, shell.html, check38.py (new). Not committed.

## State (cloud session, 2026-12-05, Linux, ngspice 42)
check38.py passed completely on these files: acceptance conductances, constant beta, winding k = 0.4,
smallSignal, previous-release reproduction (< 1e-9), ngspice on both screen rows, Connection tab, four screen feeds,
power-transformer link, old saved design, triode. ./ship.sh not run. No design critique yet.
Also fixed: old linear figure had source polarity and current arrow reversed; constant-beta SPICE export now
applies the knee to the screen current, as currents() does.

## To do
1. ui.js, linRows(): values are clipped in the readout. Use short rows:
   'Plate, voltage form: μ_pg, μ_ps, r_p' | 'Plate, current form: g_mp, g_ps' |
   'Screen, voltage form: μ_sg, μ_sp, r_s' | 'Screen, current form: g_ms, g_sp' (values only, comma separated);
   'Offsets V_co, V_cs at V_g2 = n V' (beta: 'Offset V_co at ...'); 'Screen row' = 'own slopes' or 'constant β = x';
   with a winding: 'Screen winding k', 'Per tube with the winding: source G', 'Per tube with the winding: g_f'.
2. ui.js, linUI(): dropdown text is truncated. Options 'Own slopes' and 'Constant β × plate'; give the
   'Extract from the full model' label class="full". Add to the own-slopes note, after the knee sentence:
   "A screen winding of ratio k gives, per tube, G = g_pp + k (g_ps + g_sp) + k² g_ss and g_f = g_mp + k g_ms."
3. check38.py: the readout assertion must look for 'Plate, voltage form', 'Screen, current form', 'own slopes'.
4. Spanish entries in i18n.js for every new string (labels, notes, figure aria-labels, readout rows).
5. manual.js and manual_es.js: describe the two-port, both screen rows, large-signal clipping, the winding formulas.
6. docs/08-app-features.md (then project doc claude/08-app-features.md), HANDOFF.md, tasks/002-result.md.
7. Screenshots of the Connection tab (check38 writes c38_*.png to the temp fr folder), design critique.
8. ./ship.sh ALL GREEN, commit, push. Publishing the artifact is done from a chat session.

## Test notes
The design state is not reachable from Playwright (S is private): check38 reads localStorage 'txdesign-v1'
and calls the global functions. The screen-feed selector is #sG2.
