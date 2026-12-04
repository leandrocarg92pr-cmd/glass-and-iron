# Migration notes 2: state machines in the current implementation

None of these are written as explicit state machines today. They are spread across global variables in `ui.js`
and its spliced modules (`let calMode = 0`, `optBusy`, `holdSave`, …) and string-valued fields in the design
(`S.tube.tab`, `S.tube.bmode`, …). Below, each one is reconstructed from the code, with the variables that hold
it, so it can become a reducer, a store slice or an XState machine in the port.

Two kinds:

- **Persisted mode fields** (part of the design and saved): mostly simple enums whose transitions have side
  effects or guards.
- **Ephemeral UI machines** (module-level `let`s, lost on reload): interactions and async work.

---

## 1. App boot and save gate

Variables: `bootLast`, `holdSave` (`ui.js:47–54`); startup guard in `shell.html` (`window.__glassBooted`).

```mermaid
stateDiagram-v2
    [*] --> ReadPrefs
    ReadPrefs --> BootClassic: bootLast false and no test flag
    ReadPrefs --> BootLast: bootLast true or txdesign-test-alltabs = 1
    BootLast --> Healing: saved stores[key] exists
    BootLast --> BlankTemplate: nothing saved or parse error
    Healing --> Running
    BlankTemplate --> Running
    BootClassic --> RunningHeld: stores = 6v6pp only, holdSave = true
    RunningHeld --> Running: first trusted input, change, pointerdown or keydown outside Settings and the boot checkbox
    RunningHeld --> Reloading: user ticks "Open the last session at start" and confirms
    Reloading --> [*]
    ReadPrefs --> CrashScreen: error or unhandled rejection before boot completes
    CrashScreen --> [*]: reset display settings or reset everything, then reload
```

- In `RunningHeld`, `save()` is a no-op, so a fresh boot never overwrites the last session.
- `CrashScreen` is the startup guard: it removes `txdesign-ui` only, or every `tx*` key after a confirm.

## 2. Active case (app × topology × core)

Variables: `key`, `S`, `stores`, `proj` (`switchTo`, `ui.js:60`; header toggles `data-tog`).

States are the six case keys. Events and effects:

| Event | Transition | Effect |
|---|---|---|
| `app` toggle (OPT/PT) | to `keyOf(v, proj.topo, proj.cores[v])` | PT: `linkPT()` rewrites HV/H/F/R windings from the OPT's tube stage |
| `topo` toggle (SE/PP) | same app and core, new topology | `proj.topo` changes, which also changes what the PT feeds |
| `core` toggle (EI/TOR) | same app and topology, new core | `proj.cores[app]` remembered |
| `dc`, `gapMode` toggle | stay | mutate `S`, re-render, compute |
| Reset this case | stay | `stores[key]` = classic for the case, else template |
| Load a classic | to the classic's case | confirm if that case already has a design |
| Open session / paste design | to the loaded key | heal, replace `stores` (session) or one case (paste) |

A missing case is created lazily from `template()` on first visit. Each switch runs `renderInputs → compute →
save`.

## 3. Compute cycle

Variables: `timer`, `lastDesign`, `tubeRes`, `framePend` (`schedule`, `compute`, `onFrame`).

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Debouncing: field input (schedule)
    Debouncing --> Debouncing: another input within 120 ms resets the timer
    Debouncing --> Computing: timer fires
    Idle --> FramePending: drive slider (onFrame)
    FramePending --> Computing: next animation frame (tube only, then schedule)
    Computing --> Rendered: TX.design ok
    Computing --> Fatal: throw or r.fatal
    Rendered --> Idle
    Fatal --> Idle
