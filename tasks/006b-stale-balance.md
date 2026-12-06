# Task 006b: stale marker on the DC balance card, restore previous
STATUS: ready (small; run before or with 007). Follow-up to task 006 result: "I_dq does not re-balance when other inputs change."
Files: `drvui.js` (card, handlers, `kdDiag`), `i18n.js`, manual en/es, docs/08. No engine change (`kdrvBalance`, `kdrvFlatten`, `kdrvDC` untouched).

## Behaviour
1. **Balance record.** Each time $I_{dq}$ is set by the card (Set I_dq, a mode button, the $\theta$ slider, Flatten, the minimax set when cathode drive is first chosen) save `S.tube.cd.bal = { mode, theta, alpha, Idq, key }`, where `key` is a hash of every input that moves $\Delta(v)$: output tube key and model, $E_b$, $V_{G,o}$, $R'_L$ ($R_{aa}$), drive tube key and model, $E_{bd}$, CC/CF, $n_i$, $R_{ip}$, $R_{is}$, $k_{fb}$, $s$, $\alpha$ (except when the change is the card's own), drive limit options (A2 on/off). Typing $I_{dq}$ by hand clears the record and marks the value *manual* (no stale marker).
2. **Stale.** When the current key differs from `bal.key`, the card shows a line above the plot, in the warning colour with an icon and text (not colour alone): "Out of balance: $I_{dq}$ was set for other inputs." with two buttons:
   - **Rebalance** runs the saved mode again (same $\theta$ or mode, same $\alpha$ for zener bias; Flatten reruns Flatten) and updates the record.
   - **Restore previous** puts back the previous *$I_{dq}$ and $\alpha$*, not other inputs (`S.tube.cd.prev`, saved before every card-made change, one level, also after Rebalance), so a press of Rebalance can be undone. The button is disabled when nothing is stored.
3. **Plot and numbers while stale** are always for the current inputs (they already are); add a dashed ghost of the curve at the recorded $I_{dq}$ only if cheap, otherwise skip it.
4. **Diagnostic** in the Interstage group: when stale and $s=-1$, yellow row "Interstage balance out of date" with value "$\max|\Delta|$ now X mA (was Y mA at the last balance)", help: "Press Rebalance on the DC balance card."; blue/green rows unchanged. Classic designs are never stale (record saved with them; check it).
5. **Option** *Keep balanced* (checkbox on the card, default off, saved): when on, a change of any key input reruns the saved mode automatically instead of showing the marker. Off by default so a typed $I_{dq}$ is never overwritten.
6. Migrated and old sessions: no record means not stale and no marker (first card action creates the record).

## Spanish, manual, docs
Every new string (marker text, two buttons, checkbox, diagnostic rule and help) with a Spanish entry; the manual's DC balance paragraph (en/es) names the marker and the two buttons; docs/08 entry. No new symbols.

## Acceptance
- Press Minimax on the classic, change $n_i$ 2 → 2.5: marker appears, diagnostic yellow; Rebalance gives the `kdrvBalance(.., 'minimax')` value for the new $n_i$ and clears both; Restore previous returns the earlier $I_{dq}$ and $\alpha$ and the marker comes back (inputs unchanged since).
- Keep balanced on: the same change rebalances with no marker.
- Typed $I_{dq}$: no marker. Flattened classic: Rebalance reproduces $\alpha=0.0879$.
- Classic designs stay blue, green, info. `check44.py` gains these steps (en and es); `release.py` ALL GREEN.

## Result
`tasks/006b-result.md`, under 12 lines.
