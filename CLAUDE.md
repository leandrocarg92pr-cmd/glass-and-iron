# House rules: Glass & Iron / Hierro y cristal

How we work on this app. Read this first in every new session.

## Where things live
- **Source:** this repository. Work in `/home/claude/tx` (the test scripts use that path).
- **Live app:** artifact slug `2a0b4204-0a50-4d8a-b75b-61065faaf583` (one self-contained `index.html`).
- **Copy on Leandro's computer:** `C:\Users\User\Documents\Glass and Iron\Source` (next to the app's own `Sessions` and `Tube library` folders).
- **Design notes:** the claude.ai project "Tube amp design station", docs `claude/01…08`. Chapter 8 (`docs/08-app-features.md` here) is the app-feature log; update it with every change and write it back to the project.

## Build
`python3 build.py` splices the parts into `index.html` at markers in `shell.html`:
ENGINE (engine.js), TUBE (tube.js), TEMPLATES (templates.js), MANUAL (manual.js), MANUALES (manual_es.js), UI (ui.js), and inside ui.js:
I18N (i18n.js), SCHEM (schem.js), LIBUI (libui.js), FOM (fomui.js), SPICEUI (spiceui.js), DRVUI (drvui.js, near the end, before the first render).

## Rules
- **Every user-visible string has a Spanish entry.** Add new ones as `Object.assign(I18N.es, {...});` just before `const I18N_RULES` in i18n.js. Exact-text keys; numbers become ⟨n⟩ (a leading minus is part of the number). Strings built in JS go through `TR()`.
- **Diagnostic codes:** rainbow (nonsense) > black (absolute maximum broken) > red (significantly under spec) > yellow (acceptable, under spec) > green (fine, near limit) > blue (fine, room to spare); info = not graded. Use `grade()` and `bandText()` so colour and text never disagree.
- **Classic designs** live in `CLASSICS` (templates.js). The app boots with `6v6pp` unless "Open the last session at start" is ticked; Reset this case loads the case's classic design. A classic design must show only blue, green and info.
- **Keep:** the About line "Built with the help of Claude (Anthropic)"; author Leandro Cargnelutti, leandrocarg92pr@gmail.com; licence CC BY-NC-ND 4.0.
- **Do not** re-add the encrypted "share the app" export.
- **UI changes:** run a design critique / accessibility pass (Design plugin) and look at a screenshot before publishing.
- **In chat:** maths in LaTeX.

## Ship (build → test → publish)
1. `./ship.sh` (about 15 min; `./ship.sh quick` for a smoke run). It must end with `ALL GREEN`.
2. Screenshot what changed (Playwright, `file:///home/claude/tx/index.html`) and look at it.
3. Publish: get the artifact's current version, then publish `index.html` with that as the base version and a short label.
4. Update `docs/08-app-features.md`, write it to the project as `claude/08-app-features.md`.
5. Commit and push; copy the changed source files to the folder on Leandro's computer.

## Tests
- `check*.py` (32): set `localStorage['txdesign-test-alltabs']='1'`, which shows the Connection, Load line and Analysis tabs together and keeps the old boot (blank single-ended design).
- `tests/extra/`: readout tiles, boot and reset, classic design (no warnings), fresh load in both languages, diagnostics, startup guard, Spanish harvest (`harvest.py`), the tuning harness (`tune.py '<json patch>'` prints every non-green check for a patched push-pull design), engine regression and driver tests. They write to `/tmp/fr`.
- Sample files live in the repo (`tests/fixtures/`, `fittest/`); a check must not read uploads or hand-made files in `/tmp`. Checks that reload the page use `tests/serve.py` (a local web server): headless Chromium sometimes loses saved storage when reloading a `file://` page.
- `check31.py` needs `ngspice` installed.
