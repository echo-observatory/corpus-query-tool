import { type ExpressionToken, type LiqeQuery, type TagToken, filter, parse, serialize } from "liqe";
import { z } from "zod";

/**
 * The fields of a claim that the full-text search looks into, lowercased and
 * without accents: its text, the name of its actor, and the corpus's own
 * text fields, by their param names. Empty for null.
 */
export type SearchRow = { text: string; actor: string } & Record<string, string>;

// The fields that a term without a field looks into.
const DEFAULT_FIELDS = ["text", "actor"];

function removeAccents(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "");
}

/**
 * Lowercases and removes accents, so that the search ignores both.
 */
export function foldText(text: string): string {
  return removeAccents(text).toLowerCase();
}

function foldExpression(expression: ExpressionToken): ExpressionToken {
  switch (expression.type) {
    case "LiteralExpression":
      // liqe reads some words as numbers, booleans or null: here, all values
      // are texts. Quoted ones too are case-insensitive.
      return { ...expression, value: String(expression.value).toLowerCase() };
    case "RegexExpression": {
      // Lowercasing a regex would change its meaning, such as \W to \w: the
      // i flag makes it case-insensitive instead.
      const [, pattern, flags] = /^\/(.+)\/([a-z]*)$/s.exec(expression.value) ?? [];
      if (pattern === undefined) throw new Error(`Invalid regex ${expression.value}`);
      const foldedFlags = flags.includes("i") ? flags : `${flags}i`;
      // Throws on invalid regexes now, rather than while filtering.
      new RegExp(pattern, foldedFlags);
      return { ...expression, value: `/${pattern}/${foldedFlags}` };
    }
    case "RangeExpression": {
      const { min, max } = expression.range;
      return { ...expression, range: { ...expression.range, min: foldBound(min), max: foldBound(max) } };
    }
    case "EmptyExpression":
      return expression;
  }
}

function foldBound(bound: string | number): string | number {
  return typeof bound === "string" ? bound.toLowerCase() : bound;
}

function foldTag(tag: TagToken, fields: string[]): TagToken {
  // Fields are texts: the other operators compare numbers.
  if (tag.operator && tag.operator.operator !== ":") {
    throw new Error(`Unsupported operator "${tag.operator.operator}", fields only take ":"`);
  }
  let field = tag.field;
  if (field.type === "Field") {
    const name = field.name.toLowerCase();
    if (!fields.includes(name)) throw new Error(`Unknown field "${field.name}", fields are ${fields.join(", ")}`);
    field = { ...field, name, path: [name] };
  }
  return { ...tag, field, expression: foldExpression(tag.expression) };
}

function foldQuery(query: LiqeQuery, fields: string[]): LiqeQuery {
  switch (query.type) {
    case "LogicalExpression":
      return { ...query, left: foldQuery(query.left, fields), right: foldQuery(query.right, fields) };
    case "UnaryOperator":
      return { ...query, operand: foldQuery(query.operand, fields) };
    case "ParenthesizedExpression":
      return { ...query, expression: foldQuery(query.expression, fields) };
    case "Tag":
      return foldTag(query, fields);
    case "EmptyExpression":
      return query;
  }
}

// Throws on invalid queries. Fields are those of the corpus, defaults first.
function readQuery(query: string, fields: string[]): LiqeQuery {
  return foldQuery(parse(removeAccents(query)), fields);
}

// Where the query does not say: the nodes built below are not in its text.
const NOWHERE = { start: 0, end: 0 };

/**
 * Makes terms without a field look into the default fields only: liqe would
 * look into all fields of the rows, the corpus's own too.
 */
function scopeTerms(query: LiqeQuery): LiqeQuery {
  switch (query.type) {
    case "LogicalExpression":
      return { ...query, left: scopeTerms(query.left), right: scopeTerms(query.right) };
    case "UnaryOperator":
      return { ...query, operand: scopeTerms(query.operand) };
    case "ParenthesizedExpression":
      return { ...query, expression: scopeTerms(query.expression) };
    case "Tag": {
      if (query.field.type !== "ImplicitField") return query;
      const tags = DEFAULT_FIELDS.map((name): TagToken => ({
        ...query,
        field: { type: "Field", name, path: [name], quoted: false, location: NOWHERE },
        operator: { type: "ComparisonOperator", operator: ":", location: NOWHERE },
      }));
      const [first, ...others] = tags;
      const either = others.reduce<LiqeQuery>(
        (left, right) => ({
          type: "LogicalExpression",
          operator: { type: "BooleanOperator", operator: "OR", location: NOWHERE },
          left,
          right,
          location: NOWHERE,
        }),
        first,
      );
      return { type: "ParenthesizedExpression", expression: either, location: NOWHERE };
    }
    case "EmptyExpression":
      return query;
  }
}

/**
 * A full-text search query, in the liqe syntax, over the default fields and
 * the given ones. Gives it trimmed, lowercased and without accents, or
 * undefined if it is empty, so that defineTool leaves it out of the canonical
 * query.
 */
export function searchQuery(fields: string[] = []) {
  const all = [...DEFAULT_FIELDS, ...fields];
  return z
    .string()
    .trim()
    .transform((query, context) => {
      if (query === "") return undefined;
      try {
        return serialize(readQuery(query, all));
      } catch (error) {
        const reason = (error as Error).message.replace(/\.$/, "");
        // Punctuation out of quotes is the most common cause of syntax errors.
        const message = `Invalid query (${reason}). Quote terms with punctuation, such as "it's"`;
        context.issues.push({ code: "custom", message, input: query });
        return z.NEVER;
      }
    })
    .optional();
}

/**
 * The rows that match a query, as given by searchQuery with the same fields.
 */
export function searchRows(rows: SearchRow[], query: string, fields: string[] = []): Set<SearchRow> {
  return new Set(filter(scopeTerms(readQuery(query, [...DEFAULT_FIELDS, ...fields])), rows));
}
