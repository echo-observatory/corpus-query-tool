import { z } from "zod";

import type { Claim, Corpus } from "../corpus";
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

// The names of the corpus's own fields of claims.
function claimFieldsOf({ fields }: Corpus): string[] {
  return fields.filter(({ table }) => table === "claims").map(({ name }) => name);
}

/**
 * The fields to return, as a list or a single value. Undefined for all of
 * them, so that defineTool leaves it out of the canonical query.
 */
function fieldsParam(names: string[]) {
  // z.never: a corpus without fields of its own only takes an empty list.
  const item = names.length > 0 ? z.enum(names as [string, ...string[]]) : z.never();
  return z
    .preprocess((value: string | string[]) => (Array.isArray(value) ? value : [value]), z.array(item))
    .optional()
    .describe(
      "The corpus's own fields to return with each claim, besides its id, text, actor and dates: " +
        (names.length > 0 ? `any of ${names.join(", ")}` : "this corpus has none") +
        ". All of them by default, [] for none. corpus_description says what they hold.",
    );
}

// A claim with only the given fields of its own, in the corpus's order.
function pickFields(claim: Claim, names: string[], picked: string[] | undefined): Claim {
  if (picked === undefined) return claim;
  const fields = Object.fromEntries(
    names.filter((name) => picked.includes(name)).map((name) => [name, claim.fields[name]]),
  );
  return { ...claim, fields };
}

export const claimsList = defineTool({
  name: "claims_list",
  description:
    "Lists the claims that match all filters, page by page. Returns their number and at most `limit` claims, " +
    "each with its id, text, actor (with the corpus's own fields of actors) and dates, and the corpus's own " +
    "fields of claims, picked by `fields`.",
  datedParams: {
    sort: z
      .enum(["-date", "date"])
      .default("-date")
      .describe(
        'Order of claims: "-date" for the newest first, "date" for the oldest first. ' +
          "Claims without dates come last.",
      ),
  },
  params: (corpus) => ({ fields: fieldsParam(claimFieldsOf(corpus)), ...pageParams("claims") }),
  execute: (corpus, selection, { sort, offset, limit, fields }) => {
    const names = claimFieldsOf(corpus);
    const claims = sortClaims(selection, sort)
      .slice(offset, offset + limit)
      .map((claim) => pickFields(claim, names, fields));
    return { total: selection.length, claims };
  },
});
