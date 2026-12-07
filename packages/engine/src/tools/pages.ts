import { z } from "zod";

const MAX_LIMIT = 50;

/**
 * The params of a tool that lists items page by page.
 */
export function pageParams(items: string) {
  // coerce: links give all values as strings. <number>: the input type callers
  // see, which coerce alone leaves as unknown.
  return {
    offset: z.coerce.number<number>().int().min(0).default(0).describe(`Number of ${items} to skip.`),
    limit: z.coerce
      .number<number>()
      .int()
      .min(1)
      .default(20)
      .transform((limit) => Math.min(limit, MAX_LIMIT))
      .describe(`Number of ${items} to return, at most ${MAX_LIMIT}.`),
  };
}

// Compares as plain strings, by UTF-16 code unit, without locale: so
// "claim-10" comes before "claim-2".
export function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
