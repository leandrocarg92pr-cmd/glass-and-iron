"use client";
// The input panels of the Design criteria and Core and windings sections (legacy renderInputs).
import { Button } from "@/components/ui/button";
import { fCore, fElectrical, fHyst, fIns, fMat } from "@/lib/domain/fields";
import { getStore, useDesign } from "@/lib/store/session";
import { FieldGrid, Hint, InputPanel } from "../primitives/panels";
import { T } from "../text";
import { FieldList, MaterialSelect } from "./field";
import { WindingsEditor } from "./windings-editor";

export function SpecInputs() {
  const { S, proj } = useDesign();
  const linked = S.app === "OPT" && !!S.tube?.on && !!S.tube.link;
  return (
    <InputPanel title={S.app === "OPT" ? "Specification and material: output transformer" : "Specification and material: power transformer"}>
      <FieldGrid wide><FieldList list={fElectrical(S, proj)} S={S} /></FieldGrid>
      {linked && <Hint>Greyed values come from the tube stage above.</Hint>}
    </InputPanel>
  );
}

export function BuildInputs() {
  const { S } = useDesign();
  return (
    <div>
      <InputPanel title="Core"><FieldGrid><FieldList list={fCore(S)} S={S} /></FieldGrid></InputPanel>
      <InputPanel title="Core material" defaultOpen={false}>
        <FieldGrid>
          <MaterialSelect S={S} label="Preset" full />
          <FieldList list={[...fMat(), ...fHyst(S)]} S={S} />
        </FieldGrid>
        <Hint>Presets are approximate; fit J_s, μ and the loss constants to your datasheet. Check the B–H plot. With k = 0 the pinning is set so the loop energy matches k_h at the reference flux, then follows Steinmetz at medium flux and B³ (Rayleigh) below B_R.</Hint>
      </InputPanel>
      <InputPanel title="Wire, insulation and temperature" defaultOpen={false}><FieldGrid><FieldList list={fIns(S)} S={S} /></FieldGrid></InputPanel>
      <InputPanel title="Windings and build order"><WindingsEditor S={S} /></InputPanel>
      <Button variant="outline" onClick={() => getStore().resetCase()}><T>Reset this case</T></Button>
    </div>
  );
}
