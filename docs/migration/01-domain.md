# Migration notes 1: the domain as implemented

Written ahead of the move to Next.js (App Router) and shadcn/ui. It describes what the current code does, not
what it should do. File and line references are to the current vanilla-JS sources. The state machines are in
[02-state-machines.md](02-state-machines.md).

**Decided for the port:**
- Next.js (latest) with the **App Router** and a **`src/` folder** (`src/app/`, `src/components/`, `src/lib/`).
- shadcn/ui for components.
- **All code in TypeScript** (strict mode), including the engines, the domain types below, the state stores and
  the tests that run in Node.
- **pnpm** for package management (`pnpm-lock.yaml` committed; scripts run with `pnpm`).

## 1. What the app is

A tube-amplifier design station centred on the **magnetics**: it designs an **output transformer (OPT)** or a
**power transformer (PT)** from first principles, and drives the OPT from a modelled **tube stage** (power tubes,
optional driver and preamp). Every input recomputes the whole design. Results come back as headline figures,
tables, plots and graded **diagnostics**.

Everything runs in the browser: no server, no network calls. Persistence is `localStorage`, plus real folders
when the page runs as an installed Claude desktop app (`window.claude.use('desktop')`).

## 2. Code layers

| Layer | Files | Character | Migration target |
|---|---|---|---|
| Transformer engine | `engine.js` (`TX`) | Pure functions, no DOM; CommonJS export | Port to TypeScript in `src/lib/engine/` (same maths, typed inputs and results) |
| Tube engine | `tube.js` (`TUBE`) | Pure functions, no DOM; CommonJS export | TypeScript in `src/lib/tube/` |
| Defaults and classics | `templates.js` | Pure data and factories | `src/lib/domain/templates.ts` |
| Schematic drawing | `schem.js` (`SCHEM`) | Returns SVG strings | A React component, or kept as an SVG-string helper |
| UI and app state | `ui.js` (2371 lines), `drvui.js`, `libui.js`, `optui.js`, `fomui.js`, `spiceui.js` | Global mutable state, HTML-string rendering, delegated listeners | Rewritten: store + React components |
| i18n | `i18n.js` | English→Spanish dictionary applied by a DOM walk | Message catalogue (next-intl or similar) |
| Docs | `manual.js`, `manual_es.js` | HTML strings | MDX pages |
| Shell | `shell.html` | Layout, CSS tokens, dialogs, startup guard | `src/app/layout.tsx`, Tailwind theme, shadcn `Dialog` |

The engines are already UI-free and covered by Node tests (`tests/extra/eng.js`, `regr.js`, `drv.js`, `pre.js`).
They are the safest part to carry over: convert them to TypeScript without changing the maths, and keep the
regression tests passing against the old outputs.

**Not in the build:** `tubeui.js`, `coreui.js`, `fitui.js` and `wolpert.js` are not spliced by `build.py`. The
first three hold older copies of code that now lives in `ui.js` (for example `fitState` differs between
`fitui.js` and `ui.js`); `wolpert.js` is not referenced. Treat `ui.js` as the source of truth and leave these out
of the port unless someone confirms otherwise.

## 3. Core entities

### 3.1 Design case (`S`, one entry of `stores`)

The unit of work. A case is identified by its **key** (`keyOf`, `ui.js:13`):

- `OPT-SE-EI`, `OPT-SE-TOR`, `OPT-PP-EI`, `OPT-PP-TOR`, `PT-EI`, `PT-TOR`

So there are at most six cases; each keeps its own design. Fields (built by `template()` in `templates.js`):

