import Graph from "graphology";

import { toMapCoordinates } from "../coordinates";
import { type CutSettings, cutZones } from "../cut";
import { getLevelName, getLevelZoom } from "../levels";
import type { LinkAttributes, Point, PointId, ZoneAttributes, ZoneGraph, ZoneId, ZoneName, ZoneShapes } from "../types";
import { addFrontierLinks } from "./frontiers";
import { type MeasuresSettings, measureZone } from "./measures";
import { addParentLinks } from "./parents";
import { getLevelShapes } from "./shapes";
import { type SpacingSettings, computeSpacings } from "./spacing";

interface LevelsSettings {
  // Number of zoom levels
  levels: number;
}

const DEFAULT_LEVELS_SETTINGS: LevelsSettings = {
  levels: 5,
};

export type ZoneGraphSettings = LevelsSettings & CutSettings & SpacingSettings & MeasuresSettings;

export interface ZoneGraphResult {
  graph: ZoneGraph;
  // Zones of each point, one per level, from the whole map to the closest zoom
  pointZones: Map<PointId, ZoneName[]>;
  // To draw the zones: the graph does not have their shapes
  shapes: ZoneShapes;
}

function groupByZone(points: Point[], zoneIds: Map<PointId, ZoneId>): Point[][] {
  const zones = new Map<ZoneId, Point[]>();
  for (const point of points) {
    const zone = zoneIds.get(point.id)!;
    const zonePoints = zones.get(zone);
    if (zonePoints) zonePoints.push(point);
    else zones.set(zone, [point]);
  }
  return [...zones.values()];
}

/**
 * Sums up a point cloud as a graph of zones, at several zoom levels (see
 * levels.ts).
 */
export function buildZoneGraph(points: Point[], optSettings: Partial<ZoneGraphSettings> = {}): ZoneGraphResult {
  const { levels } = { ...DEFAULT_LEVELS_SETTINGS, ...optSettings };

  // Sorted by id, so that the result does not depend on the order of the points.
  const mapPoints = toMapCoordinates(points).sort((a, b) => (a.id < b.id ? -1 : 1));
  const spacings = computeSpacings(mapPoints, optSettings);

  const graph: ZoneGraph = new Graph<ZoneAttributes, LinkAttributes>();
  const pointZones = new Map<PointId, ZoneName[]>();
  for (const { id } of mapPoints) pointZones.set(id, []);

  const shapes: ZoneShapes = [];
  for (let i = 0; i < levels; i++) {
    const level = getLevelName(i);
    const zoom = getLevelZoom(i);

    // Zones are found in the order of their lowest point id, and the sort is
    // stable: this id decides between zones of the same size.
    const cut = cutZones(mapPoints, zoom, optSettings);
    const zones = groupByZone(mapPoints, cut.pointZones);
    zones.sort((a, b) => b.length - a.length);

    const names = new Map<ZoneId, ZoneName>();
    zones.forEach((zonePoints, index) => {
      const name = `${level}${index + 1}`;
      names.set(cut.pointZones.get(zonePoints[0].id)!, name);
      graph.addNode(name, { level, ...measureZone(zonePoints, spacings, optSettings) });
      for (const { id } of zonePoints) pointZones.get(id)!.push(name);
    });

    addFrontierLinks(graph, cut.frontiers, names);
    shapes.push(getLevelShapes(cut, names));
  }

  addParentLinks(graph, pointZones);

  return { graph, pointZones, shapes };
}
