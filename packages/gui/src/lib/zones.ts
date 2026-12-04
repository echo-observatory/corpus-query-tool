import { readGdf } from "@corpus-query-tool/map-graph";

// The fields of the result of map_claims that the map draws
export interface Zone {
  name: string;
  x: number;
  y: number;
  radius: number;
  spacing: number;
}

export interface ZoneLink {
  source: string;
  target: string;
  density: number;
}

/**
 * Reads the zones from the text that agents get, and not from the map: what the
 * GUI draws is then what agents know.
 */
export function readZones(gdf: string): { zones: Zone[]; links: ZoneLink[] } {
  const { nodes, edges } = readGdf(gdf);
  const zones = nodes.rows.map(({ name, x, y, radius, spacing }) => ({
    name,
    x: Number(x),
    y: Number(y),
    radius: Number(radius),
    spacing: Number(spacing),
  }));
  const links = edges.rows.map(({ node1, node2, density }) => ({
    source: node1,
    target: node2,
    density: Number(density),
  }));
  return { zones, links };
}
