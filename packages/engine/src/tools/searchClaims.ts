import { z } from "zod";

import { defineTool } from "./tool";

const MAX_LIMIT = 50;

export const searchClaims = defineTool({
  name: "search_claims",
  description:
    "Lists the claims of the corpus, page by page. Returns the number of claims and at most `limit` claims, " +
    "each with its id, text, actor and dates.",
  // coerce: links give all values as strings. <number>: the input type callers
  // see, which coerce alone leaves as unknown.
  params: z.strictObject({
    offset: z.coerce.number<number>().int().min(0).default(0).describe("Number of claims to skip."),
    limit: z.coerce
      .number<number>()
      .int()
      .min(1)
      .default(20)
      .transform((limit) => Math.min(limit, MAX_LIMIT))
      .describe(`Number of claims to return, at most ${MAX_LIMIT}.`),
  }),
  execute: (corpus, { offset, limit }) => {
    // TODO: Sort claims by date, then id
    return { total: corpus.claims.length, claims: corpus.claims.slice(offset, offset + limit) };
  },
});
