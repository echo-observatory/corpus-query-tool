import { describe, expect, it } from "vitest";

import { readExample, square } from "../../__tests__/utils";
import { toMapCoordinates } from "../../coordinates";
import { cutZones } from "../index";

describe("traceFrontiers", () => {
  it("draws one line between two close groups", () => {
    // The far points make the map large: each group is then a single dense spot.
    const points = [
      { id: "far-left", x: 0, y: 2 },
      ...square("left", 40, 0),
      ...square("right", 54, 0),
      { id: "far-right", x: 98, y: 2 },
    ];
    const { frontiers, lines } = cutZones(toMapCoordinates(points), 1);
    expect(frontiers).toHaveLength(1);
    expect(lines).toHaveLength(1);
    // Groups are symmetrical: the line is halfway, with a precision of one cell.
    for (const [x] of lines[0].path) expect(Math.abs(x - 50)).toBeLessThan(1.5);
  });

  it("draws all frontiers of the example corpus, and nothing else", () => {
    const points = toMapCoordinates(readExample());
    for (const zoom of [1, 2, 4]) {
      const { frontiers, lines } = cutZones(points, zoom);
      const pairs = new Set(lines.map(({ a, b }) => `${a} ${b}`));
      expect([...pairs].sort()).toEqual(frontiers.map(({ a, b }) => `${a} ${b}`).sort());
      for (const { path } of lines) expect(path.length).toBeGreaterThan(1);
    }
  });
});
