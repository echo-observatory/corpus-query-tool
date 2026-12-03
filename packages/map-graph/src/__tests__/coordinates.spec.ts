import { describe, expect, it } from "vitest";

import { getMapFrame, toMapCoordinates } from "../coordinates";

describe("getMapFrame", () => {
  it("finds the smallest square, centered on the points", () => {
    const points = [
      { id: "a", x: -10, y: 5 },
      { id: "b", x: 10, y: 15 },
    ];
    expect(getMapFrame(points)).toEqual({ x: 0, y: 10, side: 20 });
  });
});

describe("toMapCoordinates", () => {
  it("centers the points in a square from 0 to 100", () => {
    const points = [
      { id: "a", x: -10, y: 5 },
      { id: "b", x: 10, y: 15 },
    ];
    expect(toMapCoordinates(points)).toEqual([
      { id: "a", x: 0, y: 25 },
      { id: "b", x: 100, y: 75 },
    ]);
  });

  it("accepts a single point", () => {
    expect(toMapCoordinates([{ id: "a", x: 3, y: 4 }])).toEqual([{ id: "a", x: 50, y: 50 }]);
  });
});