| Field | Meaning |
|---|---|
| `app` | `OPT` or `PT` |
| `topo` | `SE` (single-ended) or `PP` (push-pull). A PT is always stored as `SE`; the PT's view of the output stage comes from `proj.topo` |
| `core` | `EI` (laminated EI stack) or `TOR` (toroid) |
| `dc` | Primary carries DC (SE OPT) |
| `gapMode` | `auto` / `manual` / `none` (air gap) |
| `ei` | EI geometry: `a` (centre-leg width, mm), `S` (stack), `w`, `h`, `kst` (stacking factor), `custom`, `ratio` |
| `tor` | Toroid: `OD`, `ID`, `HT`, `kst` |
| `gap` | `lg` (mm), `resid` |
| `matKey`, `mat` | Core material preset key and a copy of its parameters (editable; key becomes `custom`) |
| `ins` | Insulation and temperature: bobbin wall, margins, layer/section/outer insulation, permittivity, grade, packing, ambient |
| `el` | Electrical spec (see 3.2) |
| `W[]` | Windings (see 3.3) |
| `build` | Build order, core outward, as a comma list of winding ids; repeating an id splits it into sections (`'Pa, S, Pb, S, Pa, S, Pb'`) |
| `tube` | Tube stage (OPT only; `null` for PT) (see 3.5) |
| `opt` | Combined-search choices (Optimization section) |
| `spice` | SPICE export settings |
| `Csh` | Shunt capacitance override |

### 3.2 Electrical specification (`S.el`)

OPT: output power `P`, plate(-to-plate) load `Raa`, source resistance `Rsrc`, primary DC `Idc`, DC imbalance
`imb`, `ppClass` (A or B/AB), power `rating` (`guitar` clipped square wave with overdrive depth `od` and `duty`,
or `sine`), response test level `Presp`, lowest full-power frequency `f`.

PT: line voltage `Vline`, frequency `f`, line resistance `Rline`, rectifier `rect`, `stageLink`, extra currents
`IdcX`, `IhX`.

Both: primary turns rule `nMode` (`fL` target + flux, `B` flux only, `manual` with `Np`), low −3 dB target `fLt`,
flux targets as a percentage of the material limit (`BacPct`, `BpkPct`, from which `Bac`/`Bmax` are derived by
`fluxLimits`), wire sizing (`wireAuto`, current density `J`), window `fill` %, allowed temperature rise `dTmax`,
leakage correction (`leakCorr`, `leakK`).

Derived, written by the app (not user input): `cuK`, `kSrc` (complex cathode source impedance from the tube stage).

### 3.3 Winding (`S.W[i]`)

`{ id, role: 'pri'|'out'|'aux', spec: 'Z'|'V'|'ratio'|'N'|'share', val, share, d (wire mm), st (strands),
par (sections in parallel), pol (1 aid / −1 load), I, Idc }`. Primaries are in series and split turns by `share`.
Blank `I`/`Idc` means automatic.

### 3.4 Core material (`MATERIALS`, `templates.js`)

Six presets (GO toroid, GO EI, M19 0.35, M800 0.5, 50 % Ni, 80 % Ni). Parameters: saturation `Js`, `mui`, `mum`,
`Hr`, loss constants (`kh`, `beta`, `kex`), resistivity, lamination thickness `d`, density, flux limit `Blim`, and
Jiles–Atherton hysteresis switches (`hyst`, `jaK`, `jaC`, `jaBR`).

### 3.5 Tube stage (`S.tube`)

| Group | Fields |
|---|---|
| Identity | `on`, `link` (push results into `S.el`), `key` (preset, `custom`, or `lib:<id>`), `model` (tube law parameters: Koren / Ayumi / Child–Langmuir / power law / polynomial / table / linear) |
| Supplies and Q point | `Vb` (B+), `Vs` (screen), `sameVs`, `Iq`, `Raa` or `Vpmax` per `loadMode`, `x` (UL tap), `c` (cathode-winding fraction), `g2mode` (`pent`/`ul`/`wind`/triode) |
| Drive | `vpk` (drive level), `vmax` (maximum drive), `atOnset`, `snap`, `drive` |
| Bias | `bmode` (`fixed`/`cath`/`zener`), `Rk`, `Ck`, `kshare` (`shared`/`each`), `Vz`, `rz`, `Cz`, `Prate` |
| Input network | `Rd`, `Cc`, `Rg`, `Rgs`, `Cin`, `Cga`, `RgMax` (`''` = from datasheet table) |
| View | `tab`, `axV`, `axI`, `curves` (`sheet`/`vs`/`conn`), `Vg2ref`, `gstep`, `img` (calibrated datasheet image) |
| Linearised model | `lin { on, form, method, auto, … }` |
| Interpolation lab | `fit { model, kind: plate|transfer, type, vg2, traces[], cal, fam, fitted, view, … }` |
| Driver | `drv { on, topo: cc|ltp|cath, coupling: cap|dc|xfmr, inMode, key, Vb, Ra, Ra2, Rk, Rt, Rl, Rb, Ck, Rs, sens, Cgk, Cga, Vhk }` |
| Preamp | `pre { on, key, Vb, Ra, Rk, Ck, Cc, Rg, Rs, Cgk, Cga, Vhk }` |

