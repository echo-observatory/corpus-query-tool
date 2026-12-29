import type { Actor, Claim } from "../corpus";
import { substring } from "../filters";
import { compareStrings, pageParams } from "./pages";
import { defineTool } from "./tool";

interface ActorCount {
  actor: Actor;
  claims: number;
}

/**
 * Counts the claims of each actor, the actors with the most claims first.
 * Ties are sorted by id.
 */
function countActors(claims: Claim[]): ActorCount[] {
  const counts = new Map<string, ActorCount>();
  for (const { actor } of claims) {
    const count = counts.get(actor.id);
    if (count) {
      count.claims += 1;
    } else {
      counts.set(actor.id, { actor, claims: 1 });
    }
  }

  return [...counts.values()].sort((a, b) => {
    if (a.claims !== b.claims) return b.claims - a.claims;
    return compareStrings(a.actor.id, b.actor.id);
  });
}

export const actorsList = defineTool({
  name: "actors_list",
  description:
    "Lists the actors of the claims that match all filters, page by page, the actors with the most claims first. " +
    "Returns their number and at most `limit` actors, each with its id, name, kind, the corpus's own fields of " +
    "actors, and number of selected claims. " +
    "Use their ids in the actor filter. Names are not merged: the same actor can appear under several names.",
  params: () => ({
    name: substring().describe("Words to find in the name of actors, case-insensitive."),
    ...pageParams("actors"),
  }),
  execute: (_corpus, selection, { name, offset, limit }) => {
    let counts = countActors(selection);
    if (name !== undefined) {
      counts = counts.filter(({ actor }) => actor.name.toLowerCase().includes(name));
    }

    const actors = counts.slice(offset, offset + limit).map(({ actor, claims }) => ({ ...actor, claims }));
    return { total: counts.length, actors };
  },
});
