import type { Query } from "@corpus-query-tool/engine-api";

/**
 * Writes the text that a user gives to an agent, for it to run a query. The
 * query should be canonical: the agent then gets exactly the same result.
 */
export function writeAgentPrompt({ tool, params }: Query): string {
  return `Call the tool ${tool} with these parameters:\n${JSON.stringify(params)}`;
}
