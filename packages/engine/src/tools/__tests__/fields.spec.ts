import { describe, expect, it } from "vitest";

import type { Query } from "@corpus-query-tool/engine-api";

import { CORPUS_DESCRIPTION, MAP_FILES, field, hostOf } from "../../__tests__/utils";
import { RESERVED_PARAMS } from "../../fields";
import { type ToolName, createEngine, isResultOf } from "../../index";

// The corpus's own fields: a filter, two texts, a number and a boolean on
// claims, and a filter on actors besides their kind.
const DESCRIPTION = {
  ...CORPUS_DESCRIPTION,
  fields: {
    ...CORPUS_DESCRIPTION.fields,
    claims: [
      ...CORPUS_DESCRIPTION.fields.claims,
      field("text_short", "inferred_claims.text_short"),
      field("articulation", "inferred_claims.articulation", "analysis", {
        constraints: { enum: ["explicit", "connected", "unarticulable"] },
      }),
      field("context", "inferred_claims.context"),
      { ...field("score", "inferred_claims.score"), type: "number" },
      { ...field("checked", "inferred_claims.checked"), type: "boolean" },
    ],
    actors: [
      ...CORPUS_DESCRIPTION.fields.actors,
      field("country", "inferred_actors.country", "analysis", { constraints: { enum: ["ch", "fr"] } }),
    ],
  },
};

const FILES = {
  ...MAP_FILES,
  "data/corpus.json": JSON.stringify(DESCRIPTION),
  "data/actors.csv": "id,name,kind,country\nactor-1,Alice,person,ch\nactor-2,Acme,organisation,\n",
  "data/claims.csv":
    "id,actor,text,from,to,text_short,articulation,context,score,checked\n" +
    "claim-1,actor-1,The harbour opens.,2020-01-01,2020-01-01,Harbour opens,explicit,,0.5,true\n" +
    "claim-2,actor-2,Taxes rise.,2020-02-01,2020-02-01,Taxes rise,connected,The harbour pays for it.,,false\n" +
    "claim-3,actor-1,Third.,2020-03-01,2020-03-01,,,,,\n",
};

async function run(tool: string, params: Query["params"]) {
  const engine = await createEngine(hostOf(FILES));
  return engine.runAny({ tool, params });
}

// The response of a tool, which must be a success.
async function success<N extends ToolName>(tool: N, params: Query["params"]) {
  const response = await run(tool, params);
  if (!isResultOf(response, tool)) throw new Error(response.ok ? "Another tool answered." : response.error);
  return response;
}

async function select(params: Query["params"]) {
  return (await success("claims_list", params)).selection;
}

async function error(tool: string, params: Query["params"]) {
  const response = await run(tool, params);
  if (response.ok) throw new Error("Expected an error.");
  return response.error;
}

