import type { ReleaseEngine, ToolName } from "@corpus-query-tool/engine";

import { mapClaims } from "./map_claims";
import { searchActors } from "./search_actors";
import { searchClaims } from "./search_claims";
import type { ToolView } from "./tool";

// One view per tool of the engine: a new tool does not build without its own.
// The map comes first: it is what sets this tool apart.
export const TOOL_VIEWS: { [N in ToolName]: ToolView<N> } = {
  map_claims: mapClaims,
  search_claims: searchClaims,
  search_actors: searchActors,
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
