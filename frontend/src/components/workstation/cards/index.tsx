"use client";
// The result card groups of Analysis, in the legacy order. Which cards show depends on the case. Memoised: the
// props only change on a compute (S is edited in place), so typing in an input does not redraw the analysis.
import { memo } from "react";
import { BHCard, GapCard, MagneticCircuitCard, PermeabilityCard } from "./magnetics-cards";
import { CapacitanceCard, LeakageCard, LossesCard } from "./parasitics-cards";
import { CopperCard, RegulationCard, ResponseCard } from "./response-cards";
import type { CardProps } from "./types";

export { WindingsTableCard, WindingWindowCard } from "./build-cards";
export { DiagnosticsCard, HierarchyCard } from "./design-cards";

export const FrequencyCards = memo(function FrequencyCards(p: CardProps) {
  const r = p.out.r, q = r.resp;
  if (r.isOPT && q)
    return (
      <>
        <ResponseCard {...p} q={q} />
        <CopperCard S={p.S} q={q} />
      </>
    );
  return r.reg ? <RegulationCard {...p} /> : null;
});

export const MagneticsCards = memo(function MagneticsCards(p: CardProps) {
  return (
    <>
      <BHCard {...p} />
      <PermeabilityCard {...p} />
      {p.out.r.scan && p.S.gapMode !== "none" && <GapCard {...p} />}
      <MagneticCircuitCard {...p} />
    </>
  );
});

export const ParasiticsCards = memo(function ParasiticsCards(p: CardProps) {
  return (
    <>
      <LeakageCard {...p} />
      <CapacitanceCard {...p} />
      <LossesCard {...p} />
    </>
  );
});