Domain rules that the UI enforces:

- **Driver topology follows the output stage** (`ensureDrv`, `drvui.js:19`): SE needs a one-output driver (common
  cathode); PP needs two antiphase outputs (long-tailed pair or cathodyne). Interstage-transformer and floating
  paraphase are listed but disabled (`later: true`). Only capacitive coupling is active.
- **Preamp needs the driver.**
- **Bias "decision" rule:** a blank `Rk` / `Vz` means the idle current is the decision and the part follows; a
  typed value means the part is the decision and `Iq` follows. Moving `Iq` or dragging the Q point clears
  `Rk`/`Vz` back to blank (`ui.js:1374`, `ui.js:1454`). See state machine 6.
- `Vs` tracks `Vb` while `sameVs` is on.

### 3.6 Project (`proj`)

`{ topo, cores: { OPT, PT } }`: the amplifier as a whole. The output topology is shared, so the PT knows what it
feeds; each app remembers its last core. `linkPT()` (`ui.js:2041`) reads the OPT case's tube stage
(`stageFromOPT`) and **writes PT windings** (HV, heater H, optional filament F and rectifier R) from B+, current
and the rectifier type, unless `el.stageLink === false`.

### 3.7 Tube library entry

`{ kind: 'txdesign-tube', id, name, notes, model, fit?, image?, family?, file? }`. Sources: saved from the tube
stage, imported JSON, a bundle `{ kind: 'txdesign-tubelib', tubes[] }`, or SPICE model files parsed by
`TUBE.parseSpice` (Koren / Ayumi / Child–Langmuir subcircuits). Ratings come from a name table (`RATINGS`,
`tube.js:638`); 212 of the shipped 276 carry a 10 W placeholder.

### 3.8 Classic designs (`CLASSICS`)

Named factories producing complete cases; must grade only blue, green and info. Today: `6v6pp` (6V6GT push-pull,
≈ 15 W). Used at boot, by "Load a classic design…", and by **Reset this case** (`classicFor`).

## 4. Computation pipeline

```
input event ─▶ mutate S ─▶ (re-render inputs if the field changes the form) ─▶ schedule() 120 ms debounce
                                                                                     │
compute():  ensureEl ─▶ runTube (TUBE.run) ─▶ linkTube (writes S.el) ─▶ save()        ▼
            TX.design(deep copy of S) ─▶ fatal?  ─▶ fatal view
                                      └▶ resp, tube-stage fL ─▶ render(r) ─▶ diagnostics ─▶ updateTubeView
```

