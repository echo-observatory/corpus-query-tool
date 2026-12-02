import type { Query } from "./index";

/**
 * The hash of a link: a query, and the release hash for public links.
 * Read back by decodeLink, from a GUI's location.hash.
 */
export interface Link {
  query: Query;
  // Only in public links: the hash of the release the query ran on.
  release?: string;
}

/**
 * Writes a link as a URL hash, such as "#?tool=search_claims&offset=0".
 * The query should be canonical, so that a query always gives the same link.
 * Lists are written as repeated keys, and all values as strings.
 */
export function encodeLink({ query, release }: Link): string {
  const search = new URLSearchParams();
  search.append("tool", query.tool);

  for (const [name, value] of Object.entries(query.params)) {
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      search.append(name, String(item));
    }
  }

  if (release !== undefined) search.append("release", release);

  return `#?${search.toString()}`;
}

/**
 * Reads a URL hash written by encodeLink. Returns null if it names no tool.
 * All values come back as strings: the engine converts them. A key that
 * appears once gives a string, a repeated key gives a list.
 */
export function decodeLink(hash: string): Link | null {
  const search = new URLSearchParams(hash.replace(/^#/, ""));

  const tool = search.get("tool");
  if (tool === null) return null;

  const params: Query["params"] = {};
  for (const name of new Set(search.keys())) {
    if (name === "tool" || name === "release") continue;
    const values = search.getAll(name);
    params[name] = values.length === 1 ? values[0] : values;
  }

  const release = search.get("release");
  return release === null ? { query: { tool, params } } : { query: { tool, params }, release };
}
