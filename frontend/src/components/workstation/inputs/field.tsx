"use client";
// One input field from the field lists in lib/domain/fields.ts (legacy fieldHTML + onField).
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { MATERIALS, type Design } from "@/lib/domain";
import { fx } from "@/lib/view/format";
import { getP, setMaterial, setP, type Field } from "@/lib/domain/fields";
import { getStore } from "@/lib/store/session";
import { CheckField, FieldLabel } from "../primitives/panels";
import { NumInput } from "../primitives/num-input";
import { subsPlain, T, useSubs, useT } from "../text";

/** A select that turns numeric option values back into numbers (legacy onField). */
const parseOption = (v: string): string | number => (/^-?\d+(\.\d+)?$/.test(v) ? +v : v);

export function MaterialSelect({ S, label, full }: { S: Design; label: string; full?: boolean }) {
  const t = useT();
  return (
    <FieldLabel label={label} full={full}>
      <NativeSelect className="w-full" aria-label={t(label)} value={S.matKey} onChange={(e) => getStore().edit((s) => setMaterial(s, e.target.value), true)}>
        {Object.entries(MATERIALS).map(([k, m]) => <NativeSelectOption key={k} value={k}>{t(m.name)}</NativeSelectOption>)}
        <NativeSelectOption value="custom">{t("Custom (edited)")}</NativeSelectOption>
      </NativeSelect>
    </FieldLabel>
  );
}

/** The speaker load: the impedance of the first output winding. */
function SpeakerLoad({ S }: { S: Design }) {
  const t = useT(), w = S.W.find((x) => x.role === "out");
  if (!w) return null;
  const v = w.spec === "Z" ? +w.val : null, opts = [2, 4, 8, 16];
  if (v && !opts.includes(v)) opts.push(v);
  const set = (z: number) => getStore().edit((s) => {
    const o = s.W.find((x) => x.role === "out")!;
    o.spec = "Z";
    o.val = z;
  }, true);
  return (
    <FieldLabel label="Speaker load (Ω), winding" extra={` ${w.id}`}>
      <NativeSelect className="w-full" aria-label={t("Speaker load")} value={v ? String(v) : ""} onChange={(e) => +e.target.value > 0 && set(+e.target.value)}>
        {!v && <NativeSelectOption value="">{t("set by turns or voltage")}</NativeSelectOption>}
        {opts.sort((p, q) => p - q).map((o) => <NativeSelectOption key={o} value={String(o)}>{o} Ω</NativeSelectOption>)}
      </NativeSelect>
    </FieldLabel>
  );
}

export function FieldView({ f, S }: { f: Field; S: Design }) {
  const t = useT(), subs = useSubs(), st = getStore();
  switch (f.kind) {
    case "group":
      return <h4 className="col-span-full mt-2.5 border-b border-rule pb-[3px] text-[11.5px] font-semibold tracking-[.07em] text-mute uppercase first:mt-0"><T>{f.title}</T></h4>;
    case "material":
      return <MaterialSelect S={S} label={f.label} />;
    case "outZ":
      return <SpeakerLoad S={S} />;
    case "chk":
      return <CheckField className="col-span-full text-ink" label={f.label} checked={!!getP(S, f.path)} onChange={(c) => st.edit((s) => setP(s, f.path, c), true)} />;
    case "sel":
      return (
        <FieldLabel label={f.label}>
          <NativeSelect className="w-full" aria-label={t(f.label)} value={String(getP(S, f.path))} disabled={f.ro}
            onChange={(e) => st.edit((s) => setP(s, f.path, parseOption(e.target.value)), true)}>
            {f.opts.map(([a, b]) => <NativeSelectOption key={String(a)} value={String(a)}>{subsPlain(t(b), subs)}</NativeSelectOption>)}
          </NativeSelect>
        </FieldLabel>
      );
    case "num": {
      const v = getP(S, f.path) as number | "" | undefined;
      const shown = v === "" || v == null ? "" : f.sc ? +(v / f.sc).toPrecision(6) : v;
      const tesla = f.unit && <span className="num ml-1">= {fx(f.unit.id === "Bac" ? S.el.Bac : S.el.Bmax, 2)} T</span>;
      return (
        <FieldLabel label={f.label} extra={tesla}>
          <NumInput label={t(f.label)} value={shown} disabled={f.ro} blank={f.blank}
            onValue={(x) => st.edit((s) => {
              setP(s, f.path, x === "" ? "" : f.sc ? x * f.sc : x);
              if (f.path.startsWith("mat.")) s.matKey = "custom";
            })} />
        </FieldLabel>
      );
    }
  }
}

/** A field list as a grid. Keys follow the field's path, so a box keeps its focus when the list changes. */
export function FieldList({ list, S }: { list: readonly Field[]; S: Design }) {
  return <>{list.map((f, i) => <FieldView key={f.kind === "group" ? `g:${f.title}` : "path" in f ? f.path : `${f.kind}:${i}`} f={f} S={S} />)}</>;
}
