"use client";
// The windings table and build order (legacy wRow and the windings box of renderInputs).
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Design, Winding } from "@/lib/domain";
import { getStore, useOutcome } from "@/lib/store/session";
import { NumInput } from "../primitives/num-input";
import { CheckField, Hint } from "../primitives/panels";
import { subsPlain, T, useT } from "../text";

const splitBuild = (b: string) => b.split(/[\s,;/]+/).filter(Boolean);
const HEAD = ["Id", "Role", "Spec", "Value", "Wire mm", "Strands", "∥", "Pol", "I ac", "I dc", ""] as const;
/** The column each per-winding control sits in, for its accessible name. */
const COL = { role: "Role", spec: "Spec", pol: "Pol", share: "Value", val: "Value", d: "Wire mm", st: "Strands", I: "I ac", Idc: "I dc" } as const;

/** Change one winding; renaming also renames it in the build order, a new role resets its spec. */
function setWinding<K extends keyof Winding>(i: number, f: K, v: Winding[K], now = false) {
  getStore().edit((s) => {
    const w = s.W[i];
    if (f === "id") {
      const id = String(v).trim().replace(/[\s,;/]/g, "");
      if (!id) return;
      s.build = splitBuild(s.build).map((x) => (x === w.id ? id : x)).join(", ");
      w.id = id;
      return;
    }
    w[f] = v;
    if (f === "role") {
      if (v === "pri") Object.assign(w, { spec: "share", share: 1, pol: 1 });
      else if (v === "out") Object.assign(w, { spec: s.app === "OPT" ? "Z" : "V", val: s.app === "OPT" ? 8 : 100, pol: -1 });
      else Object.assign(w, { spec: "ratio", val: 0.1, pol: -1 });
    }
  }, now);
}

const addWinding = () => getStore().edit((s) => {
  let n = 1;
  while (s.W.some((w) => w.id === "A" + n)) n++;
  const id = "A" + n;
  s.W.push({ id, role: "aux", spec: "ratio", val: 0.1, d: 0.3, st: 1, par: false, pol: -1, I: "", Idc: "" });
  s.build = s.build + ", " + id;
}, true);

const removeWinding = (i: number) => getStore().edit((s) => {
  if (s.W.length < 2) return;
  const id = s.W[i].id;
  s.W.splice(i, 1);
  s.build = splitBuild(s.build).filter((x) => x !== id).join(", ");
}, true);

function WindingRow({ w, i, wireAuto, autoD }: { w: Winding; i: number; wireAuto: boolean; autoD: number | undefined }) {
  const t = useT(), name = (col: string) => `${w.id}: ${t(col)}`;
  const select = <K extends "role" | "spec" | "pol">(f: K, opts: readonly [string, string][]) => (
    <NativeSelect size="sm" aria-label={name(COL[f])} value={String(w[f])} className="min-w-[82px]"
      onChange={(e) => setWinding(i, f, (f === "pol" ? +e.target.value : e.target.value) as Winding[K], true)}>
      {opts.map(([a, b]) => <NativeSelectOption key={a} value={a}>{subsPlain(t(b))}</NativeSelectOption>)}
    </NativeSelect>
  );
  const num = (f: "share" | "val" | "d" | "st" | "I" | "Idc", blank = false) => (
    <NumInput label={name(COL[f])} value={w[f]} blank={blank} className="h-9 w-16 text-sm" onValue={(v) => setWinding(i, f, v as never)} />
  );
  const pri = w.role === "pri", td = "p-[3px]";
  return (
    <tr>
      <td className={td}><Input aria-label={name("Id")} className="h-9 w-14 text-sm" defaultValue={w.id} onBlur={(e) => e.target.value !== w.id && setWinding(i, "id", e.target.value, true)} /></td>
      <td className={td}>{select("role", [["pri", "Primary"], ["out", "Output"], ["aux", "Aux"]])}</td>
      <td className={td}>{pri ? <span className="text-[13px] text-mute"><T>share</T></span> : select("spec", [["Z", "Z (Ω)"], ["V", "V rms"], ["ratio", "× N_p"], ["N", "turns"]])}</td>
      <td className={td}>{pri ? num("share") : num("val")}</td>
      <td className={td}>{wireAuto ? <Input disabled readOnly title={t("From the current density")} aria-label={name("Wire mm")} className="h-9 w-16 text-sm" value={autoD ?? "auto"} /> : num("d")}</td>
      <td className={td}>{num("st")}</td>
      <td className={td}><Checkbox aria-label={name("Sections in parallel")} checked={w.par} onCheckedChange={(c) => setWinding(i, "par", c, true)} /></td>
      <td className={td}>{pri ? <span className="text-[13px] text-mute"><T>aid</T></span> : select("pol", [["-1", "load"], ["1", "aid"]])}</td>
      <td className={td}>{num("I", true)}</td>
      <td className={td}>{num("Idc", true)}</td>
      <td className={td}><Button variant="outline" size="icon" aria-label={name("Remove winding")} onClick={() => removeWinding(i)}>×</Button></td>
    </tr>
  );
}

export function WindingsEditor({ S }: { S: Design }) {
  const t = useT(), st = getStore(), r = useOutcome()?.r;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3.5 pb-2">
        <CheckField label="Wire size from current density" checked={S.el.wireAuto} onChange={(c) => st.edit((s) => { s.el.wireAuto = c; }, true)} />
        {S.el.wireAuto ? (
          <label className="flex items-center gap-1.5 text-[13px] text-mute">
            <T>J (A/mm²)</T>
            <NumInput label={t("J (A/mm²)")} value={S.el.J} className="w-20" onValue={(v) => v !== "" && st.edit((s) => { s.el.J = v; })} />
          </label>
        ) : (
          <span className="text-[13px] text-mute"><T>Type each wire diameter in the Wire mm column.</T></span>
        )}
      </div>
      <div className="overflow-x-auto px-2.5">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>{HEAD.map((h, i) => <th key={i} scope="col" className="px-[3px] py-1 text-left font-medium whitespace-nowrap text-mute">{h && t(h)}</th>)}</tr>
          </thead>
          <tbody>
            {S.W.map((w, i) => <WindingRow key={`${i}:${w.id}`} w={w} i={i} wireAuto={S.el.wireAuto} autoD={r?.W[i]?.d} />)}
          </tbody>
        </table>
      </div>
      <label className="mt-2 flex flex-col gap-[3px] px-3.5 pb-2 text-[13px] text-mute">
        <T>Build order, core outward (repeat an id to split it into sections)</T>
        <Input key={S.build} className="num h-10 bg-bg text-base" defaultValue={S.build} autoComplete="off"
          onBlur={(e) => e.target.value !== S.build && st.edit((s) => { s.build = e.target.value; }, true)} />
      </label>
      <div className="px-3.5 pb-3.5"><Button variant="outline" onClick={addWinding}><T>Add winding</T></Button></div>
      <Hint>{"Primary windings are in series and split the turns by share (two halves for push-pull, extra parts for screen taps). Blank I ac / I dc means automatic. ∥ connects a winding's sections in parallel. Pol \"aid\" carries current with the primary (cathode feedback); \"load\" delivers it."}</Hint>
    </>
  );
}
