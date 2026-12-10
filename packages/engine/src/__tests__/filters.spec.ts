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
    "claim-2,actor-1,Second café.,,\n" +
    "claim-3,actor-2,The HARBOUR closes.,,\n",
};

async function run(params: Query["params"]) {
  const engine = await createEngine(hostOf(FILES));
  return engine.runAny({ tool: "claims_list", params });
}

async function select(params: Query["params"]): Promise<string[]> {
  const response = await run(params);
  if (!isResultOf(response, "claims_list")) throw new Error("Expected a claims_list result.");
  return response.result.claims.map((claim) => claim.id);
}

describe("filters", () => {
  it("selects the claims whose text has a substring, case-insensitive", async () => {
    expect(await select({ q: "Harbour" })).toEqual(["claim-1", "claim-3"]);
    expect(await select({ q: '"bour cl"' })).toEqual(["claim-3"]);
    expect(await select({ q: "ferry" })).toEqual([]);
  });

  it("ignores accents, and case even in quotes", async () => {
    expect(await select({ q: "cafe" })).toEqual(["claim-2"]);
    expect(await select({ q: "CAFÉ" })).toEqual(["claim-2"]);
    expect(await select({ q: '"Second Café"' })).toEqual(["claim-2"]);
  });

  it("combines terms with AND, OR, NOT and parentheses", async () => {
    expect(await select({ q: "harbour opens" })).toEqual(["claim-1"]);
    expect(await select({ q: "opens OR closes" })).toEqual(["claim-1", "claim-3"]);
    expect(await select({ q: "harbour NOT opens" })).toEqual(["claim-3"]);
    expect(await select({ q: "harbour -opens" })).toEqual(["claim-3"]);
    expect(await select({ q: "(opens OR cafe) AND second" })).toEqual(["claim-2"]);
  });

  it("searches the name of actors, alone or with the text", async () => {
    expect(await select({ q: "actor:bob" })).toEqual(["claim-3"]);
    expect(await select({ q: "ACTOR:Alice" })).toEqual(["claim-1", "claim-2"]);
    expect(await select({ q: "text:bob" })).toEqual([]);
    expect(await select({ q: "bob" })).toEqual(["claim-3"]);
  });

  it("supports wildcards and regexes, case-insensitive", async () => {
    expect(await select({ q: "harb*r" })).toEqual(["claim-1", "claim-3"]);
    expect(await select({ q: "/HARB.UR (op|cl)/" })).toEqual(["claim-1", "claim-3"]);
  });

  it("reads true, null and numbers as words", async () => {
    const engine = await createEngine(
      hostOf({ ...FILES, "data/claims.csv": "id,actor,text,from,to\nclaim-1,actor-1,True in 2020.,,\n" }),
    );
    for (const q of ["true", "2020", "null OR true"]) {
      expect(await engine.runAny({ tool: "claims_list", params: { q } })).toMatchObject({ selection: ["claim-1"] });
    }
  });

  it("selects the claims of actors, by exact id", async () => {
    expect(await select({ actor: ["actor-2"] })).toEqual(["claim-3"]);
    expect(await select({ actor: ["actor-2", "actor-1"] })).toEqual(["claim-1", "claim-2", "claim-3"]);
    expect(await select({ actor: ["actor"] })).toEqual([]);
  });

  it("trims the search, lowercases its terms and removes their accents", async () => {
    const { query } = await run({ q: '  The Harbour AND "Café" ACTOR:Bob ' });
    expect(query.params).toMatchObject({ q: 'the harbour AND "cafe" actor:bob' });
  });

  it("leaves an empty search out of the query, and does not filter on it", async () => {
    const response = await run({ q: "  " });
    expect(response.query.params).not.toHaveProperty("q");
    expect(response).toMatchObject({ ok: true, selection: ["claim-1", "claim-2", "claim-3"] });
    expect(encodeLink({ query: response.query })).not.toContain("q=");
  });

  it("refuses invalid searches, and says why", async () => {
    const errors = {
      "harbour AND": '"q": Invalid query',
      "it's": 'Quote terms with punctuation, such as "it\'s"',
      "name:alice": 'Unknown field "name", fields are text, actor',
      "text:>5": 'Unsupported operator ":>"',
      "/(/": "Invalid regular expression",
    };
    for (const [q, error] of Object.entries(errors)) {
      const response = await run({ q });
      expect(!response.ok && response.error).toContain(error);
    }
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
    const page = await engine.run({ tool: "claims_list", params: { cluster: [0, 1], limit: 1 } });
    const map = await engine.run({ tool: "claims_map", params: { cluster: [0, 1], viewport: "5,5,11" } });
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
      { q: '"The harbour, & more"' },
      { q: "(Harbour OR café) -actor:bob /op.n/ harb*" },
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
  return engine.runAny({ tool: "claims_list", params });
}

async function selectDated(params: Query["params"]): Promise<string[]> {
  const response = await runDated(params);
  if (!isResultOf(response, "claims_list")) throw new Error("Expected a claims_list result.");
  return response.result.claims.map((claim) => claim.id);
}

describe("date filters", () => {
  it("selects the claims whose dates overlap the period, bounds included", async () => {
    expect(await selectDated({ from: "2020-01-10" })).toEqual(["claim-3", "claim-1"]);
    expect(await selectDated({ from: "2020-01-11" })).toEqual(["claim-3"]);
    expect(await selectDated({ to: "2020-01-01" })).toEqual(["claim-1"]);
    expect(await selectDated({ to: "2019-12-31" })).toEqual([]);
    expect(await selectDated({ from: "2020-01-05", to: "2020-01-06" })).toEqual(["claim-1"]);
  });

  it("never selects claims without dates", async () => {
    expect(await selectDated({ from: "1900-01-01" })).toEqual(["claim-3", "claim-1"]);
    expect(await selectDated({ to: "2100-01-01" })).toEqual(["claim-3", "claim-1"]);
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
