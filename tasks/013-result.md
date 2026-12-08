# Task 013 result: faster testing (2026-12-07). Linux sandbox, 2 CPUs, --jobs 2. Windows not measured yet.
| | before | after |
|---|---|---|
| full | 876 s (57 steps) | 770 s (63 steps), -12 % |
| mkmap | 1381 s | 1215 s, -12 % |
| harvest.py | 381 s | 65 + 62 + 37 s |
| saved.py | 220 s | 82 + 80 + 77 s |
| checks 31 33 38 39 42 43 45, run one at a time | 299 s no cache | 227 s cached |
- Both full runs: only check24 fails (known Linux layout difference).
- New: `bg.py` (background full + mkmap on a git worktree), `tests/ngcache.py`, `tests/shards.py`, `--no-cache`.
- harvest: 90 s of 30 s timeouts on missing or disabled controls removed; walks every core material; reads
  tests/fixtures/ppul_*.log instead of what check31 left in temp. Strings seen 1953 -> 1969, none lost
  (but for the log's file name).
- App: two Spanish strings added (peak flux over the limit). NOT PUBLISHED.
- bg.py was run on Linux only; its Windows branches (tasklist, taskkill, no-window start) are untested.
- Not done: most of full is the browser checks. Next gains: check45 (143 s), check44 (102 s), fixed sleeps.
- Windows, first bg.py run (--jobs 3): full 914 s (1162 s before task 013, same --jobs). Not green: check45
  (ngspice cannot write to a path with spaces: now runs in the netlist's folder), check29 (golden held the
  day's date: ignored now), no pnpm on PATH so the copy had no frontend packages (corepack / npx fallback).
- Windows, second bg.py run (2026-12-07, --jobs 3, 9674c4f): full 964 s ALL GREEN (63/63), mkmap 1929 s, 48 min in all.
