import { describe, expect, it } from "vitest";

import { changedParams, countFilters } from "../filters";

describe("countFilters", () => {
  it("counts the filters that are set, and nothing else", () => {
    const query = {
      tool: "claims_map",
      params: {
        q: "AI",
        actor: ["a", "b"],
        zone: [],
        from: "2020-01-01",
        articulation: ["explicit"],
        viewport: "35,50,20",
      },
    };
    expect(countFilters(["q", "actor", "zone", "from", "articulation"], query)).toBe(4);
    expect(countFilters(["q", "actor", "zone", "from"], query)).toBe(3);
  });
});

describe("changedParams", () => {
  const defaults = { sort: "-date", offset: 0, actor: [] };

  it("ignores empty values, defaults, order and types", () => {
    expect(
      changedParams({ cluster: [0, 1], sort: "-date", offset: 0, actor: [], q: "" }, { cluster: ["0", "1"] }, defaults),
    ).toEqual([]);
  });

  it("names the changed values", () => {
    expect(changedParams({ sort: "date" }, {}, defaults)).toEqual(["sort"]);
    expect(changedParams({ q: "a", cluster: ["0"] }, { cluster: ["0", "1"], actor: ["x"] }, defaults)).toEqual([
      "actor",
      "cluster",
      "q",
    ]);
  });
});
