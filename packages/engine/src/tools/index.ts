import { actorsList } from "./actorsList";
import { claimsList } from "./claimsList";
import { claimsMap } from "./claimsMap";
import { claimsTimeSeries } from "./claimsTimeSeries";
import { corpusDescription } from "./corpusDescription";
import type { ToolError, ToolSuccess } from "./tool";

/**
 * The tools of this version of the engine, and their types.
 *
 * They follow the contract of engine-api: a query is a tool name and its
 * params, a response is the canonical query and a result, or an error. But
 * where engine-api only knows names and params at runtime, the types here are
 * the exact ones of this version's tools. They are not stable: they change
 * with the tools, from one version to the next.
 */

// All tools, keyed by their own name. All types below derive from it.
export const TOOLS = {
  [claimsList.name]: claimsList,
  [actorsList.name]: actorsList,
  [claimsMap.name]: claimsMap,
  [claimsTimeSeries.name]: claimsTimeSeries,
  [corpusDescription.name]: corpusDescription,
};
type Tools = typeof TOOLS;

// The name of a tool, such as "claims_list".
export type ToolName = keyof Tools;

// The params callers send to the tool N, before defaults.
export type ToolInput<N extends ToolName> = Tools[N]["input"];

// The canonical params of the tool N, with defaults applied.
export type ToolParams<N extends ToolName> = Extract<ReturnType<Tools[N]["run"]>, { ok: true }>["query"]["params"];

// What the tool N returns for a valid query.
export type ToolResult<N extends ToolName> = Extract<ReturnType<Tools[N]["run"]>, { ok: true }>["result"];

// A query for the tool N. With N = ToolName, a query for any tool.
export type ToolQuery<N extends ToolName> = {
  [K in N]: { tool: K; params: ToolInput<K> };
}[N];

// A response of the tool N, or an error. With N = ToolName, of any tool.
export type ToolResponse<N extends ToolName> =
  { [K in N]: ToolSuccess<K, ToolParams<K>, ToolResult<K>> }[N] | ToolError;

// Whether a name, from a link or an MCP call, is a known tool.
export function isToolName(name: string): name is ToolName {
  return Object.hasOwn(TOOLS, name);
}

// Whether a response is a success of the tool N, narrowing its type.
export function isResultOf<N extends ToolName>(
  response: ToolResponse<ToolName>,
  tool: N,
): response is Extract<ToolResponse<ToolName>, { ok: true; query: { tool: N } }> {
  return response.ok && response.query.tool === tool;
}
