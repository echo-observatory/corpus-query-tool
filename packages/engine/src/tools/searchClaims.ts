import { z } from "zod";

import type { Claim } from "../corpus";
import { defineTool } from "./tool";

const MAX_LIMIT = 50;

// Compares as plain strings, by UTF-16 code unit, without locale: so
// "claim-10" comes before "claim-2".
function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Sorts claims by date, then by id. Without a sort, as in a corpus without
 * dates, sorts them by id only.
 */
function sortClaims(claims: Claim[], sort: "date" | "-date" | undefined): Claim[] {
  return [...claims].sort((a, b) => {
    if (sort !== undefined) {
      // Claims without dates come last, in both orders
      if (a.from === null && b.from !== null) return 1;
      if (a.from !== null && b.from === null) return -1;

      if (a.from !== null && b.from !== null && a.from !== b.from) {
        const order = compareStrings(a.from, b.from);
        if (sort === "date") return order;
        return -order;
      }
    }

    return compareStrings(a.id, b.id);
  });
}

export const searchClaims = defineTool({
  name: "search_claims",
  description:
    "Lists the claims that match all filters, page by page. Returns their number and at most `limit` claims, " +
    "each with its id, text, actor and dates.",
  datedParams: {
    sort: z
      .enum(["-date", "date"])
      .default("-date")
      .describe(
        'Order of claims: "-date" for the newest first, "date" for the oldest first. ' +
          "Claims without dates come last.",
      ),
  },
  // coerce: links give all values as strings. <number>: the input type callers
  // see, which coerce alone leaves as unknown.
  params: {
    offset: z.coerce.number<number>().int().min(0).default(0).describe("Number of claims to skip."),
    limit: z.coerce
      .number<number>()
      .int()
      .min(1)
      .default(20)
      .transform((limit) => Math.min(limit, MAX_LIMIT))
      .describe(`Number of claims to return, at most ${MAX_LIMIT}.`),
  },
  execute: (_corpus, selection, { sort, offset, limit }) => {
    const claims = sortClaims(selection, sort);
    return { total: selection.length, claims: claims.slice(offset, offset + limit) };
  },
});
