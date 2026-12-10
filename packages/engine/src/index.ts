import type { Engine, EngineHost, Query } from "@corpus-query-tool/engine-api";

import { type Claim, type ClaimMap, loadCorpus } from "./corpus";
import { TOOLS, type ToolName, type ToolQuery, type ToolResponse, isToolName } from "./tools";

export type { Claim, ClaimMap, MapPoint } from "./corpus";
export { FILTER_NAMES } from "./filters";
export { isResultOf } from "./tools";
export { MAX_TOP, checkScale } from "./tools/claimsTimeSeries";
export { SCALES, type Scale, getBinEnd } from "./time";
export { formatViewport, parseViewport, type Viewport } from "./viewport";
export { getViewportLevel } from "./zones";
export type { ToolInput, ToolName, ToolParams, ToolQuery, ToolResponse, ToolResult } from "./tools";

/**
 * The engine of this release, typed with its own tools. Programs that embed
 * this release (the GUI, Mode A) use it. For the stable type that works with
 * any release, see Engine in engine-api.
 */
export interface ReleaseEngine extends Engine {
  /**
   * All claims, keyed by id. The GUI shows them on the map.
   */
  claims: Map<string, Claim>;

  /**
   * All claims and zones of the map, whatever the query. The GUI draws them.
   */
  map: ClaimMap;

  /**
   * Runs a query written in code: its params and its response are typed for
   * its tool.
   */
  run<N extends ToolName>(query: ToolQuery<N>): Promise<ToolResponse<N>>;

  /**
   * Runs any query, for instance from a link or an MCP call. It is validated
   * at runtime, and its response is typed as a response of any tool.
   */
  runAny(query: Query): Promise<ToolResponse<ToolName>>;
}

export async function createEngine(host: EngineHost): Promise<ReleaseEngine> {
  const corpus = await loadCorpus(host);
  const tools = Object.values(TOOLS).filter((tool) => corpus.dated || !tool.datedOnly);
  const names = tools.map((tool) => tool.name);

  async function runAny(query: Query): Promise<ToolResponse<ToolName>> {
    if (!isToolName(query.tool) || !names.includes(query.tool)) {
      return { ok: false, query, error: `Unknown tool "${query.tool}". Available tools: ${names.join(", ")}.` };
    }
    return TOOLS[query.tool].run(corpus, query.params);
  }

  function run<N extends ToolName>(query: ToolQuery<N>): Promise<ToolResponse<N>> {
    // Sound: the tool N answers with a ToolResponse<N>, but TypeScript cannot
    // follow N through the TOOLS lookup.
    return runAny(query) as Promise<ToolResponse<N>>;
  }

  return {
    claims: new Map(corpus.claims.map((claim) => [claim.id, claim])),
    map: corpus.map,
    describe: () => tools.map((tool) => tool.define(corpus)),
    run,
    runAny,
  };
}
