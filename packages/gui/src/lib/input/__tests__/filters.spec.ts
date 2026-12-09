import { describe, expect, it } from "vitest";

import { countFilters, sameParams } from "../filters";

describe("countFilters", () => {
  it("counts the filters that are set, and nothing else", () => {
    const query = {
      tool: "map_claims",
      params: { text: "AI", actor: ["a", "b"], zone: [], from: "2020-01-01", viewport: "35,50,20" },
    };
    expect(countFilters(query)).toBe(3);
  });
});

describe("sameParams", () => {
  const defaults = { sort: "-date", offset: 0, actor: [] };

  it("ignores empty values, defaults, order and types", () => {
    expect(
      sameParams({ cluster: [0, 1], sort: "-date", offset: 0, actor: [], text: "" }, { cluster: ["0", "1"] }, defaults),
    ).toBe(true);
  });

  it("sees a changed value", () => {
    expect(sameParams({ sort: "date" }, {}, defaults)).toBe(false);
    expect(sameParams({ cluster: ["0"] }, { cluster: ["0", "1"] }, defaults)).toBe(false);
  });
});
