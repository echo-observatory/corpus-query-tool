import type { Engine } from "@corpus-query-tool/engine-api";

// An engine with one tool, that echoes its params, or fails on "fail".
export const echoEngine: Engine = {
  describe: () => [
    {
      name: "echo",
      description: "Echoes its params.",
      inputSchema: { type: "object", properties: { fail: { type: "boolean" } } },
    },
  ],
  run: async (query) =>
    query.params.fail ? { ok: false, query, error: "Failed." } : { ok: true, query, result: { echo: query.params } },
};
