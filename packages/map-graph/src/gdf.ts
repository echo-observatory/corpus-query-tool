/**
 * Reads and writes graphs in GDF: a CSV table of nodes, then a CSV table of
 * edges, each with a typed header. Values are never quoted: they must not have
 * commas, quotes or line breaks.
 * See https://docs.gephi.org/desktop/User_Manual/Import/GDF_File_Format/
 */
import Graph from "graphology";

import { addFrontier, addParent } from "./links";
import type { LinkAttributes, ZoneAttributes, ZoneGraph } from "./types";

const NODES_PREFIX = "nodedef>";
const EDGES_PREFIX = "edgedef>";

const NODE_COLUMNS =
  "name VARCHAR,level VARCHAR,x DOUBLE,y DOUBLE,radius DOUBLE,points INTEGER,spacing DOUBLE,spacing_core DOUBLE";
// Frontiers have no share, and parent links have no density.
const EDGE_COLUMNS = "node1 VARCHAR,node2 VARCHAR,type VARCHAR,density INTEGER,share INTEGER";

export interface GdfTable {
  // Names and types, such as "name VARCHAR,x DOUBLE"
  columns: string;
  rows: (string | number)[][];
}

export interface GdfRecords {
  // As in GdfTable
  columns: string;
  rows: Record<string, string>[];
}

export function writeGdf(nodes: GdfTable, edges: GdfTable): string {
  const lines = [
    NODES_PREFIX + nodes.columns,
    ...nodes.rows.map((row) => row.join(",")),
    EDGES_PREFIX + edges.columns,
    ...edges.rows.map((row) => row.join(",")),
  ];
  return lines.join("\n") + "\n";
}

export function writeZoneGraph(graph: ZoneGraph): string {
  const nodes = graph.mapNodes((name, { level, x, y, radius, points, spacing, spacing_core }) => {
    return [name, level, x, y, radius, points, spacing, spacing_core];
  });
  const edges = graph.mapEdges((_key, link, source, target) => {
    const density = link.type === "frontier" ? link.density : "";
    const share = link.type === "parent" ? link.share : "";
    return [source, target, link.type, density, share];
  });
  return writeGdf({ columns: NODE_COLUMNS, rows: nodes }, { columns: EDGE_COLUMNS, rows: edges });
}

// Rows are keyed by column name.
function readTable([header, ...lines]: string[]): GdfRecords {
  const names = header.split(",").map((column) => column.split(" ")[0]);
  const rows = lines.map((line) => {
    const values = line.split(",");
    return Object.fromEntries(names.map((name, index) => [name, values[index]]));
  });
  return { columns: header, rows };
}

/**
 * Reads any text written by writeGdf.
 */
export function readGdf(gdf: string): { nodes: GdfRecords; edges: GdfRecords } {
  const lines = gdf.trimEnd().split("\n");
  const edgesStart = lines.findIndex((line) => line.startsWith(EDGES_PREFIX));
  if (!lines[0].startsWith(NODES_PREFIX) || edgesStart === -1) {
    throw new Error("The text is not GDF: it must have a table of nodes, then a table of edges.");
  }

  const [nodesHeader, ...nodes] = lines.slice(0, edgesStart);
  const [edgesHeader, ...edges] = lines.slice(edgesStart);
  return {
    nodes: readTable([nodesHeader.slice(NODES_PREFIX.length), ...nodes]),
    edges: readTable([edgesHeader.slice(EDGES_PREFIX.length), ...edges]),
  };
}

/**
 * Reads a graph written by writeZoneGraph.
 */
export function readZoneGraph(gdf: string): ZoneGraph {
  const { nodes, edges } = readGdf(gdf);
  if (nodes.columns !== NODE_COLUMNS || edges.columns !== EDGE_COLUMNS) {
    throw new Error("The GDF text is not a zone graph: its headers are not the expected ones.");
  }

  const graph: ZoneGraph = new Graph<ZoneAttributes, LinkAttributes>();
  for (const { name, level, x, y, radius, points, spacing, spacing_core } of nodes.rows) {
    graph.addNode(name, {
      level,
      x: Number(x),
      y: Number(y),
      radius: Number(radius),
      points: Number(points),
      spacing: Number(spacing),
      spacing_core: Number(spacing_core),
    });
  }
  for (const { node1, node2, type, density, share } of edges.rows) {
    if (type === "frontier") addFrontier(graph, node1, node2, Number(density));
    else addParent(graph, node1, node2, Number(share));
  }
  return graph;
}