describe("the corpus's own fields", () => {
  it("are filters of all tools, from links too, with none for claims without a value", async () => {
    expect(await select({ articulation: ["explicit", "connected"] })).toEqual(["claim-1", "claim-2"]);
    expect(await select({ articulation: "none" })).toEqual(["claim-3"]);
    expect(await select({ checked: "true" })).toEqual(["claim-1"]);
    expect(await select({ actor_country: ["none"] })).toEqual(["claim-2"]);
    expect(await select({ actor_kind: ["organisation"], articulation: ["connected"] })).toEqual(["claim-2"]);
    expect(await error("claims_map", { articulation: ["maybe"] })).toMatch(/^"articulation\.0": /);
  });

  it("describe their filters with the snapshot's words and their values", async () => {
    const engine = await createEngine(hostOf(FILES));
    const definition = engine.describe().find(({ name }) => name === "actors_list")!;
    const properties = definition.inputSchema.properties as Record<string, { description: string }>;
    expect(properties.articulation.description).toBe(
      "The inferred_claims.articulation. Selects the claims with any of these values: " +
        '"explicit", "connected", "unarticulable", or "none" for claims without one.',
    );
    expect(properties.actor_country.description).toMatch(/^Of the actor: The inferred_actors.country. /);
    expect(engine.filters).toEqual([
      "q",
      "actor",
      "zone",
      "cluster",
      "from",
      "to",
      "articulation",
      "checked",
      "actor_kind",
      "actor_country",
    ]);
  });

  it("are searched by field name, while other terms keep to texts and actors", async () => {
    expect(await select({ q: "harbour" })).toEqual(["claim-1"]);
    expect(await select({ q: "context:harbour" })).toEqual(["claim-2"]);
    expect(await select({ q: "text_short:taxes OR alice" })).toEqual(["claim-1", "claim-2", "claim-3"]);
    expect(await error("claims_list", { q: "score:1" })).toMatch(/Unknown field "score", fields are text, actor, /);
  });

  it("are returned with claims and actors, as their types read", async () => {
    const response = await success("claims_list", { sort: "date", limit: 1 });
    expect(response.result.claims).toEqual([
      {
        id: "claim-1",
        actor: { id: "actor-1", name: "Alice", kind: "person", fields: { country: "ch" } },
        text: "The harbour opens.",
        from: "2020-01-01",
        to: "2020-01-01",
        fields: { text_short: "Harbour opens", articulation: "explicit", context: null, score: 0.5, checked: true },
      },
    ]);
  });

  it("are picked with fields in claims_list, in the corpus's order", async () => {
    const fields = async (params: Query["params"]) => {
      const response = await success("claims_list", { ...params, sort: "date", limit: 1 });
      return { fields: response.query.params.fields, claim: response.result.claims[0].fields };
    };
    expect(await fields({ fields: ["context", "articulation"] })).toEqual({
      fields: ["context", "articulation"],
      claim: { articulation: "explicit", context: null },
    });
    expect(await fields({ fields: "score" })).toEqual({ fields: ["score"], claim: { score: 0.5 } });
    expect(await fields({ fields: [] })).toEqual({ fields: [], claim: {} });
    expect(await error("claims_list", { fields: ["kind"] })).toMatch(/^"fields\.0": /);
  });

  it("group claims over time", async () => {
    const values = async (group_by: string) => {
      const response = await success("claims_time_series", { group_by, scale: "month" });
      return response.result.series.map(({ value, claims }) => [value, claims]);
    };
    expect(await values("articulation")).toEqual([
      ["connected", 1],
      ["explicit", 1],
      ["none", 1],
    ]);
    expect(await values("actor_country")).toEqual([
      ["ch", 2],
      ["none", 1],
    ]);
    expect(await error("claims_time_series", { group_by: "context" })).toMatch(/^"group_by": /);
  });

  it("are described with how to use them, and the claims with each value", async () => {
    const response = await success("corpus_description", { actor: "actor-1" });
    const claims = response.result.fields.claims.slice(3);
    expect(claims.map((described) => ({ ...described, description: undefined, source: undefined }))).toEqual([
      { name: "text_short", type: "string", use: "search", param: "text_short" },
      {
        name: "articulation",
        type: "string",
        use: "filter",
        param: "articulation",
        values: [
          { value: "explicit", claims: 1 },
          { value: "connected", claims: 0 },
          { value: "unarticulable", claims: 0 },
          { value: "none", claims: 1 },
        ],
      },
      { name: "context", type: "string", use: "search", param: "context" },
      { name: "score", type: "number", use: "result" },
      {
        name: "checked",
        type: "boolean",
        use: "filter",
        param: "checked",
        values: [
          { value: "false", claims: 0 },
          { value: "true", claims: 1 },
          { value: "none", claims: 1 },
        ],
      },
    ]);
  });

  it("can't take a name that the tools have", async () => {
    const description = {
      ...DESCRIPTION,
      fields: { ...DESCRIPTION.fields, claims: [...DESCRIPTION.fields.claims, field("top", "inferred_claims.top")] },
    };
    const files = { ...FILES, "data/corpus.json": JSON.stringify(description) };
    await expect(createEngine(hostOf(files))).rejects.toThrow(
      'The field "inferred_claims.top" would be the param "top"',
    );
  });
});

describe("RESERVED_PARAMS", () => {
  it("names all params of all tools", async () => {
    const engine = await createEngine(hostOf(FILES));
    const own = ["articulation", "checked", "actor_kind", "actor_country"];
    for (const tool of engine.describe()) {
      const names = Object.keys(tool.inputSchema.properties as object).filter((name) => !own.includes(name));
      expect(RESERVED_PARAMS).toEqual(expect.arrayContaining(names));
    }
  });
});
