import type { ReleaseEngine, ToolName } from "@corpus-query-tool/engine";

import { actorsList } from "./actors_list";
import { claimsList } from "./claims_list";
import { claimsMap } from "./claims_map";
import { claimsTimeSeries } from "./claims_time_series";
import { corpusDescription } from "./corpus_description";
import type { ToolView } from "./tool";

// One view per tool of the engine: a new tool does not build without its own.
// The map comes first: it is what sets this tool apart.
export const TOOL_VIEWS: { [N in ToolName]: ToolView<N> } = {
  claims_map: claimsMap,
  claims_list: claimsList,
  actors_list: actorsList,
  claims_time_series: claimsTimeSeries,
  corpus_description: corpusDescription,
};

/**
 * The tools of the release, in the order of TOOL_VIEWS, with their views.
 */
export function listTools(engine: ReleaseEngine) {
  const names = new Set(engine.describe().map(({ name }) => name));
  return (Object.keys(TOOL_VIEWS) as ToolName[])
    .filter((name) => names.has(name))
    .map((name) => ({ name, ...TOOL_VIEWS[name] }));
}
