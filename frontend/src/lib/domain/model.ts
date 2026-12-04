// Typed views of what the engine and the compute pipeline return. The engine itself stays as ported (loosely
// typed, checked by tests/baseline); these interfaces cover the fields the UI reads, and the pipeline's typed
// entry point casts to them once.
import type { DiagLevel } from "./grade";

/** One check in the Diagnostics list. `val` and `rule` are English text; the UI translates them. */
export interface Diagnostic {
  grp: string;
  lvl: DiagLevel;
  name: string;
  val: string;
  rule: string;
  fix: string;
}

export interface Geometry {
  type: "EI" | "TOR";
  a: number; S: number; w: number; h: number;
  OD: number; ID: number; HT: number;
  Ac: number; lc: number;
}

export interface Layer { k: number; n: number; cap: number; x0: number; x1: number; d: number; dins: number }
export interface Section { k: number; layers: Layer[] }
export interface WindingBuild { build: number; layers: Layer[]; sections: Section[] }

/** A winding after the design: turns, voltages and currents, wire. */
export interface WindingOut { id: string; role: "pri" | "out" | "aux"; N: number; V: number; Iac: number; d: number }
/** One row of the windings table. */
export interface WindingRow { id: string; role: string; N: number; V: number; Iac: number; Idc: number; sections: number; layers: number; Rdc: number; Rac: number; J: number; P: number; awg: number }
export interface Regulation { id: string; V0: number; V: number; I: number; reg: number; X: number; VA: number }

export interface Hierarchy { mode?: "manual"; bind?: "fL" | "flux"; NB: number; NL?: number; Lreq?: number; Rpar?: number }
export interface CoreLoss { ph: number; pe: number; px: number; t: number }
export interface GapPoint { lg: number; L: number; Bpk: number }
export interface Capacitance {
  secC: { w: string; C: number; m: number }[];
  intC: { a: string; b: string; C: number; dv: number }[];
}

/** Small-signal response of an output transformer (TX.respond). Arrays share the grid `fr`. */
export interface Response {
  fr: number[]; mag: number[]; ph: number[]; magX: number[] | null; phX: number[] | null; rp: number[]; rs: number[];
  fL: number | null; fH: number | null; fHdc: number | null; peak: number;
  kcu: number; Lresp: number; Zout: number; DF: number; Raa_seen: number; ins: number; Rp0: number; mur: number; Req: number;
}

/** What TX.design returns for a computable design. */
export interface DesignResult {
  isOPT: boolean; PP: boolean;
  hier: Hierarchy; guitar: boolean; od: { a: number; dB: number }; kf: number; kI: number; duty: number; Pavg: number;
  kLeak: number; kNote: "rogowski" | "fixed" | "off"; PhystJA: number | null;
  W: WindingOut[]; rows: WindingRow[]; geo: Geometry; b: WindingBuild; profile: [number, number][];
  Np: number; Vp: number; Bac: number; Bdc: number; Bpk: number; lg: number; Ff: number; Fdc: number; mud: number;
  Lm: number; Rcore: number; Rgap: number;
  split: { Fvac: number; Fmat: number; Fnet: number; Jpk: number; Bpk: number };
  wave: { rms: number; harm: number[] };
  scan: GapPoint[] | null;
  massFe: number; massCu: number; cl: CoreLoss; Pcore: number; Pcu: number; Ptot: number; As: number; dT: number;
  Ll: number; LlHalf: { id: string; L: number }[]; auxL: { id: string; L: number }[]; pairs: number[]; Lmat: number[][]; Lref: string; Lothers: string[];
  cap: Capacitance; Csh: number; CA: number | null; CB: number | null; CAB: number | null;
  warn: string[]; out1: number;
  Pout: number; eff: number; VA: number;
  reg: (Regulation | null)[] | null;
  resp: Response | null;
}

/** A response curve set, relative to its 1 kHz level. */
export interface Curve { mag: number[]; ph: number[]; fL: number | null; fH: number | null }
export interface ResponseParts { tx: Curve; st?: Curve; all?: Curve & { peak: number }; coupled?: boolean }

/** The output stage the power transformer is linked to (legacy linkPT). */
export interface PowerStage {
  off?: boolean; k: string; n: number; name: string;
  Vb: number; Idc: number; Iidle: number; Vh: number; Ih: number; P1: number;
  R: { name: string; drop: number; kI: number; ct: boolean; Vf?: number; If?: number };
  IdcT: number; Vac: number;
}

/** The outcome of one compute: either a fatal message, or the design with everything derived from it. */
export type Outcome =
  | { fatal: string; r: null; diag: null; resp: null; pt: null; hasPreamp: false; hasDriver: false }
  | { fatal: null; r: DesignResult; diag: Diagnostic[]; resp: ResponseParts | null; pt: PowerStage | null; hasPreamp: boolean; hasDriver: boolean };
