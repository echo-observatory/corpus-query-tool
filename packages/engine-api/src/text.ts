import type { EngineResult } from "./index";
import { encodeLink } from "./links";

// A public GUI, and the hash of its release: the one the query ran on.
export interface PublicGui {
  url: string;
  release: string;
}

/**
 * Writes a response as the text agents get over MCP. The GUI also shows it, so
 * that humans can check exactly what an agent saw.
 *
 * With the URL of a GUI, the text starts with a link to the same query there.
 * With a public GUI, it also has a public link.
 */
export function formatForAgents(response: EngineResult, guiUrl?: string, publicGui?: PublicGui): string {
  if (!response.ok) return response.error;
  // Only these fields: engines may return others, which are for their GUI.
  const { query, result } = response;
  const link = guiUrl === undefined ? undefined : guiUrl + encodeLink({ query });
  const publicLink =
    publicGui === undefined ? undefined : publicGui.url + encodeLink({ query, release: publicGui.release });
  return JSON.stringify({ link, public_link: publicLink, query, result });
}
