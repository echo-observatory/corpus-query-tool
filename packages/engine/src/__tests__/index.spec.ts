import { describe, expect, it } from "vitest";

import { createEngine } from "../index";
import { MAP_FILES, hostOf } from "./utils";

const FILES = {
  ...MAP_FILES,
  "data/actors.csv": "id,name,kind\nactor-1,Alice,person\n",
  "data/claims.csv": "id,actor,text,from,to\nclaim-1,actor-1,Text.,,\n",
};

describe("createEngine", () => {
  it("fails on a broken release", async () => {
    const files = {
      ...MAP_FILES,
      "data/actors.csv": "id,name,kind\n",
      "data/claims.csv": "id,actor,text,from,to\nclaim-1,nobody,Text.,,\n",
    };
    await expect(createEngine(hostOf(files))).rejects.toThrow('Claim "claim-1" has an unknown actor "nobody".');
  });

  it("lists its tools", async () => {
    const engine = await createEngine(hostOf(FILES));
    expect(engine.describe().map((tool) => tool.name)).toEqual([
      "claims_list",
      "actors_list",
      "claims_map",
      "corpus_description",
    ]);
  });

  it("gives all claims", async () => {
    const { claims } = await createEngine(hostOf(FILES));
    expect([...claims.keys()]).toEqual(["claim-1"]);
    expect(claims.get("claim-1")!.text).toBe("Text.");
  });

  it("gives the whole map", async () => {
    const { map } = await createEngine(hostOf(FILES));
    expect([...map.points.keys()]).toEqual(["claim-1", "claim-2", "claim-3"]);
    expect(map.zoneGraph.order).toBe(5);
  });

  it("names unknown tools and lists available ones, even names from Object.prototype", async () => {
    const engine = await createEngine(hostOf(FILES));
    for (const tool of ["nope", "constructor"]) {
      expect(await engine.runAny({ tool, params: {} })).toEqual({
        ok: false,
        query: { tool, params: {} },
        error: `Unknown tool "${tool}". Available tools: claims_list, actors_list, claims_map, corpus_description.`,
      });
    }
  });
});
