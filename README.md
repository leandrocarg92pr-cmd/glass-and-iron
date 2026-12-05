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

    python release.py           # build + every check; prints only failures and a summary ending in ALL GREEN
    python release.py quick     # build + the fast tests
    ./ship.sh                   # the same with a line per step (bash, or Git Bash on Windows)

On Linux use `python3` where it says `python`. Scratch files go to the system temp folder
(`/tmp` on Linux, `%TEMP%` on Windows) unless `TX_TMP` is set; test screenshots land in its `fr` folder.
Scripts take their paths from `txpaths.py`. Each test may run 300 s, except `saved.py` (900 s;
it takes about 420 s on Windows).

Licence of the app: CC BY-NC-ND 4.0 (see [`user-folder/LICENSE.txt`](user-folder/LICENSE.txt)).
Third-party SPICE models keep their authors' rights.
