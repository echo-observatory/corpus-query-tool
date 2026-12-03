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

  it("writes errors as they are", () => {
    expect(formatForAgents({ ok: false, query, error: "Failed." })).toBe("Failed.");
  });
});