- `TX.design(s)` (`engine.js:614`): `evaluate` (geometry, primary turns by flux and/or f_L, winding build, gap
  scan, leakage, capacitance, copper and core loss, temperature) → for PT, iterate up to 5 times correcting
  regulation until each V-spec winding is within 0.2 % → `regulation`; for OPT, `respond` (frequency response
  with the tube's complex source impedance).
- `TUBE.run(P)` (`tube.js:211`): bias (`prepBias`), maximum drive and grid-current onset, drive simulation,
  harmonics, small-signal figures; the driver and preamp are solved and memoised in `drvui.js` (`drvMemo`,
  `preMemo`).
- Tube sliders take a faster path (`quickTube`: `runTube` → `linkTube` → `updateTubeView` → `schedule`), and
  drive changes go through `onFrame` (one per animation frame).
- Engine input is always a deep copy; the engine also mutates its copy (`fluxLimits` writes `Bac`/`Bmax`).

## 5. Diagnostics

`grade(v, [blue, green, yellow], lowerIsBetter, blackLimit)` (`ui.js:2090`) → `rainbow` (non-finite or
nonsensical) > `black` (absolute maximum broken) > `red` > `yellow` > `green` > `blue`; `info` rows are ungraded.
`bandText` renders the rule from the same bands. Each row: `{ grp, name, lvl, val, rule, fix }`; groups sort
rainbow→blue; "Only show problems" filters to yellow and worse; ticking a row highlights the inputs that drive it
(`DIAG_SEL`, `diagHL`). The header button shows counts and takes the worst colour.

For the port this is a pure function `diagnostics(design, tubeResult, driverResult) → Row[]`, which can be lifted
out of `ui.js` and tested on its own.

## 6. Persistence

| Key | Contents | Writer |
|---|---|---|
| `txdesign-v1` | `{ stores, key, proj }` (all cases) | `save()`, held back by `holdSave` |
| `txdesign-ui` | `uiPref`: `closed` cards, `set` (settings: `lang`, `theme`, `text`, `density`, `plotH`, `cards`, `notes`, `readout`, `bootLast`, `subs`, `ranges`, `plots`, `libDir`, `sesDir`, `lastSession`) | `saveUI()` |
| `txdesign-tubelib` | Library (browser-only mode) | `saveLibLocal()` |
| `txdesign-img-<key>` | Datasheet image for a case's load-line plot | tube UI |
| `txdesign-fitimg-<key>` | Image traced in the interpolation lab | lab UI |
| `txdesign-sort` | Table sort choices | `fomui.js` |
| `txdesign-test-alltabs` | Test-only layout flag | the check scripts |

File formats: session `{ kind: 'txdesign-session', v: 1, name, saved, stores, key, proj, settings, images }`
(`*.txsession.json`); design export `{ kind: 'txdesign-design', inputs, … }` (`*.design.json`, one case plus a
build sheet); tube and library files as in 3.7. File names are ASCII-only (`safeName`).

**Healing:** anything loaded (boot, session, pasted design) passes through `healStore`/`healAll`/`healProj`,
which fill missing fields from the template and record them in `healed` (shown as warnings). Some fields are
skipped because `ensureEl`/`ensureTube` migrate them by their absence (`HEAL_SKIP`). Older-version migrations
also live in `ensureTube` (`vpp`→`vpk`, `curvesV2`, `vg2Linked`). The port needs one versioned schema (zod) with
these migrations in one place.

## 7. Internationalisation

English source strings; `I18N.es` is an exact-text dictionary (numbers templated as ⟨n⟩, plus rules for composed
strings). After every render a `MutationObserver` walks the DOM and swaps text; `TR(s)` translates strings built
in JS; `data-noi18n` opts out. Manual and About have separate Spanish HTML. Switching language reverts in place
and re-renders. In React this becomes keyed messages; the dictionary's English keys can seed the catalogue.

## 8. Things the port must keep

- Every user-visible string in English and Spanish.
- The diagnostic colour order and the rule that colour and text come from the same bands.
- About line "Built with the help of Claude (Anthropic)", author Leandro Cargnelutti, licence CC BY-NC-ND 4.0.
- No encrypted "share the app" export.
- Boot on the `6v6pp` classic unless "Open the last session at start" is ticked, and do not overwrite the saved
  session until the user touches something.
- Works offline from a single file today (`user-folder/Glass and Iron.html`, opened via `file://`). A Next.js
  build needs `output: 'export'` and a plan for `file://` use (relative asset paths or a single-file bundle); this
  is a real constraint for the people who only use the downloaded app.
- The desktop-app file layer (`window.claude.use('desktop' | 'downloads')`) and its fallbacks.
- The 34 `check*.py` scripts and `tests/extra/` drive the DOM by ids (`#sPreset`, `#sG2`, `#diagGo`, …) and the
  `txdesign-test-alltabs` flag; they will need rewriting against the new markup.
