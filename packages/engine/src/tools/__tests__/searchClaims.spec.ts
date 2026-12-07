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
  return engine.runAny({ tool: "search_claims", params });
}

describe("search_claims", () => {
  it("returns the canonical query with explicit defaults, the total and the claims", async () => {
    expect(await run({})).toEqual({
      ok: true,
      query: { tool: "search_claims", params: { actor: [], zone: [], cluster: [], offset: 0, limit: 20 } },
      selection: ["claim-1", "claim-2", "claim-3"],
      result: {
        total: 3,
        claims: [
          {
            id: "claim-1",
            text: "First.",
            actor: { id: "actor-1", name: "Alice", kind: "person" },
            from: "2020-01-01",
            to: "2020-01-10",
          },
          {
            id: "claim-2",
            text: "Second.",
            actor: { id: "actor-1", name: "Alice", kind: "person" },
            from: null,
            to: null,
          },
          {
            id: "claim-3",
            text: "Third.",
            actor: { id: "actor-1", name: "Alice", kind: "person" },
            from: "2020-02-01",
            to: "2020-02-01",
          },
        ],
      },
    });
  });

  it("returns one page, from offset and limit given as numbers or strings", async () => {
    const result = await run({ offset: "1", limit: 1 });
    expect(result.query.params).toMatchObject({ offset: 1, limit: 1 });
    expect(result.ok && result.result).toMatchObject({ total: 3, claims: [{ id: "claim-2" }] });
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

describe("search_claims errors", () => {
  it("names unknown parameters, and keeps the query as given", async () => {
    const result = await run({ txt: "harbour" });
    expect(result.query).toEqual({ tool: "search_claims", params: { txt: "harbour" } });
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

describe("search_claims types", () => {
  it("types its input, for callers writing queries", () => {
    expectTypeOf({ offset: 1 }).toExtend<ToolInput<"search_claims">>();
    expectTypeOf({ offset: "1" }).not.toExtend<ToolInput<"search_claims">>();
  });

  it("types its response when run with a typed query", async () => {
    const engine = await createEngine(hostOf(FILES));
    const response = await engine.run({ tool: "search_claims", params: { limit: 2 } });
    if (!response.ok) throw new Error(response.error);
    expectTypeOf(response.result.total).toEqualTypeOf<number>();
  });

  it("types its result from runAny, once narrowed with isResultOf", async () => {
    const response = await run({});
    if (!isResultOf(response, "search_claims")) throw new Error("Expected a search_claims result.");
    expectTypeOf(response.result.total).toEqualTypeOf<number>();
  });
});
