import { type ZoneName, findLevel, getLevelName, writeGdf } from "@corpus-query-tool/map-graph";

import type { Claim, ClaimMap, Corpus, MapPoint } from "./corpus";
import { type Viewport, isInViewport } from "./viewport";

const NODE_COLUMNS =
  "name VARCHAR,x DOUBLE,y DOUBLE,radius DOUBLE,points INTEGER,spacing DOUBLE,spacing_core DOUBLE," +
  "parents VARCHAR,in_frame INTEGER,selected INTEGER,expected DOUBLE,colors VARCHAR";
const EDGE_COLUMNS = "node1 VARCHAR,node2 VARCHAR,density INTEGER";

function countByZone(points: Iterable<MapPoint>): Map<ZoneName, number> {
  const counts = new Map<ZoneName, number>();
  for (const { zones } of points) {
    for (const zone of zones) counts.set(zone, (counts.get(zone) ?? 0) + 1);
  }
  return counts;
}

/**
 * Writes, for each previous level, the zone that holds most of the claims of a
 * zone, with their number, such as "A4:9 B3:16". Zones are not strictly nested:
 * following the parent links could lead to a zone that holds few of them.
 */
function describeParents(zone: ZoneName, points: MapPoint[]): string {
  const parents: string[] = [];
  for (let level = 0; points[0].zones[level] !== zone; level++) {
    const counts = new Map<ZoneName, number>();
    for (const { zones } of points) counts.set(zones[level], (counts.get(zones[level]) ?? 0) + 1);

    // The sort is stable: between equal zones, the first one in points wins,
    // as for parent links.
    const [[parent, count]] = [...counts].sort(([, countA], [, countB]) => countB - countA);
    parents.push(`${parent}:${count}`);
  }
  return parents.join(" ");
}

/**
 * Writes the clusters of some claims with their number of claims, such as
 * "none:30 0:42 14:14": no cluster first, then the largest clusters first.
 */
// TODO: cap the number of clusters, for corpora with many of them
function describeColors(points: MapPoint[]): string {
  const counts = new Map<number, number>();
  for (const { cluster } of points) counts.set(cluster, (counts.get(cluster) ?? 0) + 1);

  const none = counts.get(-1);
  counts.delete(-1);
  const colors = [...counts]
    .sort(([clusterA, countA], [clusterB, countB]) => countB - countA || clusterA - clusterB)
    .map(([cluster, count]) => `${cluster}:${count}`);
  if (none) colors.unshift(`none:${none}`);
  return colors.join(" ");
}

/**
 * Finds the level of the zones that a viewport shows, from 0 for the whole map.
 */
export function getViewportLevel({ zoneGraph }: ClaimMap, { side }: Viewport): number {
  return findLevel(zoneGraph, 100 / side);
}

/**
 * Writes the part of the zone graph that a viewport shows, in GDF: the zones
 * with claims in the viewport, the zones that touch them, and their frontiers.
 */
export function describeZones(corpus: Corpus, selection: Claim[], viewport: Viewport): string {
  const { map } = corpus;
  const level = getLevelName(getViewportLevel(map, viewport));

  const allPoints = [...map.points.values()];
  const inFrame = countByZone(allPoints.filter((point) => isInViewport(point, viewport)));
  const selectedPoints = selection.map(({ id }) => map.points.get(id)!);

  const visible = new Set<ZoneName>();
  const frontiers: [ZoneName, ZoneName, number][] = [];
  map.zoneGraph.forEachNode((zone, attributes) => {
    if (attributes.level === level && inFrame.has(zone)) visible.add(zone);
  });
  map.zoneGraph.forEachUndirectedEdge((_key, link, a, b) => {
    const touchesFrame = visible.has(a) || visible.has(b);
    if (touchesFrame && link.type === "frontier") frontiers.push([a, b, link.density]);
  });
  for (const [a, b] of frontiers) visible.add(a).add(b);

  const zones: (string | number)[][] = [];
  map.zoneGraph.forEachNode((zone, { x, y, radius, points, spacing, spacing_core }) => {
    if (!visible.has(zone)) return;

    const selected = selectedPoints.filter((point) => point.zones.includes(zone));
    const expected = (selection.length * points) / map.points.size;
    zones.push([
      zone,
      x,
      y,
      radius,
      points,
      spacing,
      spacing_core,
      describeParents(
        zone,
        allPoints.filter((point) => point.zones.includes(zone)),
      ),
      inFrame.get(zone) ?? 0,
      selected.length,
      Math.round(expected * 10) / 10,
      describeColors(selected),
    ]);
  });

  return writeGdf({ columns: NODE_COLUMNS, rows: zones }, { columns: EDGE_COLUMNS, rows: frontiers });
}
