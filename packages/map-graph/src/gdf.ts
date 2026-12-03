/**
 * Reads and writes zone graphs in GDF: a CSV table of nodes, then a CSV table of
 * edges, each with a typed header. Values are never quoted: they are numbers,
 * zone names and link types.
 * See https://docs.gephi.org/desktop/User_Manual/Import/GDF_File_Format/
 */
import Graph from "graphology";

import { addFrontier, addParent } from "./links";
import type { LinkAttributes, ZoneAttributes, ZoneGraph } from "./types";

const NODES_PREFIX = "nodedef>";
const EDGES_PREFIX = "edgedef>";

const NODES_HEADER =
  "name VARCHAR,level VARCHAR,x DOUBLE,y DOUBLE,radius DOUBLE,points INTEGER,spacing DOUBLE,spacing_core DOUBLE";
// Frontiers have no share, and parent links have no density.
const EDGES_HEADER = "node1 VARCHAR,node2 VARCHAR,type VARCHAR,density INTEGER,share INTEGER";

export function writeZoneGraph(graph: ZoneGraph): string {
  const lines: string[] = [];

  lines.push(NODES_PREFIX + NODES_HEADER);
  graph.forEachNode((name, { level, x, y, radius, points, spacing, spacing_core }) => {
    lines.push([name, level, x, y, radius, points, spacing, spacing_core].join(","));
  });

  lines.push(EDGES_PREFIX + EDGES_HEADER);
  graph.forEachEdge((_key, link, source, target) => {
    const density = link.type === "frontier" ? link.density : "";
    const share = link.type === "parent" ? link.share : "";
    lines.push([source, target, link.type, density, share].join(","));
  });

  return lines.join("\n") + "\n";
}

/**
 * Reads a graph written by writeZoneGraph: columns must be in the same order.
 */
export function readZoneGraph(gdf: string): ZoneGraph {
  const [nodesHeader, ...lines] = gdf.trimEnd().split("\n");
  const edgesStart = lines.indexOf(EDGES_PREFIX + EDGES_HEADER);
  if (nodesHeader !== NODES_PREFIX + NODES_HEADER || edgesStart === -1) {
    throw new Error("The GDF text is not a zone graph: its headers are not the expected ones.");
  }

  const graph: ZoneGraph = new Graph<ZoneAttributes, LinkAttributes>();
  for (const line of lines.slice(0, edgesStart)) {
    const [name, level, ...values] = line.split(",");
    const [x, y, radius, points, spacing, spacing_core] = values.map(Number);
    graph.addNode(name, { level, x, y, radius, points, spacing, spacing_core });
  }
  for (const line of lines.slice(edgesStart + 1)) {
    const [source, target, type, density, share] = line.split(",");
    if (type === "frontier") addFrontier(graph, source, target, Number(density));
    else addParent(graph, source, target, Number(share));
  }
  return graph;
}
