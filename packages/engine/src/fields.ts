/**
 * The corpus's own fields: the columns of the release beyond those the engine
 * always reads. The tools know them only from their description in
 * data/corpus.json: their type and constraints say how to use them, never
 * their names.
 */

// A field as data/corpus.json describes it.
export interface FieldDescription {
  name: string;
  // The snapshot field, as "resource.field": descriptions name fields so
  source: string;
  type: string;
  description: string;
  purpose: "analysis" | "method";
  // As the snapshot declares them: enum, required, minimum and maximum
  constraints?: { enum?: unknown[]; required?: boolean; minimum?: number; maximum?: number };
}

export type FieldValue = string | number | boolean | unknown[] | Record<string, unknown> | null;

/**
 * How the tools use a field:
 * - filter: a category, a string with an enum or a boolean. It is a filter
 *   of all tools, and claims_time_series groups by it.
 * - search: any other string. The full-text search looks into it by name.
 * - result: anything else. It is only returned.
 */
export type FieldUse = "filter" | "search" | "result";

export interface CorpusField {
  table: "claims" | "actors";
  // The release column
  name: string;
  // Its name as a filter, a search field or a group: the column's for claims,
  // with "actor_" before it for actors
  param: string;
  type: string;
  use: FieldUse;
  // For filters: the values the filter takes, without NO_VALUE
  values: string[];
  description: string;
  source: string;
}

// The value of a filter for claims without a value, and of the actor kind for
// actors without a kind.
export const NO_VALUE = "none";

// The columns that every release has: they are not the corpus's own.
export const STANDARD_COLUMNS = {
  claims: ["id", "actor", "text", "from", "to"],
  actors: ["id", "name"],
};

/**
 * The params of all tools, the common filters included: a field may not take
 * one of their names. A test checks that the tools have no other params.
 */
export const RESERVED_PARAMS = [
  // Common filters
  "q",
  "actor",
  "zone",
  "cluster",
  "from",
  "to",
  // Params of tools
  "offset",
  "limit",
  "sort",
  "fields",
  "name",
  "viewport",
  "group_by",
  "top",
  "hide",
  "total",
  "range",
  "scale",
];

function useOf({ type, constraints }: FieldDescription): FieldUse {
  if (type === "boolean") return "filter";
  if (type !== "string") return "result";
  return constraints?.enum ? "filter" : "search";
}

function valuesOf({ type, constraints }: FieldDescription): string[] {
  if (type === "boolean") return ["false", "true"];
  return (constraints?.enum ?? []).map(String);
}

/**
 * Lists the corpus's own fields, in the order of the description: claims,
 * then actors.
 */
export function listFields(fields: { claims: FieldDescription[]; actors: FieldDescription[] }): CorpusField[] {
  const list: CorpusField[] = [];
  for (const table of ["claims", "actors"] as const) {
    for (const field of fields[table]) {
      if (STANDARD_COLUMNS[table].includes(field.name)) continue;
      list.push({
        table,
        name: field.name,
        param: table === "claims" ? field.name : `actor_${field.name}`,
        type: field.type,
        use: useOf(field),
        values: valuesOf(field),
        description: field.description,
        source: field.source,
      });
    }
  }
  return list;
}

/**
 * Says why fields can't be used under their names, or null if they can. Each
 * field has a param name: it may not be the name of a param of a tool, nor that
 * of another field. A filter's values may not include NO_VALUE, which stands
 * for claims without a value. The builder refuses such a snapshot, and the
 * engine such a release.
 */
export function checkFields(fields: CorpusField[]): string | null {
  const seen = new Map<string, CorpusField>();
  for (const field of fields) {
    if (RESERVED_PARAMS.includes(field.param)) {
      return (
        `The field "${field.source}" would be the param "${field.param}", which the tools already have. ` +
        "Rename it in the snapshot."
      );
    }
    const other = seen.get(field.param);
    if (other) {
      return (
        `The fields "${other.source}" and "${field.source}" would both be the param "${field.param}". ` +
        "Rename one of them in the snapshot."
      );
    }
    seen.set(field.param, field);
    if (field.use === "filter" && field.values.includes(NO_VALUE)) {
      return (
        `The field "${field.source}" has the value "${NO_VALUE}", which its filter takes for claims without a ` +
        "value. Use another value in the snapshot."
      );
    }
  }
  return null;
}

// Table Schema's default values of booleans, which the snapshot may not change.
const TRUE_VALUES = ["true", "True", "TRUE", "1"];
const FALSE_VALUES = ["false", "False", "FALSE", "0"];

/**
 * Reads a value of a release column by the type of its field. An empty cell
 * is null.
 */
export function parseValue(type: string, text: string | undefined): FieldValue {
  if (text === undefined || text === "") return null;
  switch (type) {
    case "integer":
    case "number":
      return Number(text);
    case "boolean":
      if (TRUE_VALUES.includes(text)) return true;
      if (FALSE_VALUES.includes(text)) return false;
      return text;
    case "array":
    case "object":
      try {
        return JSON.parse(text) as unknown[] | Record<string, unknown>;
      } catch {
        return text;
      }
    default:
      // Strings, and dates and times, which compare as strings
      return text;
  }
}

/**
 * The value of a field as its filter takes it: NO_VALUE for null.
 */
export function filterValueOf(value: FieldValue): string {
  return value === null ? NO_VALUE : String(value);
}
