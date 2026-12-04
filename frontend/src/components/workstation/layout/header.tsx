"use client";
// Header: title, credit and licence (keep them, see CLAUDE.md), and the design-type toggles.
import { useState } from "react";
import { getStore, useComputed } from "@/lib/store/session";
import { Seg } from "../primitives/seg";
import { T, useT } from "../text";
import { AboutDialog } from "./about-dialog";

const link = "text-acct underline underline-offset-2";

function DesignToggles() {
  const { S, proj } = useComputed(), st = getStore(), t = useT();
  return (
    <div role="toolbar" aria-label={t("Design type")} className="col-span-full flex flex-wrap gap-2.5">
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
  const [about, setAbout] = useState(false);
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-7 gap-y-3.5 border-b border-rule px-page py-band max-[860px]:grid-cols-1">
      <div>
        <p className="mb-1 text-xs font-semibold tracking-[.12em] text-acct uppercase"><T>Tube amp magnetics workstation</T></p>
        <h1 className="text-[clamp(26px,3.4vw,38px)] leading-[1.05] font-semibold tracking-[-.01em]"><T>Glass &amp; Iron</T></h1>
        <p className="mt-1.5 max-w-[96ch] text-mute">
          <T>Power tubes, output and power transformers from Maxwell’s equations up: load lines, flux, gap, leakage, capacitance, losses, response and figures of merit. Every number updates as you type.</T>
        </p>
      </div>
      <p className="text-right text-xs leading-normal text-mute max-[860px]:text-left">
        <span className="font-semibold text-ink">Leandro Cargnelutti</span> · <a className={link} href="mailto:leandrocarg92pr@gmail.com">leandrocarg92pr@gmail.com</a>
        <br />
        <T>© 2026 · free for non-commercial use, no derivatives</T> ·{" "}
        <a className={link} href="https://creativecommons.org/licenses/by-nc-nd/4.0/" target="_blank" rel="noopener license">CC BY-NC-ND 4.0</a> ·{" "}
        <button type="button" className={link} aria-haspopup="dialog" onClick={() => setAbout(true)}><T>About</T></button>
      </p>
      <DesignToggles />
      <AboutDialog open={about} onOpenChange={setAbout} />
    </header>
  );
}
