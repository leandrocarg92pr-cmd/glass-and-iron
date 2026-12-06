// @vitest-environment node
// Golden-master baseline: the legacy JS engines' outputs, captured once, are what every implementation must reproduce.
//   pnpm test:baseline        check every implementation in impls.ts against fixtures/
//   pnpm baseline:capture     rerun the legacy engines and rewrite fixtures/ (only when the legacy code changes)
import { describe, expect, test } from "vitest";
import { cases } from "./cases";
import { diff, formatMismatches, tolerance } from "./compare";
import { readFixtures, readMeta, writeFixtures, writeMeta, type Group } from "./fixtures";
import { impls } from "./impls";
import { legacySourceHash, loadLegacy } from "./legacy";
import { normalize } from "./normalize";

const CAPTURE = process.env.UPDATE_BASELINE === "1";

if (CAPTURE) {
  test("capture the legacy baseline", () => {
    const E = loadLegacy();
    const groups: Record<string, Group> = {};
    for (const c of cases) (groups[c.group] ??= {})[c.id] = normalize(c.run(E));
    // the capture is only trusted if a second, fresh run gives the same data
    const again = loadLegacy();
    for (const c of cases) expect(diff(normalize(c.run(again)), groups[c.group][c.id]), c.id).toEqual([]);
    writeFixtures(groups);
    writeMeta({ legacySha256: legacySourceHash(), capturedOn: `${process.platform} ${process.arch}`, node: process.version });
  }, 600_000);
} else {
  const fixtures = readFixtures();

  test("fixtures were captured from the current legacy sources", () => {
    const meta = readMeta();
    if (meta?.legacySha256 !== legacySourceHash())
      expect.fail("legacy engine changed since the baseline was captured: run pnpm baseline:capture");
  });

  test("every case has a baseline and every baseline has a case", () => {
    const want = new Set(cases.map((c) => `${c.group}/${c.id}`));
    const have = new Set(Object.entries(fixtures).flatMap(([g, e]) => Object.keys(e).map((id) => `${g}/${id}`)));
    expect([...want].filter((k) => !have.has(k)), "cases without a baseline: run pnpm baseline:capture").toEqual([]);
    expect([...have].filter((k) => !want.has(k)), "baselines without a case").toEqual([]);
  });

  for (const impl of impls)
    describe(impl.name, () => {
      for (const c of cases)
        test(`${c.group} › ${c.id}`, () => {
          const expected = fixtures[c.group]?.[c.id];
          if (expected === undefined) return; // reported by the coverage test above
          const ms = diff(normalize(c.run(impl.engines)), expected, tolerance(c.tol));
          if (ms.length) expect.fail(`${ms.length}${ms.length >= 25 ? "+" : ""} differences from the baseline:\n${formatMismatches(ms)}`);
        });
    });
}
