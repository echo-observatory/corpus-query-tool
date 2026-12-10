import { describe, expect, it } from "vitest";

import { writeAgentPrompt } from "../agentPrompt";

describe("writeAgentPrompt", () => {
  it("writes the tool and its params, as the agent must send them", () => {
    const query = { tool: "claims_map", params: { zone: ["A1"], cluster: [], viewport: "35,50,20" } };
    expect(writeAgentPrompt(query)).toBe(
      'Call the tool claims_map with these parameters:\n{"zone":["A1"],"cluster":[],"viewport":"35,50,20"}',
    );
  });
});
