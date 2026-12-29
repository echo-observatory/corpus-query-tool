import { describe, expect, it } from "vitest";

import type { Query } from "@corpus-query-tool/engine-api";

import { MAP_FILES, hostOf } from "../../__tests__/utils";
import { createEngine, isResultOf } from "../../index";

// On the map, claim-1 is at 0,0, claim-2 at 11.1,0 and claim-3 at 100,100.
const FILES = {
  ...MAP_FILES,
  "data/actors.csv": "id,name,kind\nactor-1,Alice,person\n",
  "data/claims.csv":
    "id,actor,text,from,to\nclaim-1,actor-1,First.,,\nclaim-2,actor-1,Second.,,\nclaim-3,actor-1,Third.,,\n",
};

const NODES =
  "nodedef>name VARCHAR,x DOUBLE,y DOUBLE,radius DOUBLE,points INTEGER,spacing DOUBLE,spacing_core DOUBLE," +
  "parents VARCHAR,in_frame INTEGER,selected INTEGER,expected DOUBLE,colors VARCHAR";
const EDGES = "edgedef>node1 VARCHAR,node2 VARCHAR,density INTEGER";

async function run(params: Query["params"]) {
  const engine = await createEngine(hostOf(FILES));
  const response = await engine.runAny({ tool: "claims_map", params });
  if (!isResultOf(response, "claims_map")) throw new Error("Expected a claims_map result.");
  return response;
}

describe("claims_map", () => {
  it("shows the whole map by default", async () => {
    const { query, result } = await run({});
    expect(query.params).toEqual({ actor: [], zone: [], cluster: [], actor_kind: [], viewport: "50,50,100" });
    expect(result).toEqual({
      total: 3,
      total_in_frame: 3,
      beyond: { left: 0, right: 0, top: 0, bottom: 0 },
      graph: [NODES, "A1,0,0,5.6,2,1,1,,2,2,2,none:1 0:1", "A2,100,100,0,1,1,1,,1,1,1,1:1", EDGES, ""].join("\n"),
    });
  });

  it("compares the selection with the corpus", async () => {
    const { result } = await run({ cluster: [0] });
    expect(result.total).toBe(1);
    expect(result.graph.split("\n").slice(1, 3)).toEqual([
      "A1,0,0,5.6,2,1,1,,2,1,0.7,0:1",
      "A2,100,100,0,1,1,1,,1,0,0.3,",
    ]);
  });

  it("shows smaller zones in a smaller viewport, with the zones that touch them", async () => {
    // From -0.5 to 10.5: claim-1 is inside, claim-2 is just outside.
    const { result } = await run({ viewport: "5,5,11" });
    expect(result).toEqual({
      total: 3,
      total_in_frame: 1,
      beyond: { left: 0, right: 1, top: 0, bottom: 0 },
      graph: [
        NODES,
        "B1,0,0,0,1,1,1,A1:1,1,1,1,0:1",
        "B2,11.1,0,0,1,1,1,A1:1,0,1,1,none:1",
        EDGES,
        "B1,B2,60",
        "",
      ].join("\n"),
    });
  });

  it("gives the parents that hold most claims of a zone, even when zones are not nested", async () => {
    // Most of C1 is in B1 and most of B1 is in A1, but most of C1 is in A2.
    const zones = ["A2 B1 C1", "A2 B1 C1", "A1 B1 C1", "A1 B1 C2", "A1 B1 C2"];
    const names = ["A1", "A2", "B1", "C1", "C2"];
    const [nodes, edges] = MAP_FILES["data/zones.gdf"].split("\n").filter((line) => line.includes("def>"));
    const engine = await createEngine(
      hostOf({
        "data/corpus.json": MAP_FILES["data/corpus.json"],
        "data/actors.csv": FILES["data/actors.csv"],
        "data/claims.csv": "id,actor,text,from,to\n" + zones.map((_, i) => `claim-${i},actor-1,Text.,,\n`).join(""),
        "data/map.csv": "id,x,y,radius,cluster,zones\n" + zones.map((z, i) => `claim-${i},${i},0,1,0,${z}\n`).join(""),
        "data/zones.gdf": [nodes, ...names.map((name) => `${name},${name[0]},50,50,10,1,1,1`), edges, ""].join("\n"),
      }),
    );
    const response = await engine.run({ tool: "claims_map", params: { viewport: "50,50,50" } });
    if (!response.ok) throw new Error(response.error);

    const rows = response.result.graph.split("\n").map((line) => line.split(","));
    const parents = rows.filter(([name]) => name.startsWith("C")).map((row) => [row[0], row[7]]);
    expect(parents).toEqual([
      ["C1", "A2:2 B1:3"],
      ["C2", "A1:2 B1:2"],
    ]);
  });

  it("writes viewports with 1 decimal and no spaces", async () => {
    expect((await run({ viewport: "17, 51.26, 36.0" })).query.params.viewport).toBe("17,51.3,36");
  });

  it("refuses viewports that are not squares of the map", async () => {
    const engine = await createEngine(hostOf(FILES));
    for (const viewport of ["", "50,50", "a,b,c", "50,50,0", "50,50,101", "-1,50,10", "1,2,3,4"]) {
      const response = await engine.runAny({ tool: "claims_map", params: { viewport } });
      expect(!response.ok && response.error).toContain('"viewport"');
    }
  });
});
