import { describe, expect, it } from "vitest";

import { type Query, decodeLink, encodeLink } from "@corpus-query-tool/engine-api";

import { MAP_FILES, hostOf } from "../../__tests__/utils";
import { createEngine, isResultOf } from "../../index";

const IDS = ["claim-1", "claim-2", "claim-3", "claim-4", "claim-5"];

// actor-1 and actor-2 have 2 claims each, actor-10 has 1.
const FILES = {
  ...MAP_FILES,
  "data/map.csv": "id,x,y,radius,cluster,zones\n" + IDS.map((id) => `${id},0,0,1,0,A1 B1\n`).join(""),
  "data/actors.csv":
    "id,name,kind\n" + "actor-1,Alice,person\n" + "actor-2,Bob Inc.,organisation\n" + "actor-10,Alice Cooper,\n",
  "data/claims.csv":
    "id,actor,text,from,to\n" +
    "claim-1,actor-2,The harbour opens.,,\n" +
    "claim-2,actor-1,Second.,,\n" +
    "claim-3,actor-10,The harbour closes.,,\n" +
    "claim-4,actor-1,Fourth harbour.,,\n" +
    "claim-5,actor-2,Fifth.,,\n",
};

async function run(params: Query["params"]) {
  const engine = await createEngine(hostOf(FILES));
  return engine.runAny({ tool: "actors_list", params });
}

async function actorIds(params: Query["params"]): Promise<string[]> {
  const response = await run(params);
  if (!isResultOf(response, "actors_list")) throw new Error("Expected a actors_list result.");
  return response.result.actors.map((actor) => actor.id);
}

describe("actors_list", () => {
  it("returns the canonical query with explicit defaults, the total and the actors", async () => {
    expect(await run({})).toEqual({
      ok: true,
      query: {
        tool: "actors_list",
        params: { actor: [], zone: [], cluster: [], actor_kind: [], offset: 0, limit: 20 },
      },
      selection: IDS,
      result: {
        total: 3,
        actors: [
          { id: "actor-1", name: "Alice", kind: "person", fields: {}, claims: 2 },
          { id: "actor-2", name: "Bob Inc.", kind: "organisation", fields: {}, claims: 2 },
          { id: "actor-10", name: "Alice Cooper", kind: null, fields: {}, claims: 1 },
        ],
      },
    });
  });

  it("counts the selected claims only, and sorts ties by id as plain strings", async () => {
    expect(await actorIds({ q: "harbour" })).toEqual(["actor-1", "actor-10", "actor-2"]);
  });

  it("finds actors by name, case-insensitive", async () => {
    const response = await run({ name: " ALICE " });
    expect(response.query.params).toMatchObject({ name: "alice" });
    expect(response.ok && response.result).toMatchObject({ total: 2, actors: [{ id: "actor-1" }, { id: "actor-10" }] });
  });

  it("leaves an empty name out of the query", async () => {
    const response = await run({ name: "  " });
    expect(response.query.params).not.toHaveProperty("name");
    expect(response.ok && response.result).toMatchObject({ total: 3 });
  });

  it("returns one page", async () => {
    const response = await run({ offset: 1, limit: 1 });
    expect(response.ok && response.result).toMatchObject({ total: 3, actors: [{ id: "actor-2" }] });
  });

  it("gives the same query back from its link", async () => {
    const { query } = await run({ name: "Alice", q: "harbour", offset: 1 });
    const link = decodeLink(encodeLink({ query }));
    expect((await run(link!.query.params)).query).toEqual(query);
  });
});
