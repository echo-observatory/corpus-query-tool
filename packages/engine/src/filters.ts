import { z } from "zod";

import type { Claim, Corpus } from "./corpus";

/**
 * Accepts a list or a single value, since links write lists of one value as a
 * single value. Gives a sorted list without duplicates. An empty list does not
 * filter anything.
 */
function listOf<Item extends string | number>(item: z.ZodType<Item, Item>, compare?: (a: Item, b: Item) => number) {
  return z
    .preprocess(
      (value: Item | Item[]) => (Array.isArray(value) ? value : [value]),
      z.array(item).transform((items) => [...new Set(items)].sort(compare)),
    )
    .default([]);
}

/**
 * The params that select claims. defineTool adds them to all tools, so
 * that a selection carries over from one tool to another.
 */
// TODO: text, actor, actor_name, from and to
export const FILTERS = {
  zone: listOf(z.string()).describe('Zones of the claim map, such as "A1". Selects the claims in any of them.'),
  cluster: listOf(z.coerce.number<number>().int(), (a, b) => a - b).describe(
    "Cluster numbers. Selects the claims in any of them. -1 is for claims in no cluster.",
  ),
};

export const FILTER_NAMES = Object.keys(FILTERS);

export type Filters = { [Name in keyof typeof FILTERS]: z.output<(typeof FILTERS)[Name]> };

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
export function selectClaims({ claims, map }: Corpus, { zone, cluster }: Filters): Claim[] {
  return claims.filter(({ id }) => {
    const point = map.points.get(id)!;
    if (zone.length > 0 && !zone.some((name) => point.zones.includes(name))) return false;
    if (cluster.length > 0 && !cluster.includes(point.cluster)) return false;
    return true;
  });
}
