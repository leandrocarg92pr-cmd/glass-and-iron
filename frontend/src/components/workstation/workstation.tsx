"use client";
// The workstation page (legacy shell.html): header, readout, section nav, then Design criteria, Core and windings
// and Analysis. First pass of the port; the tube-stage tabs, core drawing, optimization, sessions and SPICE come later.
import { useLayoutEffect, useState } from "react";
import { translate } from "@/lib/i18n";
import { useComputed, useOutcome, useSession } from "@/lib/store/session";
import { DiagnosticsCard, FrequencyCards, HierarchyCard, MagneticsCards, ParasiticsCards, WindingsTableCard, WindingWindowCard } from "./cards";
import { BuildInputs, SpecInputs } from "./inputs/design-inputs";
import { Footer } from "./layout/footer";
import { Header } from "./layout/header";
import { Readout } from "./layout/readout";
import { CardGroup, Section } from "./layout/section";
import { SectionNav } from "./layout/section-nav";
import { SettingsDialog } from "./layout/settings-dialog";
import { useT } from "./text";

/** Apply the theme and language to <html> (legacy applyDisplay). Layout effects: they run before the charts' effects
 *  redraw, so the canvas resolves the new theme's colours. */
function useDisplay() {
  const theme = useSession((s) => s.settings.theme), lang = useSession((s) => s.settings.lang);
  useLayoutEffect(() => {
    const html = document.documentElement, mq = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "auto" && mq.matches);
      html.dataset.theme = dark ? "dark" : "light";
      html.classList.toggle("dark", dark);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    document.title = translate(lang, "Glass & Iron");
  }, [lang]);
}

/** A fatal message, the repaired-data notice and the engine warnings, under the specification. */
function Warnings() {
  const t = useT(), out = useOutcome(), healed = useSession((s) => s.healed);
  if (out && out.fatal !== null) return <p role="alert" className="rounded-md border-l-[3px] border-acc bg-warnbg px-3.5 py-2.5 font-semibold text-acct">{t(out.fatal)}</p>;
  const list = [
    ...(healed.length ? [`${t("Some saved settings were missing and were filled with the default values:")} ${healed.slice(0, 12).join(", ")}${healed.length > 12 ? " …" : ""}`] : []),
    ...(out?.r.warn.map(t) ?? []),
  ];
  if (!list.length) return null;
  return (
    <ul className="m-0 list-disc rounded-md border-l-[3px] border-acc bg-warnbg py-2.5 pr-3.5 pl-[30px]">
      {list.map((w, i) => <li key={i}>{w}</li>)}
    </ul>
  );
}

export default function Workstation() {
  useDisplay();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { S, proj, out } = useComputed();
  const ok = out && out.fatal === null ? out : null;
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-[15px] leading-normal text-ink">
      <Header />
      <Readout />
      <SectionNav onSettings={() => setSettingsOpen(true)} />
      <main className="flex-1">
        <Section id="design" step={1} title="Design criteria" lead="What the transformer has to do. The tube's operating point sets load, power and source resistance; the targets set turns, flux and bandwidth.">
          <div className="grid gap-3.5">
            <SpecInputs />
            <Warnings />
            {ok && (
              <>
                <HierarchyCard S={S} out={ok} proj={proj} />
                <DiagnosticsCard diag={ok.diag} />
              </>
            )}
          </div>
        </Section>
        <Section id="construction" step={2} title="Core and windings" lead="How it is built: core size and stack, material, bobbin, winding order and wire.">
          <div className="grid grid-cols-[minmax(0,460px)_minmax(0,1fr)] items-start gap-6 max-[980px]:grid-cols-1">
            <BuildInputs />
            <div className="grid content-start gap-3.5">
              {ok && (
                <>
                  <WindingWindowCard S={S} out={ok} />
                  <WindingsTableCard S={S} out={ok} />
                </>
              )}
            </div>
          </div>
        </Section>
        <Section id="analysis" step={3} title="Analysis" lead="What the design does: response and distortion, the magnetic circuit, parasitics, losses and heat.">
          {ok && (
            <>
              <CardGroup id="sub-freq" title={ok.r.isOPT ? "Frequency response and distortion" : "Regulation"}><FrequencyCards S={S} out={ok} /></CardGroup>
              <CardGroup id="sub-mag" title="Magnetics"><MagneticsCards S={S} out={ok} /></CardGroup>
              <CardGroup id="sub-par" title="Parasitics, losses and heat"><ParasiticsCards S={S} out={ok} /></CardGroup>
            </>
          )}
        </Section>
      </main>
      <Footer />
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}
