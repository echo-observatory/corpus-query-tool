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
      "data/actors.csv": "id,name,kind\n",
      "data/claims.csv": "id,actor,text,from,to\nclaim-1,nobody,Text.,,\n",
    };
    await expect(createEngine(hostOf(files))).rejects.toThrow('Claim "claim-1" has an unknown actor "nobody".');
  });

  it("lists its tools", async () => {
    const engine = await createEngine(hostOf(FILES));
    expect(engine.describe().map((tool) => tool.name)).toEqual(["search_claims", "map_claims"]);
  });

  it("names unknown tools and lists available ones, even names from Object.prototype", async () => {
    const engine = await createEngine(hostOf(FILES));
    for (const tool of ["nope", "constructor"]) {
      expect(await engine.runAny({ tool, params: {} })).toEqual({
        ok: false,
        query: { tool, params: {} },
        error: `Unknown tool "${tool}". Available tools: search_claims, map_claims.`,
      });
    }
  });
});
