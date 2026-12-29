import { describe, expect, it } from "vitest";

import type { Query } from "@corpus-query-tool/engine-api";

import { MAP_FILES, hostOf } from "../../__tests__/utils";
import { createEngine } from "../../index";

const FILES = {
  ...MAP_FILES,
  "data/actors.csv": "id,name,kind\nactor-1,Alice,person\n",
  "data/claims.csv":
    "id,actor,text,from,to\n" +
    "claim-1,actor-1,The harbour opens.,,\n" +
    "claim-2,actor-1,Second.,,\n" +
    "claim-3,actor-1,The harbour closes.,,\n",
};

async function run(params: Query["params"]) {
  const engine = await createEngine(hostOf(FILES));
  return engine.runAny({ tool: "corpus_description", params });
}

describe("corpus_description", () => {
  it("describes the corpus, the fields that results carry, and how to use its own", async () => {
    expect(await run({})).toEqual({
      ok: true,
      query: { tool: "corpus_description", params: { actor: [], zone: [], cluster: [], actor_kind: [] } },
      selection: ["claim-1", "claim-2", "claim-3"],
      result: {
        title: "Test corpus",
        description: "A corpus to test.",
        methods: {
          statements: "How statements are made.",
          claims: "How claims are made.",
          map: "How the map is made.",
        },
        attributes: [{ name: "topic_anchor", value: "The anchor.", description: "The topic anchor." }],
        fields: {
          claims: [
            { name: "id", source: "inferred_claims.id", type: "string", description: "The inferred_claims.id." },
            {
              name: "actor",
              source: "inferred_claims.actor_id",
              type: "string",
              description: "The inferred_claims.actor_id.",
            },
            { name: "text", source: "inferred_claims.text", type: "string", description: "The inferred_claims.text." },
          ],
          actors: [
            { name: "id", source: "inferred_actors.id", type: "string", description: "The inferred_actors.id." },
            {
              name: "name",
              source: "inferred_actors.canonical_name",
              type: "string",
              description: "The inferred_actors.canonical_name.",
            },
            {
              name: "kind",
              source: "inferred_actors.kind",
              type: "string",
              description: "The inferred_actors.kind.",
              use: "filter",
              param: "actor_kind",
              values: [
                { value: "person", claims: 3 },
                { value: "organisation", claims: 0 },
              ],
            },
          ],
          map: [
            { name: "cluster", source: "claim_map.cluster", type: "string", description: "The claim_map.cluster." },
          ],
        },
        claims: 3,
      },
    });
  });

  it("counts the claims that match the filters", async () => {
    const response = await run({ q: "harbour" });
    expect(response.ok && response.result).toMatchObject({ claims: 2 });
  });
});