```

`Fatal` empties the result groups, shows a full-width "No figures" tile and the message; the next successful
compute leaves it. Synchronous on the main thread (worst case about 95 ms per input). In the port this is a
derived selector of the design; heavy parts (optimization, THD curves) belong in a Web Worker.

## 4. Tube stage view (tabs)

Variable: `S.tube.tab` (persisted). `renderTube`, `ui.js:1041`.

States: `conn` (Connection) → `op` (Load line and quiescent point) → `pre` (Preamp) → `drv` (Driver) → `gain`
(Voltage gain) → `fit` (Interpolation lab) → `lib` (Tube library) → `ana` (Analysis). Any tab can go to any other;
an unknown value falls back to `conn`. Guards and side transitions:

- Whole band hidden when `S.app !== 'OPT'`; only the header when `S.tube.on` is false.
- Library **Use** → `op`; **Use in lab** (entry with traces) → `fit`, loading traces and image.
- Test flag `txdesign-test-alltabs` renders `conn`, `op` and `ana` together (test layout only).

In shadcn this is `Tabs` with the value in the design store.

## 5. Output-stage configuration (persisted enums)

| Field | Values | Notes / coupling |
|---|---|---|
| `S.tube.g2mode` | `pent`, `ul`, `wind`, triode | Triode models force the triode strap; UL uses tap `x` |
| `S.tube.loadMode` | `Raa`, `Vpmax` | Switching converts: to `Vpmax` computes `Vb + Raa·Iq/(1 or 2)`; back uses the derived `Raa` |
| `S.tube.sameVs` | true/false | While true, setting `Vb` also sets `Vs` |
| `S.tube.kshare` | `shared`, `each` | PP only, with cathode or zener bias |
| `S.tube.link` | true/false | True: tube results overwrite `el.P, Raa, Rsrc, Idc, ppClass, cuK, kSrc`, and those fields are read-only |
| `S.el.nMode` | OPT: `fL`, `B`, `manual`; PT: `B`, `manual` | `manual` reveals `Np`; `fL` reveals `fLt` |
| `S.gapMode` | `auto`, `manual`, `none` | PT template forces `none` |
| `S.el.rating` | `guitar`, `sine` | `guitar` reveals overdrive depth and duty |
| `S.el.stageLink` (PT) | true/false | True: PT windings follow the OPT's tube stage |
| `S.tube.drv.topo` | `cc`, `ltp`, `cath` (`xfmr`, `para` disabled) | Guarded by output topology, see 7 |

## 6. Bias part: target vs part

Fields: `S.tube.bmode` and, per mode, `Rk` or `Vz`.

```mermaid
stateDiagram-v2
    state Fixed
    state Cathode {
        [*] --> IqDecides
        IqDecides --> PartDecides: user types R_k
        PartDecides --> IqDecides: user moves I_q or drags Q point (R_k cleared to blank)
    }
    state Zener {
        [*] --> IqDecides_z
        IqDecides_z --> PartDecides_z: user types V_z
        PartDecides_z --> IqDecides_z: user moves I_q or drags Q point (V_z cleared)
    }
    Fixed --> Cathode: bmode = cath
    Fixed --> Zener: bmode = zener
    Cathode --> Fixed
    Cathode --> Zener
    Zener --> Fixed
    Zener --> Cathode
```

`IqDecides`: blank `Rk`/`Vz`, the part is solved from `Iq`. `PartDecides`: the typed part fixes the bias and
`Iq` is a result. The distinction lives only in whether the field is `''`, so the port should model it
explicitly (for example `bias: { mode: 'cath', decide: 'iq' | 'part', Rk? }`).

## 7. Maximum drive and "snap to onset"

Fields: `S.tube.vmax`, `vpk`, `atOnset`, `snap` (`runTube`, `setDriveMax`, `snapVmax`, `ui.js:964–1015`).

```mermaid
stateDiagram-v2
    [*] --> Unset: vmax missing (new or old design)
    Unset --> AtOnsetSnapped: first run, vmax = max(onset, vpk) equals onset
    Unset --> Free: first run, vpk above onset
    AtOnsetSnapped --> AtOnsetSnapped: B+, Iq, load, Vs or windings change; vmax follows the new onset
    AtOnsetSnapped --> Free: user drags vmax away from onset (snap off)
    Free --> AtOnsetSnapped: snap on and vmax dragged within 2.5 % of onset
    Free --> Free: onset moves, vmax stays
