import { describe, expect, it } from "vitest";
import { CLASSICS, keyOf } from "@/lib/domain";
import { createPipeline } from "@/lib/domain/pipeline";

describe("pipeline", () => {
  it.each(Object.keys(CLASSICS))("classic %s shows only blue, green and info", (id) => {
    const c = CLASSICS[id], key = keyOf(c.app, c.topo, c.core);
    const sess = { stores: { [key]: c.make() }, key, proj: { topo: c.topo, cores: { OPT: c.core, PT: c.core } } };
    const out = createPipeline().compute(sess);
    expect(out.fatal).toBeNull();
    const bad = out.diag!.filter((d) => !["blue", "green", "info"].includes(d.lvl)).map((d) => `${d.lvl} ${d.name} ${d.val}`);
    expect(bad).toEqual([]);
  });

  it("6v6pp links the tube stage into the transformer", () => {
    const c = CLASSICS["6v6pp"], key = keyOf(c.app, c.topo, c.core);
    const sess = { stores: { [key]: c.make() }, key, proj: { topo: c.topo, cores: { OPT: c.core, PT: "EI" as const } } };
    const pipe = createPipeline();
    pipe.compute(sess);
    expect(pipe.tubeRes.P1max).toBeCloseTo(14.64, 1);
    expect(sess.stores[key].el.Raa).toBe(Math.round(pipe.tubeRes.P.Raa));
  });
});
