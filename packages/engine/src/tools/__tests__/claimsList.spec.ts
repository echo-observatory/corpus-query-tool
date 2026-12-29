import { describe, expect, expectTypeOf, it } from "vitest";

import type { Query } from "@corpus-query-tool/engine-api";

import { MAP_FILES, hostOf } from "../../__tests__/utils";
import { type ToolInput, createEngine, isResultOf } from "../../index";

const FILES = {
  ...MAP_FILES,
  "data/actors.csv": "id,name,kind\nactor-1,Alice,person\n",
  "data/claims.csv":
    "id,actor,text,from,to\n" +
    "claim-1,actor-1,First.,2020-01-01,2020-01-10\n" +
    "claim-2,actor-1,Second.,,\n" +
    "claim-3,actor-1,Third.,2020-02-01,2020-02-01\n",
};

async function run(params: Query["params"]) {
  const engine = await createEngine(hostOf(FILES));
  return engine.runAny({ tool: "claims_list", params });
}

describe("claims_list", () => {
  it("returns the canonical query with explicit defaults, the total and the claims", async () => {
    expect(await run({})).toEqual({
      ok: true,
      query: {
        tool: "claims_list",
        params: { actor: [], zone: [], cluster: [], actor_kind: [], sort: "-date", offset: 0, limit: 20 },
      },
      selection: ["claim-1", "claim-2", "claim-3"],
      result: {
        total: 3,
        claims: [
          {
            id: "claim-3",
            text: "Third.",
            actor: { id: "actor-1", name: "Alice", kind: "person", fields: {} },
            from: "2020-02-01",
            to: "2020-02-01",
            fields: {},
          },
          {
            id: "claim-1",
            text: "First.",
            actor: { id: "actor-1", name: "Alice", kind: "person", fields: {} },
            from: "2020-01-01",
            to: "2020-01-10",
            fields: {},
          },
          {
            id: "claim-2",
            text: "Second.",
            actor: { id: "actor-1", name: "Alice", kind: "person", fields: {} },
            from: null,
            to: null,
            fields: {},
          },
        ],
      },
    });
  });

  it("returns one page, from offset and limit given as numbers or strings", async () => {
    const result = await run({ offset: "1", limit: 1 });
    expect(result.query.params).toMatchObject({ offset: 1, limit: 1 });
    expect(result.ok && result.result).toMatchObject({ total: 3, claims: [{ id: "claim-1" }] });
  });

  it("caps limit at 50", async () => {
    const result = await run({ limit: 80 });
    expect(result.query.params).toMatchObject({ offset: 0, limit: 50 });
  });
});

// Messages come from Zod: tests only check that they name the parameter.
async function error(params: Query["params"]): Promise<string> {
  const result = await run(params);
  if (result.ok) throw new Error("Expected an error.");
  return result.error;
}

// claim-2 and claim-10 are on the same day, claim-1 later, claim-3 has no dates.
const SORT_MAP =
  "id,x,y,radius,cluster,zones\n" +
  ["claim-1", "claim-2", "claim-3", "claim-10"].map((id) => `${id},0,0,1,0,A1 B1\n`).join("");
const SORT_FILES = {
  ...FILES,
  "data/map.csv": SORT_MAP,
  "data/claims.csv":
    "id,actor,text,from,to\n" +
    "claim-1,actor-1,First.,2020-03-01,2020-03-01\n" +
    "claim-2,actor-1,Second.,2020-01-01,2020-01-01\n" +
    "claim-3,actor-1,Third.,,\n" +
    "claim-10,actor-1,Tenth.,2020-01-01,2020-01-02\n",
};
const UNDATED_SORT_FILES = {
  ...SORT_FILES,
  "data/claims.csv":
    "id,actor,text,from,to\n" +
    "claim-1,actor-1,First.,,\n" +
    "claim-2,actor-1,Second.,,\n" +
    "claim-3,actor-1,Third.,,\n" +
    "claim-10,actor-1,Tenth.,,\n",
};

async function sortedIds(files: Record<string, string>, params: Query["params"]): Promise<string[]> {
  const engine = await createEngine(hostOf(files));
  const response = await engine.runAny({ tool: "claims_list", params });
  if (!isResultOf(response, "claims_list")) throw new Error("Expected a claims_list result.");
  return response.result.claims.map((claim) => claim.id);
}

describe("claims_list sort", () => {
  it("sorts by date, newest first by default, then by id as plain strings, with claims without dates last", async () => {
    expect(await sortedIds(SORT_FILES, {})).toEqual(["claim-1", "claim-10", "claim-2", "claim-3"]);
  });

  it("sorts by date, oldest first, keeping ties by id and claims without dates last", async () => {
    expect(await sortedIds(SORT_FILES, { sort: "date" })).toEqual(["claim-10", "claim-2", "claim-1", "claim-3"]);
  });

  it("sorts before it pages", async () => {
    expect(await sortedIds(SORT_FILES, { offset: 1, limit: 2 })).toEqual(["claim-10", "claim-2"]);
  });

  it("refuses other sorts", async () => {
    const engine = await createEngine(hostOf(SORT_FILES));
    const response = await engine.runAny({ tool: "claims_list", params: { sort: "id" } });
    expect(!response.ok && response.error).toContain('"sort"');
  });

  it("sorts by id in a corpus without dates, where sort does not exist", async () => {
    expect(await sortedIds(UNDATED_SORT_FILES, {})).toEqual(["claim-1", "claim-10", "claim-2", "claim-3"]);

    const engine = await createEngine(hostOf(UNDATED_SORT_FILES));
    const { query } = await engine.runAny({ tool: "claims_list", params: {} });
    expect(query.params).not.toHaveProperty("sort");

    const response = await engine.runAny({ tool: "claims_list", params: { sort: "date" } });
    expect(!response.ok && response.error).toContain('"sort"');

    const definition = engine.describe().find(({ name }) => name === "claims_list");
    expect(definition?.inputSchema.properties).not.toHaveProperty("sort");
  });
});

describe("claims_list errors", () => {
  it("names unknown parameters, and keeps the query as given", async () => {
    const result = await run({ txt: "harbour" });
    expect(result.query).toEqual({ tool: "claims_list", params: { txt: "harbour" } });
    expect(!result.ok && result.error).toContain('"txt"');
  });

  it("refuses offset and limit that are not integers in range", async () => {
    for (const offset of ["abc", "1.5", -1, 1.5]) {
      expect(await error({ offset })).toContain('"offset"');
    }
    expect(await error({ limit: 0 })).toContain('"limit"');
  });

  it("reports all errors at once", async () => {
    const message = await error({ offset: -1, limit: "abc" });
    expect(message).toContain('"offset"');
    expect(message).toContain('"limit"');
  });
});

describe("claims_list types", () => {
  it("types its input, for callers writing queries", () => {
    expectTypeOf({ offset: 1 }).toExtend<ToolInput<"claims_list">>();
    expectTypeOf({ offset: "1" }).not.toExtend<ToolInput<"claims_list">>();
  });

  it("types its response when run with a typed query", async () => {
    const engine = await createEngine(hostOf(FILES));
    const response = await engine.run({ tool: "claims_list", params: { limit: 2 } });
    if (!response.ok) throw new Error(response.error);
    expectTypeOf(response.result.total).toEqualTypeOf<number>();
  });

  it("types its result from runAny, once narrowed with isResultOf", async () => {
    const response = await run({});
    if (!isResultOf(response, "claims_list")) throw new Error("Expected a claims_list result.");
    expectTypeOf(response.result.total).toEqualTypeOf<number>();
  });
});