```

Invariant in every state: `0 ≤ vpk ≤ vmax` (the drive level is clamped). `vmax` feeds the transformer and the
diagnostics; `vpk` is the level being looked at. Readout says "at the onset", "x dB below it" or "x dB past it
(class A2)".

## 8. Driver and preamp availability

```mermaid
stateDiagram-v2
    [*] --> NoTubeStage: app = PT or tube.on false
    NoTubeStage --> DriverOff: OPT with tube on, drv.on false
    DriverOff --> DriverOn: drv.on true
    DriverOn --> DriverOff
    state DriverOn {
        [*] --> PreOff
        PreOff --> PreOn: pre.on true
        PreOn --> PreOff
    }
```

- On entering `DriverOn`, and whenever `S.topo` changes, `ensureDrv` checks the topology: SE allows `cc`; PP
  allows `ltp` or `cath`. If the current one is invalid it is replaced by the default (`cc` or `ltp`) and its
  default values (`DRV_DEF`).
- With the preamp on, a long-tailed pair takes a single input grid.
- Memos: `drvBaseMemo` (operating point, keyed by driver inputs) and `drvMemo` (distortion, refreshed when the
  required drive moves by ½ V); `preBaseMemo`, `preMemo` likewise.

## 9. Datasheet calibration on the load-line plot

Variables: `calMode` (0, 1, 2), `calPts`, `dragQ` (`startCal`, `ui.js:1418–1457`).

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> WaitPoint1: Calibrate (calMode = 1)
    WaitPoint1 --> WaitPoint2: click on image (calMode = 2)
    WaitPoint2 --> Idle: click; store img.cal with placeholder values, prompt to type true V and I
    Idle --> DraggingQ: pointerdown within 16 px of Q point
    DraggingQ --> DraggingQ: pointermove sets Vb and Iq (bias part cleared, see 6)
    DraggingQ --> Idle: pointerup or cancel, then schedule()
```

No cancel path in calibration today: clicking Calibrate again restarts at point 1.

## 10. Interpolation lab (curve fitting)

Variables: `fitCal` (0, 1, 2), `fitCalPts`, `fitDrag`, `fitRes`, `fitCmp`; persisted `S.tube.fit`.

- **Calibration**: the same three-state machine as 9 (`fitStartCal`, `ui.js:1763`), storing `fit.cal`; defaults
  differ for plate curves (0–500 V) and transfer curves (−50–0 V).
- **Trace editing**: `Idle ↔ DraggingPoint` (`fitDrag` set on a point within 14 px, cleared on pointerup, then
  `save()`).
- **Fit lifecycle** (persisted): `NoTraces → Traced → Fitted (fit.fitted set) → Applied (model copied to
  S.tube.model)`; editing traces after fitting leaves `fitted` in place until the next fit. The interpolated-table
  family is only allowed for plate-curve traces (guard, `ui.js:1714`).
- Plot type `fit.kind`: `plate` / `transfer`.

## 11. Optimization search (async, cancellable)

Variables: `optBusy`, `optStop`, `optRes`, `optPrev` (`optRun`, `optui.js:108–176`).

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Running: Run (optBusy = true, optRes = null)
    Running --> Running: step of at most 40 ms, then setTimeout 0
    Running --> Done: generator exhausted
    Running --> Stopped: Stop button (optStop = true)
    Running --> Dropped: app, core or topology changed under it
    Done --> Ready: results shown (12 best, or 8 closest)
    Stopped --> Ready: partial results, stopped = true
    Dropped --> Ready: no results
    Ready --> Applied: Use result i (optPrev = previous design)
    Applied --> Ready: Restore (optUndo)
