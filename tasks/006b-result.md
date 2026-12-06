# Task 006b result
- Commit: one commit after 19be45d (record, marker, Rebalance / Restore previous, Keep balanced, diagnostic, Spanish, manual, docs/08, check44).
- Record `S.tube.cd.bal` = {mode, theta, alpha, Idq, max, key}; key = hash of the composite's parameters except I_dq, plus A2 and the drive
  maximum; `prev` = I_dq, α, kth and the record before the last card action (one level, also before Rebalance). Typed I_dq clears the record.
- Acceptance (check44, en and es): Minimax 34.97 mA, n_i 2 → 2.5: marker and yellow row (max |Δ| 17.51 mA, was 0.06); Rebalance 27.84 mA =
  kdrvBalance minimax; Restore previous gives 34.97 mA, α 0.0879, marker back; Keep balanced rebalances with no marker; typed 36 mA: none.
  Flattened classic: Rebalance gives α 0.0879, I_dq 35.00; classic has a record (key '' taken on first look), never stale, blue/green/info.
- Choices: Rebalance resets α to the recorded value for zener bias, as the brief says (a typed α is then undone); Keep balanced keeps the
  manual `prev`, so Restore previous still undoes the last card action. No ghost curve: while stale I_dq is the recorded one, so it would
  lie on the plotted curve; skipped. Marker: ⚠ icon and text in the warning box, Rebalance and Restore previous beside Keep balanced.
- `python release.py`: 54 passed, 0 failed, ALL GREEN (2685 s, Windows). Screenshots of the marker looked at (1450 and 700 px).
