import { describe, expect, it } from "vitest";

import { readExample, square } from "../../__tests__/utils";
import { toMapCoordinates } from "../../coordinates";
import type { Point } from "../../types";
import { type CutSettings, cutZones } from "../index";

const BOTTOM_LEFT = square("bottom-left", 0, 0);
const TOP_RIGHT = square("top-right", 96, 96);

// 7 points, on a horizontal line.
function line(x: number, y: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < 7; i++) points.push({ id: `line-${i}`, x: x + i, y });
  return points;
}

// Number of points of each zone, the largest first.
function zoneSizes(points: Point[], zoom: number, settings?: Partial<CutSettings>): number[] {
  const sizes = new Map<number, number>();
  for (const zone of cutZones(toMapCoordinates(points), zoom, settings).pointZones.values()) {
    sizes.set(zone, (sizes.get(zone) ?? 0) + 1);
  }
  return [...sizes.values()].sort((a, b) => b - a);
}

describe("cutZones", () => {
  it("separates distant groups", () => {
    const { pointZones: zones, frontiers } = cutZones(toMapCoordinates([...BOTTOM_LEFT, ...TOP_RIGHT]), 1);
    const bottomLeftZones = new Set(BOTTOM_LEFT.map((point) => zones.get(point.id)));
    const topRightZones = new Set(TOP_RIGHT.map((point) => zones.get(point.id)));
    expect(zones.size).toBe(50);
    expect(bottomLeftZones.size).toBe(1);
    expect(topRightZones.size).toBe(1);
    expect(bottomLeftZones).not.toEqual(topRightZones);
    expect(frontiers).toEqual([]);
  });

  it("merges a small zone into its neighbor", () => {
    const small = [
      { id: "small-1", x: 30, y: 0 },
      { id: "small-2", x: 31, y: 0 },
      { id: "small-3", x: 30, y: 1 },
    ];
    expect(zoneSizes([...BOTTOM_LEFT, ...TOP_RIGHT, ...small], 1)).toEqual([28, 25]);
  });

  it("merges a zone under minPointsWithoutDip, unless a dip separates it", () => {
    const withoutDip = [...BOTTOM_LEFT, ...TOP_RIGHT, ...line(17, 0)];
    const withDip = [...BOTTOM_LEFT, ...TOP_RIGHT, ...line(25, 0)];
    expect(zoneSizes(withoutDip, 1)).toEqual([32, 25]);
    expect(zoneSizes(withDip, 1)).toEqual([25, 25, 7]);
    expect(zoneSizes(withoutDip, 1, { minPointsWithoutDip: 5 })).toEqual([25, 25, 7]);
  });

  it("keeps a small zone that touches no other", () => {
    const isolated = [
      { id: "isolated-1", x: 0, y: 96 },
      { id: "isolated-2", x: 0, y: 96 },
      { id: "isolated-3", x: 0, y: 96 },
    ];
    expect(zoneSizes([...BOTTOM_LEFT, ...TOP_RIGHT, ...isolated], 1)).toEqual([25, 25, 3]);
  });

  // Expected values come from a separate Python implementation.
  it("cuts the example corpus", () => {
    const points = readExample();
    expect(zoneSizes(points, 1)).toEqual([295, 191, 179, 109, 77, 50, 48]);
    expect(zoneSizes(points, 2)).toEqual([
      102, 100, 95, 84, 80, 80, 65, 63, 45, 43, 36, 30, 28, 19, 16, 16, 15, 12, 10, 10,
    ]);
  });
});