```

Results are tied to `optKey()` (design without `opt`) and `optAsk()` (the question); a mismatch marks them stale.
This is cooperative time-slicing on the main thread; in the port it is a Web Worker with `postMessage` progress
and `terminate()` for Stop.

The older core comparison in the same section has a simpler `tradeBusy` flag (`ui.js:522`) with `tradeRes`,
`tradeKey()` and `tradePick`.

## 12. Desktop file layer (folders vs browser)

Variables: `DESK`, `DL`, `instState`, `deskFull`, `useFolders()` (`libui.js:3–42`).

```mermaid
stateDiagram-v2
    [*] --> Probing
    Probing --> BrowserOnly: no window.claude
    Probing --> NotInstalled: desktop API, no fs; instState available, installed or unavailable
    Probing --> FsAvailable: desktop API with fs
    NotInstalled --> Installed: Install as app (DESK.install.request)
    Installed --> [*]: Open the app (runs in the desktop app)
    FsAvailable --> FoldersGranted: full-access already granted
    FsAvailable --> AskAccess: not yet granted
    AskAccess --> FoldersGranted: Use folders on this computer, user allows
    AskAccess --> Denied: user refuses
    Denied --> FoldersGranted: Permissions, re-granted
    FsAvailable --> Unavailable: full-access unavailable here
```

- `FoldersGranted`: library and sessions are files under `~/Documents/Glass and Iron/{Tube library,Sessions}`
  (or the older `Transformer Designer` folder if it exists, or paths from Settings). On load, non-ASCII library
  file names are rewritten and the old file trashed.
- All other states: library in `txdesign-tubelib`; sessions and exports go through `DL.save` (the downloads
  capability) or a Blob link; `declined` is reported.
- The files hint text under Sessions is a direct function of this state (`filesHint`).

## 13. Library import picker

Variables: `impPick { list[{e, on}], skipped, q }`, `libQ`.

```
Closed ──choose files──▶ Parsing (FileReader, JSON or SPICE) ──▶ Picking (dedupe by name|family; already-present names start unticked)
Picking ──All / None / Power tubes / tick / search──▶ Picking
Picking ──Cancel──▶ Closed
Picking ──Add n──▶ Saving (button disabled, "Adding…") ──▶ Closed (message "Added n tubes")
```

Saving writes to the folder or to `localStorage`; a full storage aborts with a message.

## 14. Settings and display preferences

`uiPref.set` (persisted in `txdesign-ui`), dialog tab `setTab` (`display` …, ephemeral). `setChanged(what)`
routes: `lang` → `applyDisplay` + `applyLang` (revert, swap docs, re-render, translate); `display` →
`applyDisplay`; anything else → re-render inputs and compute. Card open/closed state: `SET().cards` is
`remember` (per-card `uiPref.closed[id]`), `open` or `closed`.

Headline strip: `readout === false` → hidden with a "Show it" line; design not computable → one "No figures"
tile; otherwise 8 tiles.

## 15. Diagnostics view

Ephemeral: `diagOnlyBad` (all rows / problems only), `diagHL` (set of rows whose inputs are highlighted, applied
in every card by `hlApply`), `lastDiag`. The header button state is derived: worst of rainbow > black > red >
yellow > ok.

## 16. Language

`SET().lang`: `en ↔ es`. Entering `es`: translate the body now and on every DOM mutation (observer).
Entering `en`: revert every translated node in place. Docs (`MANUAL_HTML[_ES]`, `ABOUT_HTML[_ES]`) are swapped by
`refreshDocs()`.

---

## Suggested shape in the port

| Machine | Suggested home |
|---|---|
| 1 Boot and save gate | Store hydration with a `dirty` flag; persist middleware that waits for the first user action |
| 2 Active case, 5 enums, 6 bias, 7 drive, 8 driver/preamp | Zustand (or Redux) design store with pure reducers; zod schema with migrations for healing |
| 3 Compute | `useMemo`/selector over the design; Web Worker for heavy work |
| 4 Tabs, 14 settings, 15 diagnostics view, 16 language | Component state + shadcn `Tabs`, `Dialog`, `Switch`; next-intl |
| 9, 10 Calibration and dragging | Small local reducers or XState inside the canvas components |
| 11 Optimization, 12 file layer, 13 import | XState (async, cancellable, many states) |
