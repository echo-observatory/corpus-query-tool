import { SigmaContainer } from "@react-sigma/core";
import "@react-sigma/core/lib/style.css";
import Graph from "graphology";
import { useLayoutEffect, useMemo } from "react";
import { DEFAULT_STYLES } from "sigma";
import type { Settings } from "sigma/settings";

import type { ClaimMap } from "@corpus-query-tool/engine";

import { MAX_RATIO, MIN_RATIO } from "../lib/camera";
import { UNSELECTED_COLOR, getClusterColors } from "../lib/clusterColors";
import { MapCamera } from "./MapCamera";
import { MapZoom } from "./MapZoom";

const SETTINGS: Partial<Settings> = {
  // The radius of claims is in map coordinates, as their positions: claims grow
  // with the map when zooming.
  itemSizesReference: "positions",
  zoomToSizeRatioFunction: (ratio) => ratio,
  minCameraRatio: MIN_RATIO,
  maxCameraRatio: MAX_RATIO,
  // Viewports have no angle.
  enableCameraRotation: false,
};

const STYLES = {
  nodes: { ...DEFAULT_STYLES.nodes, zIndex: { attribute: "zIndex", defaultValue: 0 } },
};

const OPTIONS = { settings: SETTINGS, styles: STYLES };

// The claims as a graph without edges, which is what sigma draws.
function buildGraph({ points }: ClaimMap): Graph {
  const graph = new Graph();
  for (const [id, { x, y, radius }] of points) {
    graph.addNode(id, { x, y, size: radius });
  }
  return graph;
}

// Selected claims have the color of their cluster, and are drawn on top.
function showSelection(graph: Graph, { points }: ClaimMap, colors: Map<number, string>, selection: string[]) {
  const selected = new Set(selection);
  graph.updateEachNodeAttributes(
    (id, attributes) => ({
      ...attributes,
      color: selected.has(id) ? colors.get(points.get(id)!.cluster) : UNSELECTED_COLOR,
      zIndex: selected.has(id) ? 1 : 0,
    }),
    { attributes: ["color", "zIndex"] },
  );
}

export function MapView({
  map,
  selection,
  viewport,
  onViewportChange,
}: {
  map: ClaimMap;
  selection: string[];
  viewport: string;
  onViewportChange: (viewport: string) => void;
}) {
  const graph = useMemo(() => buildGraph(map), [map]);
  const colors = useMemo(() => getClusterColors(map.points.values()), [map]);

  // A layout effect runs before sigma is created: its first frame is right.
  useLayoutEffect(() => showSelection(graph, map, colors, selection), [graph, map, colors, selection]);

  return (
    <SigmaContainer graph={graph} options={OPTIONS}>
      <MapCamera viewport={viewport} onViewportChange={onViewportChange} />
      <MapZoom />
    </SigmaContainer>
  );
}
