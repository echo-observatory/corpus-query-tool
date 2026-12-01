import type { Engine, EngineHost } from "@corpus-query-tool/engine-api";

import { loadCorpus } from "./corpus";

export async function createEngine(host: EngineHost): Promise<Engine> {
  // TODO: Pass the corpus to the tools
  await loadCorpus(host);

  return {
    describe: () => [],
    run: async (query) => ({ ok: false, query, error: `Unknown tool "${query.tool}".` }),
  };
}
