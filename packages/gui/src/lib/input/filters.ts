import type { Query } from "@corpus-query-tool/engine-api";

/**
 * The common filters of a query, of the given names (those of the engine), but
 * the one named by except: a filter input ranks its options by the claims that
 * the other filters select.
 */
export function getFilters(names: string[], query: Query | null, except?: string): Query["params"] {
  const params: Query["params"] = {};
  for (const name of names) {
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
 * The number of filters, of the given names, that a query sets.
 */
export function countFilters(names: string[], query: Query): number {
  return Object.values(getFilters(names, query)).filter(isSet).length;
}

// A value as text, or null if it is empty or set to its default: the same
// value, as a form reads it or as the engine gives it back.
function normalize(value: Query["params"][string] | undefined, fallback: unknown): string | null {
  if (!isSet(value)) return null;
  const values = (Array.isArray(value) ? value : [value]).map(String);
  if (fallback !== undefined && values.join() === [fallback].flat().map(String).join()) return null;
  return JSON.stringify(values);
}

/**
 * The names of the params whose values differ between two sets of params of a
 * tool, sorted. Defaults are the default values of its params, by name.
 */
export function changedParams(a: Query["params"], b: Query["params"], defaults: Record<string, unknown>): string[] {
  const names = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  return names.filter((name) => normalize(a[name], defaults[name]) !== normalize(b[name], defaults[name]));
}
