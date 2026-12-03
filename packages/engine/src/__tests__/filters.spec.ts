import { describe, expect, it } from "vitest";

import { type Query, decodeLink, encodeLink } from "@corpus-query-tool/engine-api";

import { createEngine, isResultOf } from "../index";
import { MAP_FILES, hostOf } from "./utils";

// claim-1 is in A1, B1 and cluster 0, claim-2 in A1, B2 and no cluster, claim-3
// in A2, B3 and cluster 1.
const FILES = {
  ...MAP_FILES,
  "data/actors.csv": "id,name,kind\nactor-1,Alice,person\n",
  "data/claims.csv":
    "id,actor,text,from,to\nclaim-1,actor-1,First.,,\nclaim-2,actor-1,Second.,,\nclaim-3,actor-1,Third.,,\n",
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
    expect(await select({ zone: [], cluster: [] })).toEqual(["claim-1", "claim-2", "claim-3"]);
  });

  it("returns the ids of all selected claims, whatever the tool and its params show of them", async () => {
    const engine = await createEngine(hostOf(FILES));
    const page = await engine.run({ tool: "search_claims", params: { cluster: [0, 1], limit: 1 } });
    const map = await engine.run({ tool: "map_claims", params: { cluster: [0, 1], viewport: "5,5,11" } });
    expect(page).toMatchObject({ ok: true, selection: ["claim-1", "claim-3"] });
    expect(map).toMatchObject({ ok: true, selection: ["claim-1", "claim-3"] });
  });

  it("sorts lists and removes duplicates", async () => {
    const { query } = await run({ zone: ["B2", "A1", "B2"], cluster: ["10", 2, "2", -1] });
    expect(query.params).toMatchObject({ zone: ["A1", "B2"], cluster: [-1, 2, 10] });
  });

  it("gives the same query back from its link", async () => {
    const queries: Query["params"][] = [{}, { zone: ["A1"], cluster: [0] }, { zone: ["A1", "B2"], cluster: [0, 1] }];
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
