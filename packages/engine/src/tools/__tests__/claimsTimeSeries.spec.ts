import { describe, expect, it } from "vitest";

import type { Query } from "@corpus-query-tool/engine-api";

import { MAP_FILES, hostOf } from "../../__tests__/utils";
import { createEngine, isResultOf } from "../../index";

// claim-1 is made on one day, claim-2 over 14 months, claim-3 has no date.
// Over 391 days, the corpus has too many days, but few enough weeks.
const FILES = {
  ...MAP_FILES,
  "data/actors.csv": "id,name,kind\nactor-1,Alice,person\nactor-2,Bob,\n",
  "data/claims.csv":
    "id,actor,text,from,to\n" +
    "claim-1,actor-1,First.,2009-11-08,2009-11-08\n" +
    "claim-2,actor-2,Second.,2009-11-20,2010-12-03\n" +
    "claim-3,actor-1,Third.,,\n",
};

const MONTHS = [
  "2009-11-01",
  "2009-12-01",
  "2010-01-01",
  "2010-02-01",
  "2010-03-01",
  "2010-04-01",
  "2010-05-01",
  "2010-06-01",
  "2010-07-01",
  "2010-08-01",
  "2010-09-01",
  "2010-10-01",
  "2010-11-01",
  "2010-12-01",
];

async function run(params: Query["params"], files: Record<string, string> = FILES) {
  const engine = await createEngine(hostOf(files));
  return engine.runAny({ tool: "claims_time_series", params });
}

async function result(params: Query["params"]) {
  const response = await run(params);
  if (!isResultOf(response, "claims_time_series")) throw new Error("Expected a claims_time_series result.");
  return response.result;
}

describe("claims_time_series", () => {
  it("returns the canonical query with explicit defaults, and the finest scale with few enough bins", async () => {
    const response = await run({});
    expect(response.ok && response.query).toEqual({
      tool: "claims_time_series",
      params: { actor: [], zone: [], cluster: [], group_by: "cluster", top: 8, scale: "week" },
    });
  });

  it("counts claims per bin, over all bins of the corpus, and in each bin a claim overlaps", async () => {
    expect(await result({ group_by: "actor", scale: "month" })).toEqual({
      total: 3,
      undated: 1,
      bins: MONTHS,
      counts: [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      values: 2,
      series: [
        { value: "actor-1", name: "Alice", claims: 1, counts: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        { value: "actor-2", name: "Bob", claims: 1, counts: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      ],
    });
  });

  it("keeps the bins of the corpus with date filters", async () => {
    const { bins, counts } = await result({ scale: "month", to: "2009-11-10" });
    expect(bins).toEqual(MONTHS);
    expect(counts).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("groups by actor kind, cluster or zones of a level", async () => {
    const values = async (group_by: string) =>
      (await result({ group_by, scale: "year" })).series.map(({ value }) => value);
    expect(await values("actor_kind")).toEqual([null, "person"]);
    expect(await values("cluster")).toEqual([-1, 0]);
    expect(await values("zone_A")).toEqual(["A1"]);
    expect(await values("zone_B")).toEqual(["B1", "B2"]);
  });

  it("returns the top values only", async () => {
    const { values, series } = await result({ group_by: "actor", scale: "year", top: 1 });
    expect(values).toBe(2);
    expect(series.map(({ value }) => value)).toEqual(["actor-1"]);
  });

  it("refuses scales with too many bins and unknown levels", async () => {
    expect(await run({ scale: "day" })).toMatchObject({
      ok: false,
      error:
        '"scale": Must be one of week, month, quarter, year: finer scales give more than 200 periods over the corpus.',
    });
    expect(await run({ group_by: "zone_C" })).toMatchObject({ ok: false });
  });

  it("is not available in a corpus without dates", async () => {
    const files = { ...FILES, "data/claims.csv": "id,actor,text,from,to\nclaim-1,actor-1,First.,,\n" };
    expect(await run({}, files)).toMatchObject({ ok: false, error: expect.stringContaining("Unknown tool") });

    const engine = await createEngine(hostOf(files));
    expect(engine.describe().map(({ name }) => name)).not.toContain("claims_time_series");
  });
});
