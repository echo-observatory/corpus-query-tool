import { FILTER_NAMES } from "@corpus-query-tool/engine";
import type { Query } from "@corpus-query-tool/engine-api";

/**
 * The common filters of a query, but the one named by except: a filter input
 * ranks its options by the claims that the other filters select.
 */
export function getFilters(query: Query | null, except?: string): Query["params"] {
  const params: Query["params"] = {};
  for (const name of FILTER_NAMES) {
    const value = query?.params[name];
    if (name !== except && value !== undefined) params[name] = value;
  }
  return params;
}
