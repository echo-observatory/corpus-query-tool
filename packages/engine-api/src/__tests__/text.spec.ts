import { describe, expect, it } from "vitest";

import { formatForAgents } from "../text";

const query = { tool: "search_claims", params: { limit: 1 } };

describe("formatForAgents", () => {
  it("writes the query and the result, and no other field", () => {
    const response = { ok: true as const, query, selection: ["claim-1"], result: { total: 1 } };
    expect(formatForAgents(response)).toBe(
      '{"query":{"tool":"search_claims","params":{"limit":1}},"result":{"total":1}}',
    );
  });

  it("starts with a link when there is a GUI", () => {
    const response = { ok: true as const, query, result: { total: 1 } };
    expect(formatForAgents(response, "http://localhost:5173/")).toBe(
      '{"link":"http://localhost:5173/#?tool=search_claims&limit=1",' +
        '"query":{"tool":"search_claims","params":{"limit":1}},"result":{"total":1}}',
    );
  });

  it("adds a public link with the release hash, when there is a public GUI", () => {
    const response = { ok: true as const, query, result: { total: 1 } };
    const publicGui = { url: "https://example.org/corpus/", release: "abc" };
    expect(formatForAgents(response, "http://localhost:5173/", publicGui)).toBe(
      '{"link":"http://localhost:5173/#?tool=search_claims&limit=1",' +
        '"public_link":"https://example.org/corpus/#?tool=search_claims&limit=1&release=abc",' +
        '"query":{"tool":"search_claims","params":{"limit":1}},"result":{"total":1}}',
    );
  });

  it("writes errors as they are, without a link", () => {
    const response = { ok: false as const, query, error: "Failed." };
    expect(formatForAgents(response)).toBe("Failed.");
    expect(formatForAgents(response, "http://localhost:5173/")).toBe("Failed.");
  });
});
