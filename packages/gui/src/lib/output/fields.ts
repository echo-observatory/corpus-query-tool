import { type CorpusField, type FieldValue, NO_VALUE } from "@corpus-query-tool/engine";

/**
 * The label of a field of the corpus, from its param: "actor_kind" gives
 * "Actor kind".
 */
export function getFieldLabel(param: string): string {
  const words = param.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The label of a value of a filter, as a link gives it: NO_VALUE gives "No
 * actor kind".
 */
export function getValueLabel(param: string, value: string): string {
  if (value === NO_VALUE) return `No ${getFieldLabel(param).toLowerCase()}`;
  return value;
}

/**
 * The corpus's own fields of claims, as a claim shows them: its short version
 * as a heading, its categories as badges, and its texts as lines below.
 */
export function getClaimFields(fields: CorpusField[]) {
  const own = fields.filter(({ table }) => table === "claims");
  return {
    short: own.find(({ name, use }) => name === "text_short" && use === "search"),
    categories: own.filter(({ use }) => use === "filter"),
    texts: own.filter(({ name, use }) => name !== "text_short" && use === "search"),
  };
}

/**
 * The text of a value, or null for no value.
 */
export function formatValue(value: FieldValue): string | null {
  if (value === null) return null;
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
