# Glass & Iron: Tube Amp Magnetics Workstation

A design tool for tube amplifiers: tube operating point and load line, driver stage, output and power transformers.
By Leandro Cargnelutti (leandrocarg92pr@gmail.com).

## What is in this folder

| Item | What it is |
|---|---|
| `Glass and Iron.html` | The app, in one file |
| `User manual.html` | The manual in English, with the references (also inside the app: **Manual**) |
| `Manual de usuario.html` | The manual in Spanish |
| `LEEME.md` | This guide in Spanish |
| `Tube library/tube-library.json` | 276 tube models in one file, to import into the app |
| `Tube library/single files/` | The same tubes, one file each |
| `LICENSE.txt` | Licence and credits |

## Start

1. Download the whole folder and keep it on your computer. (On GitHub: green **Code** button, **Download ZIP**, unzip.)
2. Double-click `Glass and Iron.html` to open it in your web browser. Nothing to install. Without internet it uses your system fonts.
3. The app opens on a classic design (6V6GT push-pull, about 15 W). More are under **Notes and files**.
4. Spanish: press **Settings**, open **Display** and change the language.

## Load the tube library

1. Open the **Tube library** tab.
2. Press **Import tube or SPICE files** and choose `Tube library/tube-library.json`.
3. Press **Add 276 to the library** (or untick what you do not want first).

Each entry's notes end with its author's copyright or credit line. Keep it when you share entries.

The browser keeps the library. Clearing the browser's site data erases it.

## Check the tube ratings

SPICE files carry no ratings. Most ratings and heater data come from TDSL and datasheets, but **113 of the 276 tubes
still have a 10 W placeholder** instead of their real plate rating (marked "placeholder" in the tube's notes). Take
the ratings from the datasheet before trusting any diagnostic for those tubes. Check the other tubes against the datasheet too.

## Save your work

Under **Notes and files**: **Save session file** downloads every design and your settings; **Open session file** loads it again.
Tube library entries are not inside a session; use **Export all** in the Tube library tab for those.

## Safety

Tube amplifiers use voltages that can kill, and capacitors stay charged after power-off.
The app is a design aid with no warranty. Verify every design before you build or power it.
