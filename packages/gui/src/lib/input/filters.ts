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

// Whether a value is set: not empty.
function isSet(value: Query["params"][string] | undefined): boolean {
  if (value === undefined) return false;
  return Array.isArray(value) ? value.length > 0 : value !== "";
}

/**
 * The number of filters that a query sets.
 */
export function countFilters(query: Query): number {
  return Object.values(getFilters(query)).filter(isSet).length;
}

// Params as text, without those that are empty or set to their default:
// the same query, as a form reads it or as the engine gives it back.
function normalize(params: Query["params"], defaults: Record<string, unknown>): string {
  const entries: [string, string[]][] = [];
  for (const [name, value] of Object.entries(params)) {
    if (!isSet(value)) continue;
    const values = (Array.isArray(value) ? value : [value]).map(String);
    const fallback = defaults[name];
    if (fallback !== undefined && values.join() === [fallback].flat().map(String).join()) continue;
    entries.push([name, values]);
  }
  return JSON.stringify(entries.sort(([a], [b]) => (a < b ? -1 : 1)));
}

/**
 * Whether two sets of params of a tool give the same query. Defaults are the
 * default values of its params, by name.
 */
export function sameParams(a: Query["params"], b: Query["params"], defaults: Record<string, unknown>): boolean {
  return normalize(a, defaults) === normalize(b, defaults);
}
