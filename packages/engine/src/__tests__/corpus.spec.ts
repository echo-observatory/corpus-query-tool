import { describe, expect, it } from "vitest";

import { loadCorpus } from "../corpus";
import { MAP_FILES, hostOf } from "./utils";

const ACTORS = "id,name,kind\nactor-1,Alice,person\nactor-2,Acme,\n";

describe("loadCorpus", () => {
  it("loads claims with their actor, and null for missing values", async () => {
    const claims = "id,actor,text,from,to\nclaim-1,actor-1,First.,2020-01-01,2020-01-10\nclaim-2,actor-2,Second.,,\n";
    const corpus = await loadCorpus(hostOf({ ...MAP_FILES, "data/actors.csv": ACTORS, "data/claims.csv": claims }));
    expect(corpus.claims).toEqual([
      {
        id: "claim-1",
        actor: { id: "actor-1", name: "Alice", kind: "person", fields: {} },
        text: "First.",
        from: "2020-01-01",
        to: "2020-01-10",
        fields: {},
      },
      {
        id: "claim-2",
        actor: { id: "actor-2", name: "Acme", kind: null, fields: {} },
        text: "Second.",
        from: null,
        to: null,
        fields: {},
      },
    ]);
  });

  it("loads the map: its points, in map coordinates, and the zone graph", async () => {
    const claims = "id,actor,text,from,to\nclaim-1,actor-1,First.,,\nclaim-2,actor-1,Second.,,\n";
    const corpus = await loadCorpus(hostOf({ ...MAP_FILES, "data/actors.csv": ACTORS, "data/claims.csv": claims }));
    expect(corpus.map.points.get("claim-1")).toEqual({
      x: 0,
      y: 0,
      // 1 in map.csv, where the map has a side of 9
      radius: expect.closeTo(11.11, 2),
      cluster: 0,
      zones: ["A1", "B1"],
    });
    expect(corpus.map.points.get("claim-2")).toMatchObject({ cluster: -1, zones: ["A1", "B2"] });
    expect(corpus.map.zoneGraph.nodes()).toEqual(["A1", "A2", "B1", "B2", "B3"]);
  });

  it("fails on a claim that is not on the map", async () => {
    const claims = "id,actor,text,from,to\nclaim-4,actor-1,Text.,,\n";
    await expect(
      loadCorpus(hostOf({ ...MAP_FILES, "data/actors.csv": ACTORS, "data/claims.csv": claims })),
    ).rejects.toThrow('Claim "claim-4" is not on the map.');
  });

  it("fails on a claim with an unknown actor", async () => {
    const claims = "id,actor,text,from,to\nclaim-1,nobody,Text.,,\n";
    await expect(
      loadCorpus(hostOf({ ...MAP_FILES, "data/actors.csv": ACTORS, "data/claims.csv": claims })),
    ).rejects.toThrow('Claim "claim-1" has an unknown actor "nobody".');
  });
});
