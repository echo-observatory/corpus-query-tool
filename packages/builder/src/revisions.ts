import type { Descriptor, Revision } from "./descriptor";

const MAP_RESOURCE = "claim_map";

/**
 * Whether item x covers item y (specification 2.1, section 4.5): they are
 * equal, y is a field of resource x, or y is a path in folder x. As in the
 * reference validator.
 */
function covers(x: string, y: string): boolean {
  if (x === y) return true;
  if (x.startsWith("reports/") || y.startsWith("reports/")) return x.endsWith("/") && y.startsWith(x);
  return !x.includes(".") && y.startsWith(`${x}.`);
}

function overlap(a: string, b: string): boolean {
  return covers(a, b) || covers(b, a);
}

/**
 * The revision that made the map: the last one, by any tool, that writes
 * claim_map or one of its fields. Undefined when the snapshot was created
 * with its map.
 */
export function mapRevisionOf(descriptor: Descriptor): Revision | undefined {
  const revisions = descriptor.snapshot.revisions ?? [];
  return [...revisions].reverse().find((revision) => revision.writes.some((item) => overlap(item, MAP_RESOURCE)));
}

/**
 * The later revision that made the map stale, if any (specification 2.1,
 * section 4.5): it writes an item that overlaps one the map's revision read,
 * and neither it nor a revision after it writes again everything the map's
 * revision wrote.
 */
export function staleMapBy(descriptor: Descriptor): Revision | undefined {
  const revisions = descriptor.snapshot.revisions ?? [];
  const map = mapRevisionOf(descriptor);
  if (map === undefined) return undefined;

  const later = revisions.slice(revisions.indexOf(map) + 1);
  return later.find((revision, index) => {
    if (!revision.writes.some((item) => map.reads.some((read) => overlap(item, read)))) return false;
    const writtenAfter = later.slice(index).flatMap((after) => after.writes);
    return !map.writes.every((item) => writtenAfter.some((after) => covers(after, item)));
  });
}
