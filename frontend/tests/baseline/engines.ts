/* eslint-disable @typescript-eslint/no-explicit-any */
// The contract every implementation under test must meet: the legacy JS today, the TypeScript port later.
// Shapes follow the legacy modules one to one, so a case can call the same function on either side.

export type Fn = (...args: any[]) => any;

/** engine.js (`TX`): the transformer engine. */
export interface TxEngine {
  design: Fn;
  respond: Fn;
  geometry: Fn;
  overdrive: Fn;
  fluxLimits: Fn;
  BofH: Fn;
  HofB: Fn;
  Jof: Fn;
  muAmp: Fn;
  muDelta: Fn;
  coreLossWkg: Fn;
  lamFactor: Fn;
  jaRun: Fn;
  jaParams: Fn;
  coreH: Fn;
  loopEnergy: Fn;
  MU0: number;
}

/** tube.js (`TUBE`): power tube, driver, preamp, model fitting and SPICE. */
export interface TubeEngine {
  PRESETS: Record<string, any>;
  DRV_PRESETS: Record<string, any>;
  currents: Fn;
  run: Fn;
  extractLin: Fn;
  ideal: Fn;
  prepBias: Fn;
  inputNet: Fn;
  cathSrc: Fn;
  stageResp: Fn;
  driver: Fn;
  driverBase: Fn;
  driverAt: Fn;
  drvResp: Fn;
  drvInputR: Fn;
  preResp: Fn;
  sampleModel: Fn;
  convertModel: Fn;
  parseSpice: Fn;
  spiceSubckt: Fn;
  isTri: Fn;
}

/** Domain rules: templates.js, plus the pure functions that still live in ui.js. */
export interface DomainModule {
  MATERIALS: Record<string, any>;
  CLASSICS: Record<string, { label: string; app: string; topo: string; core: string; make: () => any }>;
  template: Fn;
  tubeDefault: Fn;
  keyOf: Fn;
  /** grade(v, [blue, green, yellow], lowerIsBetter, blackLimit) → diagnostic code */
  grade: Fn;
  /** bandText(bands, unit, lowerIsBetter, blackLimit) → the rule text shown beside a check */
  bandText: Fn;
  /** healStore(store, key) fills a damaged saved case from the template; returns the store and the filled paths */
  heal: (store: any, key: string) => { store: any; healed: string[] };
  healProj: Fn;
}

export interface Engines {
  TX: TxEngine;
  TUBE: TubeEngine;
  domain: DomainModule;
}

export interface Impl {
  name: string;
  engines: Engines;
}
