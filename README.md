# Glass & Iron / Hierro y cristal

Tube amplifier and transformer design app by Leandro Cargnelutti.

**Just want to use it?** Everything is in [`user-folder/`](user-folder/): start with its
[README](user-folder/README.md) ([en español](user-folder/LEEME.md)).

The rest of this repository is the source code. `python3 build.py` builds the app; `./ship.sh` builds, tests
and rebuilds `user-folder/`. Do not edit `user-folder/` by hand; its texts live in `userdocs/`.

## Building and testing (Linux, macOS or Windows)

The repository can live in any folder. You need:

| What | Why | Windows | Linux (Debian/Ubuntu) |
|---|---|---|---|
| Python 3.8+ | build, checks | `winget install Python.Python.3.12` | usually there; `sudo apt install python3 python3-pip` |
| Playwright + Chromium | every browser check, `make_user_folder.py` | `python -m pip install playwright` then `python -m playwright install chromium` | `pip install playwright` then `python3 -m playwright install --with-deps chromium` |
| Node.js 18+ | `check5.py`, `check33.py` | `winget install OpenJS.NodeJS.LTS` | `sudo apt install nodejs` |
| ngspice | `check31.py`, `check33.py` | the Windows zip from ngspice.sourceforge.io, unpacked, with its `bin` folder added to PATH (`ngspice_con.exe` is used if found) | `sudo apt install ngspice` |
| Git | clone, commit, push; Git Bash runs `ship.sh` | `winget install Git.Git` | `sudo apt install git` |

Run:

    python release.py static    # build, user folder, node --check, lint, frontend baseline: about a minute
    python release.py changed   # static + the checks that your changed files reach (tests/map.json)
    python release.py ui        # static + the UI smoke set: about 2 minutes (quick is the same)
    python release.py engine    # static + the engine checks (Node, ngspice): about 5 minutes
    python release.py           # full: every check and the Spanish scan, about 20 minutes; ends in ALL GREEN
    python bg.py                # full + test maps in the background, on a separate copy (below)
    ./ship.sh [level]           # the same through bash (Git Bash on Windows)

Which one: after a UI-only edit, `changed` then `ui`; after an engine edit, `engine`; before publishing, `full`.
`full` fails when a tool is missing unless `--allow-skips`; other levels end in `GREEN WITH SKIPS (n)`.

`--jobs N` runs N steps at once; the default is the smaller of 3 and the number of CPUs. Each headless
Chromium needs 300 to 500 MB, so use `--jobs 1` or `2` on a machine with little free memory; `--jobs 4`
on 4 CPUs saves about 2 minutes but leaves the machine busy.
`--dry-run` lists the steps a level would run. Every run writes `fr/timings.json`; the next run starts
the longest steps first.

**In the background.** `python bg.py` copies the repository as it is (uncommitted and new files too) to a git
worktree next to it (`<folder>-bg`, reused; `GI_BG_DIR` overrides), runs `full` there and, if green, `mkmap`.
It returns at once and survives closing the terminal; keep working in the main folder. `python bg.py status`
shows progress and the result, `python bg.py maps` brings the two map files back (commit them), `python bg.py
stop` ends it, `python bg.py mkmap` makes the maps alone. Logs are in `<folder>-bg-tmp`.

`saved.py` and `harvest.py` each run as three pieces (`tests/shards.py`). ngspice results are cached by netlist,
included files and ngspice executable (`tests/ngcache.py`; `%LOCALAPPDATA%\gi-ngspice-cache` or
`~/.cache/gi-ngspice`), so an unchanged circuit is not simulated again; `--no-cache` simulates everything.

`changed` picks checks per function from `tests/fmap.json`, with `tests/map.json` (source parts per
check) as the fallback; `--parts` uses only the part map, `--explain` shows each hunk and what it picked.
`python tests/mkmap.py` writes both maps in one pass (about 30 minutes with `--jobs 3`; commit first, the
function lines are tied to the committed files); `python tests/mkmap.py <name>` remaps one check. Refresh
it after adding a check and after large edits: `changed` prints the lines changed since the map.
How `changed` reads a diff of a part against the map's copy of it:
- a changed line inside a function selects the checks that ran that function (and the function around it);
- a function every page load runs, or a change outside every function, selects every check that loads
  the page (task 012: with golden outputs any of them can read the number); one no check ran selects the
  smoke set and prints `NOT COVERED`;
- a part changed by more than 40 % since the map, or a map without that part, selects every check that
  runs the part and every check that loads the page (`--parts` keeps the older map.json-only rule);
- the Spanish scan only when a changed line has a quote, `TR(` or `I18N`; engine files still run the engine level.

Golden outputs: the checks that only print (listed in `SCOPE` in `tests/golden.py`; `--dry-run` marks
them `golden`) are compared with `tests/golden/<script>.txt` (extras: `extra-<script>.txt`): same lines,
same text, numbers within relative 1e-6 / absolute 1e-9 (per script in `tests/golden/tol.json`). A
missing golden is a failure. `python release.py --update-golden [names]` is the only way a golden changes:
it runs the scripts, rewrites the files and prints the diff; read that diff before committing.
Timings and other wandering text go in `tests/golden/IGNORE`: one regex per line, ` # ` and the reason,
`@name.py ` in front for one script; the match is removed, a line left empty is dropped. Never loosen a
tolerance or ignore a value to make a check pass. `python tests/golden.py --selftest` tests the comparison.
Editing `tests/golden.py` or `tests/golden/` makes `changed` run everything.

The lint step uses ESLint from `frontend/node_modules` (`pnpm install` in `frontend`)
with `tests/lint/eslint.config.mjs`: it flags undefined names in the built bundle.

On Linux use `python3` where it says `python`. Scratch files go to the system temp folder
(`/tmp` on Linux, `%TEMP%` on Windows) unless `TX_TMP` is set; test screenshots land in its `fr` folder.
Scripts take their paths from `txpaths.py`. Each test may run 300 s, except `saved.py` and `harvest.py` (900 s) and `check30`, `check42` to `check44` (600 s).

Licence of the app: CC BY-NC-ND 4.0 (see [`user-folder/LICENSE.txt`](user-folder/LICENSE.txt)).
Third-party SPICE models keep their authors' rights.
