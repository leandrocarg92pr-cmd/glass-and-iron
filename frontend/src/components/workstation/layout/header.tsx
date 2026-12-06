"use client";
// Header: title, what the app does, and the design-type toggles. Credit and licence are in the footer.
import { getStore, useComputed } from "@/lib/store/session";
import { Seg } from "../primitives/seg";
import { T, useT } from "../text";

function DesignToggles() {
  const { S, proj } = useComputed(), st = getStore(), t = useT();
  return (
    <div role="toolbar" aria-label={t("Design type")} className="flex flex-wrap gap-2.5 py-4">
      <Seg label="Output stage topology" title={S.app === "PT" ? "Output stage this power transformer feeds" : "Output stage topology"}
        value={proj.topo} onChange={(v) => st.toggle("topo", v)} items={[["SE", "Single-ended"], ["PP", "Push-pull"]]} />
      <Seg label="Transformer" value={S.app} onChange={(v) => st.toggle("app", v)} items={[["OPT", "Output transformer"], ["PT", "Power transformer"]]} />
      <Seg label="Core" value={S.core} onChange={(v) => st.toggle("core", v)} items={[["EI", "EI"], ["TOR", "Toroid"]]} />
      <Seg label="DC" value={S.dc ? "1" : "0"} onChange={(v) => st.toggle("dc", v)} items={[["1", "DC on"], ["0", "DC off"]]} />
      <Seg label="Gap" value={S.gapMode} onChange={(v) => st.toggle("gapMode", v)} items={[["auto", "Gap auto"], ["manual", "Manual"], ["none", "None"]]} />
    </div>
  );
}

export function Header() {
  return (
    <header className="grid gap-5 border-b border-rule px-page pt-[clamp(20px,3vw,36px)] pb-band">
      <div>
        <p className="mb-1 text-xs font-semibold tracking-[.12em] text-acct uppercase"><T>Tube amp magnetics workstation</T></p>
        <h1 className="text-[clamp(26px,3.4vw,38px)] leading-[1.05] font-semibold tracking-[-.01em]"><T>Glass &amp; Iron</T></h1>
        <p className="mt-1.5 max-w-[80ch] text-pretty text-mute">
          <T>Power tubes, output and power transformers from Maxwell’s equations up: load lines, flux, gap, leakage, capacitance, losses, response and figures of merit. Every number updates as you type.</T>
        </p>
      </div>
      <DesignToggles />
    </header>
  );
}
