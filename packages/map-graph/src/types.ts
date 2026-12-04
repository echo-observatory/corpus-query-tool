import type Graph from "graphology";

export type PointId = string;
// Position of a cell in a grid: "row * size + column".
export type CellId = number;
// Only identifies a zone within one cut.
export type ZoneId = number;
// Identifies a zone in the zone graph: the letter of its level, then its rank
// in this level, the largest zone first ("A1").
export type ZoneName = string;

// A point, with its position on the map.
export interface Point {
  id: PointId;
  x: number;
  y: number;
}

// x and y. Lines have many: they are shorter than objects in files.
export type Position = [number, number];

// Names are the ones written in files and read by agents.
export interface ZoneAttributes {
  // Letter of the zoom level, from "A" for the whole map
  level: string;
  // Position of the most central point
  x: number;
  y: number;
  // Distance from the most central point that holds half of the points
  radius: number;
  // Number of points
  points: number;
  // How far apart the points are: 1 is typical of the map, lower is denser
  spacing: number;
  // The same, for the densest points of the zone only
  spacing_core: number;
}

// Directed link, from a zone to the zone of the previous level that holds most
// of its points.
export interface ParentAttributes {
  type: "parent";
  // Percentage of the points of the zone that are in its parent
  share: number;
}

// Undirected link, between two zones of the same level that touch.
export interface FrontierAttributes {
  type: "frontier";
  // Highest density of the border, as a percentage of the lower of the two peak
  // densities: 100 means no dip, a low value a deep dip
  density: number;
}

export type LinkAttributes = ParentAttributes | FrontierAttributes;

// What it takes to draw the zones of one level
export interface LevelShapes {
  // Zones come from a density: a Gaussian blur of the points, with this sigma, in
  // map coordinates
  bandwidth: number;
  // Highest density of the map: a lone point makes a density of 1
  maxDensity: number;
  // Lines in map coordinates. A frontier can have several, with gaps in the voids
  frontiers: { zones: [ZoneName, ZoneName]; path: Position[] }[];
}

// One per level, from the whole map to the closest zoom
export type ZoneShapes = LevelShapes[];

export type ZoneGraph = Graph<ZoneAttributes, LinkAttributes>;
