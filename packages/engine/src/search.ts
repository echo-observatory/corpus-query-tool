import { type ExpressionToken, type LiqeQuery, type TagToken, filter, parse, serialize } from "liqe";
import { z } from "zod";

/**
 * The fields of a claim that the full-text search looks into, lowercased and
 * without accents. A term without a field looks into all of them.
 */
export interface SearchRow {
  text: string;
  // The name of the actor
  actor: string;
}

const FIELDS = ["text", "actor"];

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

function foldTag(tag: TagToken): TagToken {
  // Fields are texts: the other operators compare numbers.
  if (tag.operator && tag.operator.operator !== ":") {
    throw new Error(`Unsupported operator "${tag.operator.operator}", fields only take ":"`);
  }
  let field = tag.field;
  if (field.type === "Field") {
    const name = field.name.toLowerCase();
    if (!FIELDS.includes(name)) throw new Error(`Unknown field "${field.name}", fields are ${FIELDS.join(", ")}`);
    field = { ...field, name, path: [name] };
  }
  return { ...tag, field, expression: foldExpression(tag.expression) };
}

function foldQuery(query: LiqeQuery): LiqeQuery {
  switch (query.type) {
    case "LogicalExpression":
      return { ...query, left: foldQuery(query.left), right: foldQuery(query.right) };
    case "UnaryOperator":
      return { ...query, operand: foldQuery(query.operand) };
    case "ParenthesizedExpression":
      return { ...query, expression: foldQuery(query.expression) };
    case "Tag":
      return foldTag(query);
    case "EmptyExpression":
      return query;
  }
}

// Throws on invalid queries.
function readQuery(query: string): LiqeQuery {
  return foldQuery(parse(removeAccents(query)));
}

/**
 * A full-text search query, in the liqe syntax. Gives it trimmed, lowercased
 * and without accents, or undefined if it is empty, so that defineTool leaves
 * it out of the canonical query.
 */
export function searchQuery() {
  return z
    .string()
    .trim()
    .transform((query, context) => {
      if (query === "") return undefined;
      try {
        return serialize(readQuery(query));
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
 * The rows that match a query, as given by searchQuery.
 */
export function searchRows(rows: SearchRow[], query: string): Set<SearchRow> {
  return new Set(filter(readQuery(query), rows));
}
