import { describe, expect, it } from "vitest";

import { type Query, decodeLink, encodeLink } from "@corpus-query-tool/engine-api";

import { createEngine, isResultOf } from "../index";
import { MAP_FILES, hostOf } from "./utils";

// claim-1 is in A1, B1 and cluster 0, claim-2 in A1, B2 and no cluster, claim-3
// in A2, B3 and cluster 1.
const FILES = {
  ...MAP_FILES,
  "data/actors.csv": "id,name,kind\nactor-1,Alice,person\nactor-2,Bob Inc.,organisation\n",
  "data/claims.csv":
    "id,actor,text,from,to\n" +
    "claim-1,actor-1,The harbour opens.,,\n" +
    "claim-2,actor-1,Second.,,\n" +
    "claim-3,actor-2,The HARBOUR closes.,,\n",
};

async function run(params: Query["params"]) {
  const engine = await createEngine(hostOf(FILES));
  return engine.runAny({ tool: "search_claims", params });
}

async function select(params: Query["params"]): Promise<string[]> {
  const response = await run(params);
  if (!isResultOf(response, "search_claims")) throw new Error("Expected a search_claims result.");
  return response.result.claims.map((claim) => claim.id);
}

describe("filters", () => {
  it("selects the claims whose text has a substring, case-insensitive", async () => {
    expect(await select({ text: "Harbour" })).toEqual(["claim-1", "claim-3"]);
    expect(await select({ text: "bour cl" })).toEqual(["claim-3"]);
    expect(await select({ text: "ferry" })).toEqual([]);
  });

  it("selects the claims of actors, by exact id", async () => {
    expect(await select({ actor: ["actor-2"] })).toEqual(["claim-3"]);
    expect(await select({ actor: ["actor-2", "actor-1"] })).toEqual(["claim-1", "claim-2", "claim-3"]);
    expect(await select({ actor: ["actor"] })).toEqual([]);
  });

  it("trims and lowercases the text filter", async () => {
    const { query } = await run({ text: "  The Harbour " });
    expect(query.params).toMatchObject({ text: "the harbour" });
  });

  it("leaves an empty text filter out of the query, and does not filter on it", async () => {
    const response = await run({ text: "  " });
    expect(response.query.params).not.toHaveProperty("text");
    expect(response).toMatchObject({ ok: true, selection: ["claim-1", "claim-2", "claim-3"] });
    expect(encodeLink({ query: response.query })).not.toContain("text");
  });

  it("selects the claims of zones, of any level", async () => {
    expect(await select({ zone: ["A1"] })).toEqual(["claim-1", "claim-2"]);
    expect(await select({ zone: ["B2", "A2"] })).toEqual(["claim-2", "claim-3"]);
  });

  it("selects the claims of clusters, or of no cluster", async () => {
    expect(await select({ cluster: [0, 1] })).toEqual(["claim-1", "claim-3"]);
    expect(await select({ cluster: [-1] })).toEqual(["claim-2"]);
    expect(await select({ cluster: [99] })).toEqual([]);
  });

  it("combines filters with AND", async () => {
    expect(await select({ zone: ["A1"], cluster: [0, 1] })).toEqual(["claim-1"]);
  });

  it("does not filter on empty lists", async () => {
    expect(await select({ actor: [], zone: [], cluster: [] })).toEqual(["claim-1", "claim-2", "claim-3"]);
  });

  it("returns the ids of all selected claims, whatever the tool and its params show of them", async () => {
    const engine = await createEngine(hostOf(FILES));
    const page = await engine.run({ tool: "search_claims", params: { cluster: [0, 1], limit: 1 } });
    const map = await engine.run({ tool: "map_claims", params: { cluster: [0, 1], viewport: "5,5,11" } });
    expect(page).toMatchObject({ ok: true, selection: ["claim-1", "claim-3"] });
    expect(map).toMatchObject({ ok: true, selection: ["claim-1", "claim-3"] });
  });

  it("sorts lists and removes duplicates", async () => {
    const { query } = await run({
      actor: ["actor-2", "actor-1", "actor-2"],
      zone: ["B2", "A1", "B2"],
      cluster: ["10", 2, "2", -1],
    });
    expect(query.params).toMatchObject({
      actor: ["actor-1", "actor-2"],
      zone: ["A1", "B2"],
      cluster: [-1, 2, 10],
    });
  });

  it("gives the same query back from its link", async () => {
    const queries: Query["params"][] = [
      {},
      { zone: ["A1"], cluster: [0] },
      { zone: ["A1", "B2"], cluster: [0, 1] },
      { text: "The harbour, & more" },
      { actor: ["actor-1"] },
      { actor: ["actor-1", "actor-2"] },
    ];
    for (const params of queries) {
      const { query } = await run(params);
      const link = decodeLink(encodeLink({ query }));
      expect((await run(link!.query.params)).query).toEqual(query);
    }
  });

  it("refuses unknown zones, and names them", async () => {
    const response = await run({ zone: ["A1", "Z9"] });
    expect(response).toMatchObject({ ok: false, query: { params: { zone: ["A1", "Z9"] } } });
    expect(!response.ok && response.error).toContain('"zone": Unknown zones: Z9.');
  });

  it("refuses clusters that are not integers", async () => {
    const response = await run({ cluster: ["abc"] });
    expect(!response.ok && response.error).toContain('"cluster');
  });
});

