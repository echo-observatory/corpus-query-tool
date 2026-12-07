import { describe, expect, it } from "vitest";

import { getSliceAttributes, getSliceColors } from "../zoneColors";

const CLUSTER_COLORS = new Map([
  [-1, "grey"],
  [0, "red"],
  [1, "blue"],
  [2, "other"],
  [3, "other"],
]);

describe("getSliceColors", () => {
  it("gives each color once, in the order of clusters", () => {
    expect(getSliceColors(CLUSTER_COLORS)).toEqual(["grey", "red", "blue", "other"]);
  });
});

describe("getSliceAttributes", () => {
  it("counts the claims of each color, clusters that share a color together", () => {
    const clusters = new Map([
      [-1, 2],
      [0, 3],
      [2, 1],
      [3, 4],
    ]);
    expect(getSliceAttributes(clusters, CLUSTER_COLORS)).toEqual({
      sliceValue0: 2,
      sliceValue1: 3,
      sliceValue3: 5,
    });
  });
});
