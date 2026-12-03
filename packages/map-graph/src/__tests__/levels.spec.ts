import { describe, expect, it } from "vitest";

import { buildZoneGraph } from "../graph";
import { findLevel } from "../levels";
import { square } from "./utils";

const { graph } = buildZoneGraph([...square("left", 0, 0), ...square("right", 96, 96)], { levels: 3 });

describe("findLevel", () => {
  it("finds the closest level that is not above the zoom", () => {
    const levels = [1, 1.4, 1.5, 2, 100].map((zoom) => findLevel(graph, zoom));
    expect(levels).toEqual(["A", "A", "B", "C", "C"]);
  });
});
