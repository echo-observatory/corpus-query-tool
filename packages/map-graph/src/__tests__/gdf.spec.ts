import { describe, expect, it } from "vitest";

import { readGdf, readZoneGraph, writeGdf, writeZoneGraph } from "../gdf";
import { buildZoneGraph } from "../graph";
import { readExample, square } from "./utils";

describe("writeZoneGraph", () => {
  it("writes zones, then links", () => {
    const points = [...square("left", 0, 0), ...square("near", 17, 0), ...square("far", 96, 96)];
    const { graph } = buildZoneGraph(points, { levels: 1 });
    graph.addNode("B1", { level: "B", x: 2, y: 2.5, radius: 2, points: 25, spacing: 1, spacing_core: 0.87 });
    graph.addDirectedEdge("B1", "A2", { type: "parent", share: 100 });

    const lines = writeZoneGraph(graph).split("\n");
    expect(lines).toEqual([
      "nodedef>name VARCHAR,level VARCHAR,x DOUBLE,y DOUBLE,radius DOUBLE,points INTEGER,spacing DOUBLE,spacing_core DOUBLE",
      "A1,A,98,98,2,25,1,1",
      "A2,A,2,2,2,25,1,1",
      "A3,A,19,2,2,25,1,1",
      "B1,B,2,2.5,2,25,1,0.87",
      "edgedef>node1 VARCHAR,node2 VARCHAR,type VARCHAR,density INTEGER,share INTEGER",
      expect.stringMatching(/^(A2,A3|A3,A2),frontier,64,$/),
      "B1,A2,parent,,100",
      "",
    ]);
  });
});

describe("readGdf", () => {
  it("reads both tables, with their rows keyed by column", () => {
    const nodes = { columns: "name VARCHAR,x DOUBLE,colors VARCHAR", rows: [["A1", 14.5, "none:1 3:2"], ["A2", 71.7, ""]] }; // prettier-ignore
    const edges = { columns: "node1 VARCHAR,node2 VARCHAR", rows: [["A1", "A2"]] };
    expect(readGdf(writeGdf(nodes, edges))).toEqual({
      nodes: {
        columns: nodes.columns,
        rows: [
          { name: "A1", x: "14.5", colors: "none:1 3:2" },
          { name: "A2", x: "71.7", colors: "" },
        ],
      },
      edges: { columns: edges.columns, rows: [{ node1: "A1", node2: "A2" }] },
    });
  });

  it("reads empty tables", () => {
    const nodes = { columns: "name VARCHAR", rows: [] };
    const edges = { columns: "node1 VARCHAR,node2 VARCHAR", rows: [] };
    expect(readGdf(writeGdf(nodes, edges))).toEqual({ nodes, edges });
  });

  it("refuses other texts", () => {
    expect(() => readGdf("name,x\nA1,14.5\n")).toThrow("not GDF");
  });
});

describe("readZoneGraph", () => {
  it("reads the same graph as the one that was written", () => {
    const { graph } = buildZoneGraph(readExample());
    expect(readZoneGraph(writeZoneGraph(graph)).export()).toEqual(graph.export());
  });

  it("refuses other GDF files", () => {
    expect(() => readZoneGraph("nodedef>name VARCHAR\ns1\nedgedef>node1 VARCHAR,node2 VARCHAR\n")).toThrow(
      "not a zone graph",
    );
  });
});
