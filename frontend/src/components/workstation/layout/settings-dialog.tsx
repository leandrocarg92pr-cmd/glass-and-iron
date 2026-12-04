"use client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getStore, useSession, type Settings } from "@/lib/store/session";
import { CheckField } from "../primitives/panels";
import { Seg } from "../primitives/seg";
import { T } from "../text";

type Flag = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
const FLAGS: readonly [Flag, string][] = [
  ["readout", "Show the readout strip under the header"],
  ["notes", "Show the explanatory notes under each card"],
  ["subs", "Subscripts"],
  ["bootLast", "Open the last session at start"],
];

/** Display settings (first pass: language, theme and the display switches). */
export function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const set = useSession((s) => s.settings), st = getStore();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle><T>Settings</T></DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-mute"><T>Language</T></span>
            <Seg label="Language" value={set.lang} onChange={(v) => st.setSetting("lang", v)} items={[["en", "English"], ["es", "Español"]]} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-mute"><T>Theme</T></span>
            <Seg label="Theme" value={set.theme} onChange={(v) => st.setSetting("theme", v)} items={[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]]} />
          </div>
          {FLAGS.map(([k, label]) => (
            <CheckField key={k} label={label} checked={set[k]} onChange={(c) => st.setSetting(k, c)} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
