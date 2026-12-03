export type PointId = string;
// Position of a cell in a grid: "row * size + column".
export type CellId = number;
// Only identifies a zone within one cut.
export type ZoneId = number;

// A point, with its position on the map.
export interface Point {
  id: PointId;
  x: number;
  y: number;
}
