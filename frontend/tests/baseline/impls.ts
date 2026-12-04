import type { Impl } from "./engines";
import { loadLegacy } from "./legacy";

/**
 * Implementations checked against the baseline.
 * When the TypeScript engines land, add them here, e.g.
 *   { name: "typescript", engines: { TX, TUBE, domain } }   // from "@/lib/engine", "@/lib/tube", "@/lib/domain"
 * Every case then runs on both, against the same fixtures.
 */
export const impls: Impl[] = [{ name: "legacy", engines: loadLegacy() }];
