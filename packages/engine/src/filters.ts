import { z } from "zod";

import type { Claim, Corpus } from "./corpus";
import { searchQuery, searchRows } from "./search";

/**
 * Accepts a list or a single value, since links write lists of one value as a
 * single value. Gives a sorted list without duplicates. An empty list does not
 * filter anything.
 */
export function listOf<Item extends string | number>(
  item: z.ZodType<Item, Item>,
  compare?: (a: Item, b: Item) => number,
) {
  return z
    .preprocess(
      (value: Item | Item[]) => (Array.isArray(value) ? value : [value]),
      z.array(item).transform((items) => [...new Set(items)].sort(compare)),
    )
    .default([]);
}

/**
 * A substring to find, case-insensitive. Gives it trimmed and lowercased, or
 * undefined if it is empty, so that defineTool leaves it out of the canonical
 * query.
 */
export function substring() {
  return z
    .string()
    .trim()
    .toLowerCase()
    .transform((text) => (text === "" ? undefined : text))
    .optional();
}

/**
 * The params that select claims. defineTool adds them to all tools, so
 * that a selection carries over from one tool to another.
 */
export const FILTERS = {
  q: searchQuery().describe(
    "Full-text search, in the Lucene-like liqe syntax. Terms match substrings of the text of claims or of the " +
      "name of their actor, ignoring case and accents. Space-separated terms must all match, " +
      '"carbon tax" matches a phrase. AND, OR, NOT, - and parentheses combine terms. actor:apple or text:tax ' +
      "searches one field. regul* is a wildcard, /reg(ul|ex)/ a regex. Texts are rephrasings in English: " +
      "this matches their exact words, it is not a semantic search.",
  ),
  actor: listOf(z.string()).describe("Actor ids. Selects the claims of any of them."),
  zone: listOf(z.string()).describe('Zones of the claim map, such as "A1". Selects the claims in any of them.'),
  cluster: listOf(z.coerce.number<number>().int(), (a, b) => a - b).describe(
    "Cluster numbers. Selects the claims in any of them. -1 is for claims in no cluster.",
  ),
  from: z.iso
    .date()
    .optional()
    .describe("Date, as YYYY-MM-DD. Selects the claims made on that day or later. Claims without dates never match."),
  to: z.iso
    .date()
    .optional()
    .describe("Date, as YYYY-MM-DD. Selects the claims made on that day or earlier. Claims without dates never match."),
};

// The filters that a corpus without dates does not have.
export const DATE_FILTERS = { from: true, to: true } as const;

export const FILTER_NAMES = Object.keys(FILTERS);

export type Filters = z.output<z.ZodObject<typeof FILTERS>>;

/**
 * Checks what depends on the corpus. Returns an error message, or null.
 */
export function checkFilters({ map }: Corpus, { zone }: Filters): string | null {
  const unknown = zone.filter((name) => !map.zoneGraph.hasNode(name));
  if (unknown.length === 0) return null;
  return `"zone": Unknown zones: ${unknown.join(", ")}. Zone names are a level and a number, such as "A1".`;
}

/**
 * Selects the claims that match all filters.
 */
export function selectClaims(
  { claims, searchRows: rows, map }: Corpus,
  { q, actor, zone, cluster, from, to }: Filters,
): Claim[] {
  const matches = q === undefined ? null : searchRows(rows, q);
  return claims.filter((claim, index) => {
    // A claim matches if its date range overlaps [from, to]. Dates as
    // YYYY-MM-DD compare as plain strings.
    if (from !== undefined && (claim.to === null || claim.to < from)) return false;
    if (to !== undefined && (claim.from === null || claim.from > to)) return false;

    if (matches !== null && !matches.has(rows[index])) return false;
    if (actor.length > 0 && !actor.includes(claim.actor.id)) return false;

    const point = map.points.get(claim.id)!;
    if (zone.length > 0 && !zone.some((name) => point.zones.includes(name))) return false;
    if (cluster.length > 0 && !cluster.includes(point.cluster)) return false;
    return true;
  });
}
