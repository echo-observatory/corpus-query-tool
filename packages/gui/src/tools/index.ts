import type { ToolName } from "@corpus-query-tool/engine";

import { mapClaims } from "./map_claims";
import { searchActors } from "./search_actors";
import { searchClaims } from "./search_claims";
import type { ToolView } from "./tool";

// One view per tool of the engine: a new tool does not build without its own.
export const TOOL_VIEWS: { [N in ToolName]: ToolView<N> } = {
  search_claims: searchClaims,
  search_actors: searchActors,
  map_claims: mapClaims,
};
