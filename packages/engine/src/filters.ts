import { z } from "zod";

import { type Claim, type Corpus, getFieldValue } from "./corpus";
import { type CorpusField, NO_VALUE, filterValueOf } from "./fields";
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

const SEARCH_DESCRIPTION =
  "Full-text search, in the Lucene-like liqe syntax. Terms match substrings of the text of claims or of the " +
  "name of their actor, ignoring case and accents. Space-separated terms must all match, " +
  '"carbon tax" matches a phrase. AND, OR, NOT, - and parentheses combine terms. actor:apple or text:tax ' +
  "searches one field. regul* is a wildcard, /reg(ul|ex)/ a regex. Texts are rephrasings in English: " +
  "this matches their exact words, it is not a semantic search.";

/**
 * The params that select claims in any corpus. defineTool adds them to all
 * tools, so that a selection carries over from one tool to another, with
 * those of the corpus's own fields (see filtersOf).
 */
export const FILTERS = {
  q: searchQuery().describe(SEARCH_DESCRIPTION),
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

export type Filters = z.output<z.ZodObject<typeof FILTERS>>;

function quote(values: string[]): string {
  return values.map((value) => `"${value}"`).join(", ");
}

// The filter of a field with categories.
function fieldFilter({ table, values, description }: CorpusField) {
  const whose = table === "claims" ? "claims with" : "claims whose actor has";
  const without = table === "claims" ? "claims" : "actors";
  return listOf(z.enum(values.concat(NO_VALUE) as [string, ...string[]])).describe(
    `${table === "actors" ? "Of the actor: " : ""}${description} Selects the ${whose} any of these values: ` +
      `${quote(values)}, or "${NO_VALUE}" for ${without} without one.`,
  );
}

// The filters of each corpus, built once: tools build their schemas on each
// query.
const cache = new WeakMap<Corpus, typeof FILTERS & Record<string, z.ZodType>>();

/**
 * The filters of a corpus: those of any corpus, a search that also looks into
 * the corpus's own text fields, and one filter per field with categories,
 * named after it.
 */
export function filtersOf(corpus: Corpus) {
  const cached = cache.get(corpus);
  if (cached) return cached;
  const { fields } = corpus;
  const searched = fields.filter(({ use }) => use === "search").map(({ param }) => param);
  let description = SEARCH_DESCRIPTION;
  if (searched.length > 0) {
    description +=
      ` Fields of this corpus that only a field search looks into: ${searched.join(", ")}, ` +
      "such as context:tax. corpus_description says what they hold.";
  }
  const filters: Record<string, z.ZodType> = { ...FILTERS, q: searchQuery(searched).describe(description) };
  for (const field of fields) {
    if (field.use === "filter") filters[field.param] = fieldFilter(field);
  }
  const result = filters as typeof FILTERS & Record<string, z.ZodType>;
  cache.set(corpus, result);
  return result;
}

/**
 * The names of the filters of a corpus, in the order of filtersOf.
 */
export function filterNamesOf(corpus: Corpus): string[] {
  return Object.keys(filtersOf(corpus));
}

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
export function selectClaims(corpus: Corpus, filters: Filters): Claim[] {
  const { claims, searchRows: rows, map, fields } = corpus;
  const { q, actor, zone, cluster, from, to } = filters;
  const searched = fields.filter(({ use }) => use === "search").map(({ param }) => param);
  const matches = q === undefined ? null : searchRows(rows, q, searched);
  // The fields with categories that are filtered on, and their values
  const values = new Map<CorpusField, string[]>();
  for (const field of fields) {
    const value = (filters as Record<string, unknown>)[field.param];
    if (field.use === "filter" && Array.isArray(value) && value.length > 0) values.set(field, value);
  }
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

    for (const [field, accepted] of values) {
      if (!accepted.includes(filterValueOf(getFieldValue(claim, field)))) return false;
    }
    return true;
  });
}
