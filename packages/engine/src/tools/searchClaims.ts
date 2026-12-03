import { z } from "zod";

import { defineTool } from "./tool";

const MAX_LIMIT = 50;

export const searchClaims = defineTool({
  name: "search_claims",
  description:
    "Lists the claims that match all filters, page by page. Returns their number and at most `limit` claims, " +
    "each with its id, text, actor and dates.",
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
  execute: (_corpus, selection, { offset, limit }) => {
    // TODO: Sort claims by date, then id
    return { total: selection.length, claims: selection.slice(offset, offset + limit) };
  },
});
