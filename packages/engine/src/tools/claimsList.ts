import { z } from "zod";

import type { Claim } from "../corpus";
import { compareStrings, pageParams } from "./pages";
import { defineTool } from "./tool";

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

export const claimsList = defineTool({
  name: "claims_list",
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
  params: () => pageParams("claims"),
  execute: (_corpus, selection, { sort, offset, limit }) => {
    const claims = sortClaims(selection, sort);
    return { total: selection.length, claims: claims.slice(offset, offset + limit) };
  },
});
