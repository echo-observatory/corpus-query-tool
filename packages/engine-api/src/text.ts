import type { EngineResult } from "./index";
import { encodeLink } from "./links";

/**
 * Writes a response as the text agents get over MCP. The GUI also shows it, so
 * that humans can check exactly what an agent saw.
 *
 * With the URL of a GUI, the text starts with a link to the same query there.
 */
// TODO: add the public link
export function formatForAgents(response: EngineResult, guiUrl?: string): string {
  if (!response.ok) return response.error;
  // Only these fields: engines may return others, which are for their GUI.
  const { query, result } = response;
  const link = guiUrl === undefined ? undefined : guiUrl + encodeLink({ query });
  return JSON.stringify({ link, query, result });
}
