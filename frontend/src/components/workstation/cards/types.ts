import type { Design, Outcome } from "@/lib/domain";

/** The outcome of a successful compute. */
export type Computed = Extract<Outcome, { fatal: null }>;
/** What every result card gets: the case and a successful outcome (its result is out.r). */
export interface CardProps {
  S: Design;
  out: Computed;
}
