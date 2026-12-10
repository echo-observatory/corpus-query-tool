import { readGdf } from "@corpus-query-tool/map-graph";

// The fields of the result of claims_map that the map draws
export interface Zone {
  name: string;
  x: number;
  y: number;
  radius: number;
  spacing: number;
  // The number of selected claims of each cluster, -1 for no cluster
  clusters: Map<number, number>;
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
// Reads "none:3 5:12" as cluster numbers and numbers of claims.
function readColors(colors: string): Map<number, number> {
  const clusters = new Map<number, number>();
  for (const item of colors.split(" ").filter(Boolean)) {
    const [cluster, count] = item.split(":");
    clusters.set(cluster === "none" ? -1 : Number(cluster), Number(count));
  }
  return clusters;
}

export function readZones(gdf: string): { zones: Zone[]; links: ZoneLink[] } {
  const { nodes, edges } = readGdf(gdf);
  const zones = nodes.rows.map(({ name, x, y, radius, spacing, colors }) => ({
    name,
    x: Number(x),
    y: Number(y),
    radius: Number(radius),
    spacing: Number(spacing),
    clusters: readColors(colors),
  }));
  const links = edges.rows.map(({ node1, node2, density }) => ({
    source: node1,
    target: node2,
    density: Number(density),
  }));
  return { zones, links };
}
