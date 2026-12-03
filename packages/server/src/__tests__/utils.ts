import type { Engine } from "@corpus-query-tool/engine-api";

// An engine with one tool, that echoes its params, or fails on "fail". Like real
// engines, its responses also have a selection, which is not for agents.
export const echoEngine: Engine = {
  describe: () => [
    {
      name: "echo",
      description: "Echoes its params.",
      inputSchema: { type: "object", properties: { fail: { type: "boolean" } } },
    },
  ],
  run: async (query) => {
    if (query.params.fail) return { ok: false, query, error: "Failed." };
    const response = { ok: true as const, query, selection: ["claim-1"], result: { echo: query.params } };
    return response;
  },
};