// claim-1 spans from 2020-01-01 to 2020-01-10, claim-2 has no dates, claim-3 is
// on 2020-02-01.
const DATED_FILES = {
  ...FILES,
  "data/claims.csv":
    "id,actor,text,from,to\n" +
    "claim-1,actor-1,First.,2020-01-01,2020-01-10\n" +
    "claim-2,actor-1,Second.,,\n" +
    "claim-3,actor-1,Third.,2020-02-01,2020-02-01\n",
};

async function runDated(params: Query["params"]) {
  const engine = await createEngine(hostOf(DATED_FILES));
  return engine.runAny({ tool: "search_claims", params });
}

async function selectDated(params: Query["params"]): Promise<string[]> {
  const response = await runDated(params);
  if (!isResultOf(response, "search_claims")) throw new Error("Expected a search_claims result.");
  return response.result.claims.map((claim) => claim.id);
}

describe("date filters", () => {
  it("selects the claims whose dates overlap the period, bounds included", async () => {
    expect(await selectDated({ from: "2020-01-10" })).toEqual(["claim-1", "claim-3"]);
    expect(await selectDated({ from: "2020-01-11" })).toEqual(["claim-3"]);
    expect(await selectDated({ to: "2020-01-01" })).toEqual(["claim-1"]);
    expect(await selectDated({ to: "2019-12-31" })).toEqual([]);
    expect(await selectDated({ from: "2020-01-05", to: "2020-01-06" })).toEqual(["claim-1"]);
  });

  it("never selects claims without dates", async () => {
    expect(await selectDated({ from: "1900-01-01" })).toEqual(["claim-1", "claim-3"]);
    expect(await selectDated({ to: "2100-01-01" })).toEqual(["claim-1", "claim-3"]);
  });

  it("leaves dates that are not given out of the query", async () => {
    const { query } = await runDated({ from: "2020-01-01" });
    expect(query.params).toHaveProperty("from", "2020-01-01");
    expect(query.params).not.toHaveProperty("to");
  });

  it("gives the same query back from its link", async () => {
    const { query } = await runDated({ from: "2020-01-01", to: "2020-01-31" });
    const link = decodeLink(encodeLink({ query }));
    expect((await runDated(link!.query.params)).query).toEqual(query);
  });

  it("refuses dates that are not YYYY-MM-DD, or do not exist", async () => {
    for (const date of ["2020-1-1", "01/01/2020", "2020-02-30", ""]) {
      const response = await runDated({ from: date });
      expect(!response.ok && response.error).toContain('"from"');
    }
  });

  it("does not exist in a corpus without dates", async () => {
    const response = await run({ from: "2020-01-01" });
    expect(!response.ok && response.error).toContain('"from"');

    const undated = await createEngine(hostOf(FILES));
    const dated = await createEngine(hostOf(DATED_FILES));
    for (const { inputSchema } of undated.describe()) {
      expect(inputSchema.properties).not.toHaveProperty("from");
      expect(inputSchema.properties).not.toHaveProperty("to");
    }
    for (const { inputSchema } of dated.describe()) {
      expect(inputSchema.properties).toHaveProperty("from");
      expect(inputSchema.properties).toHaveProperty("to");
    }
  });
});
