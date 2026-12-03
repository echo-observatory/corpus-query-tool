import type { EngineResult } from "./index";

/**
 * Writes a response as the text agents get over MCP. The GUI also shows it, so
 * that humans can check exactly what an agent saw.
 */
// TODO: add the local and public links
export function formatForAgents(response: EngineResult): string {
  if (!response.ok) return response.error;
  // Only these fields: engines may return others, which are for their GUI.
  return JSON.stringify({ query: response.query, result: response.result });
}
