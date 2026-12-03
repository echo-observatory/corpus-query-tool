import { describe, expect, it } from "vitest";

import { readExample, square } from "../../__tests__/utils";
import { buildZoneGraph } from "../index";

describe("buildZoneGraph", () => {
  it("measures the zones of each level", () => {
    const points = [...square("bottom-left", 0, 0), ...square("top-right", 96, 96)];
    const { graph, pointZones } = buildZoneGraph(points, { levels: 2 });

    expect(graph.nodes()).toEqual(["A1", "A2", "B1", "B2"]);
    expect(graph.getNodeAttributes("A1")).toEqual({
      level: "A",
      x: 2,
      y: 2,
      radius: 2,
      points: 25,
      spacing: 1,
      spacing_core: 1,
    });
    expect(pointZones.get("bottom-left-0-0")).toEqual(["A1", "B1"]);
    expect(pointZones.get("top-right-0-0")).toEqual(["A2", "B2"]);
  });

  it("links each zone to its parent", () => {
    const points = [...square("bottom-left", 0, 0), ...square("top-right", 96, 96)];
    const { graph } = buildZoneGraph(points, { levels: 3 });

    const links = graph.mapEdges((_key, attributes, source, target) => ({ source, target, ...attributes }));
    expect(links).toEqual([
      { source: "B1", target: "A1", type: "parent", share: 100 },
      { source: "C1", target: "B1", type: "parent", share: 100 },
      { source: "B2", target: "A2", type: "parent", share: 100 },
      { source: "C2", target: "B2", type: "parent", share: 100 },
    ]);
  });

  it("links zones that touch", () => {
    const points = [...square("left", 0, 0), ...square("near", 17, 0), ...square("far", 96, 96)];
    const { graph } = buildZoneGraph(points, { levels: 1 });

    // Zones of the same size are sorted by point id: far, left, near.
    expect(graph.size).toBe(1);
    expect(graph.getEdgeAttributes("A2", "A3")).toEqual({ type: "frontier", density: 64 });
  });

  it("does not link zones that a void separates", () => {
    const points = [...square("left", 0, 0), ...square("near", 30, 0), ...square("far", 96, 96)];
    expect(buildZoneGraph(points, { levels: 1 }).graph.size).toBe(0);
    // With no minimal density, the void counts as a border.
    expect(buildZoneGraph(points, { levels: 1, minBorderDensity: 0 }).graph.size).toBe(1);
  });

  it("does not depend on the order of the points", () => {
    const points = readExample();
    const result = buildZoneGraph(points);
    const reversed = buildZoneGraph([...points].reverse());
    expect(reversed.graph.export()).toEqual(result.graph.export());
    expect(reversed.pointZones).toEqual(result.pointZones);
  });

  it("accepts a single point", () => {
    const { graph } = buildZoneGraph([{ id: "a", x: 3, y: 4 }], { levels: 1 });
    expect(graph.getNodeAttributes("A1")).toEqual({
      level: "A",
      x: 50,
      y: 50,
      radius: 0,
      points: 1,
      spacing: 0,
      spacing_core: 0,
    });
  });

  // Expected values come from a separate Python implementation.
  it("sums up the example corpus", () => {
    const { graph } = buildZoneGraph(readExample());

    const zonesPerLevel: Record<string, number> = {};
    graph.forEachNode((_name, { level }) => {
      zonesPerLevel[level] = (zonesPerLevel[level] ?? 0) + 1;
    });
    expect(zonesPerLevel).toEqual({ A: 7, B: 13, C: 20, D: 30, E: 43 });

    expect(graph.getNodeAttributes("A1")).toEqual({
      level: "A",
      x: 14.5,
      y: 51.2,
      radius: 10,
      points: 295,
      spacing: 0.96,
      spacing_core: 0.54,
    });
    expect(graph.getNodeAttributes("A7")).toEqual({
      level: "A",
      x: 79.2,
      y: 23.1,
      radius: 3.7,
      points: 48,
      spacing: 0.61,
      spacing_core: 0.51,
    });
    expect(graph.getNodeAttributes("E2")).toEqual({
      level: "E",
      x: 5,
      y: 47.1,
      radius: 2,
      points: 46,
      spacing: 0.58,
      spacing_core: 0.38,
    });

    // All zones but the 7 of the first level have a parent.
    expect(graph.directedSize).toBe(106);
    expect(graph.getEdgeAttributes("E1", "D7")).toEqual({ type: "parent", share: 91 });
    expect(graph.getEdgeAttributes("E2", "D2")).toEqual({ type: "parent", share: 100 });
    // The least nested zone: 18 of its 31 points are in A2, the others in A3.
    expect(graph.getEdgeAttributes("B10", "A2")).toEqual({ type: "parent", share: 58 });

    expect(graph.undirectedSize).toBe(162);
    expect(graph.getEdgeAttributes("A2", "A3")).toEqual({ type: "frontier", density: 95 });
    expect(graph.getEdgeAttributes("A1", "A6")).toEqual({ type: "frontier", density: 65 });
    // A4 and A6 are between these zones.
    expect(graph.hasEdge("A1", "A2")).toBe(false);
  });
});
