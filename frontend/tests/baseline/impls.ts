import { TX } from "@/lib/engine/transformer";
import { TUBE } from "@/lib/engine/tube";
import * as D from "@/lib/domain";
import type { Engines, Impl } from "./engines";
import { loadLegacy } from "./legacy";

/** The TypeScript port, in the shape of the Engines contract. */
const typescript: Engines = {
  TX: TX as unknown as Engines["TX"],
  TUBE: TUBE as unknown as Engines["TUBE"],
  domain: {
    MATERIALS: D.MATERIALS,
    CLASSICS: D.CLASSICS,
    template: D.template,
    tubeDefault: D.tubeDefault,
    keyOf: D.keyOf,
    grade: D.grade,
    bandText: D.bandText,
    heal: (store, key) => D.healStore(store, key),
    healProj: D.healProj,
  },
};

/** Implementations checked against the baseline: every case runs on each, against the same fixtures. */
export const impls: Impl[] = [
  { name: "legacy", engines: loadLegacy() },
  { name: "typescript", engines: typescript },
];
