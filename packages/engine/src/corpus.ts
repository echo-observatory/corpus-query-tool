import type { EngineHost } from "@corpus-query-tool/engine-api";
import {
  type ZoneGraph,
  type ZoneName,
  getMapFrame,
  readZoneGraph,
  toMapCoordinates,
} from "@corpus-query-tool/map-graph";

import { parseCsv } from "./csv";
import { type SearchRow, foldText } from "./search";

export interface Actor {
  id: string;
  name: string;
  kind: string | null;
}

export interface Claim {
  id: string;
  actor: Actor;
  text: string;
  from: string | null;
  to: string | null;
}

// A claim as drawn on the map. Not in Claim, which is what agents get.
export interface MapPoint {
  // In map coordinates, from 0 to 100
  x: number;
  y: number;
  radius: number;
  // -1 for no cluster
  cluster: number;
  // One zone per zoom level, from the whole map to the closest zoom
  zones: ZoneName[];
}

export interface ClaimMap {
  // Keyed by claim id
  points: Map<string, MapPoint>;
  zoneGraph: ZoneGraph;
}

export interface Corpus {
  claims: Claim[];
  // One per claim, in the same order
  searchRows: SearchRow[];
  map: ClaimMap;
  // Whether any claim has dates. A corpus without dates has no date params.
  dated: boolean;
}

async function readRows(host: EngineHost, path: string): Promise<Record<string, string>[]> {
  const rows: Record<string, string>[] = [];
  const reader = parseCsv(await host.readFile(path)).getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    rows.push(value);
  }
  return rows;
}

async function loadMap(host: EngineHost): Promise<ClaimMap> {
  const rows = await readRows(host, "data/map.csv");
  const positions = rows.map(({ id, x, y }) => ({ id, x: Number(x), y: Number(y) }));
  const { side } = getMapFrame(positions);

  const points = new Map<string, MapPoint>();
  toMapCoordinates(positions).forEach(({ id, x, y }, index) => {
    const { radius, cluster, zones } = rows[index];
    points.set(id, {
      x,
      y,
      radius: (Number(radius) / side) * 100,
      cluster: Number(cluster),
      zones: zones.split(" "),
    });
  });

  const zoneGraph = readZoneGraph(await new Response(await host.readFile("data/zones.gdf")).text());

  return { points, zoneGraph };
}

export async function loadCorpus(host: EngineHost): Promise<Corpus> {
  const actors = new Map<string, Actor>();
  for (const row of await readRows(host, "data/actors.csv")) {
    actors.set(row.id, { id: row.id, name: row.name, kind: row.kind || null });
  }

  const claims: Claim[] = [];
  for (const row of await readRows(host, "data/claims.csv")) {
    const actor = actors.get(row.actor);
    if (!actor) throw new Error(`Claim "${row.id}" has an unknown actor "${row.actor}".`);
    claims.push({ id: row.id, actor, text: row.text, from: row.from || null, to: row.to || null });
  }

  const map = await loadMap(host);
  for (const { id } of claims) {
    if (!map.points.has(id)) throw new Error(`Claim "${id}" is not on the map.`);
  }

  const searchRows = claims.map(({ text, actor }) => ({ text: foldText(text), actor: foldText(actor.name) }));
  const dated = claims.some((claim) => claim.from !== null);

  return { claims, searchRows, map, dated };
}
