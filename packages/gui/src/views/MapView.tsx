import { SigmaContainer } from "@react-sigma/core";
import "@react-sigma/core/lib/style.css";
import Graph from "graphology";
import { useMemo } from "react";
import type { Settings } from "sigma/settings";

import type { ClaimMap } from "@corpus-query-tool/engine";

import { MAX_RATIO, MIN_RATIO } from "../lib/camera";
import { getClusterColors } from "../lib/clusterColors";
import { MapCamera } from "./MapCamera";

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

const OPTIONS = { settings: SETTINGS };

// The claims as a graph without edges, which is what sigma draws.
function buildGraph({ points }: ClaimMap): Graph {
  const colors = getClusterColors(points.values());
  const graph = new Graph();
  for (const [id, { x, y, radius, cluster }] of points) {
    graph.addNode(id, { x, y, size: radius, color: colors.get(cluster) });
  }
  return graph;
}

export function MapView({
  map,
  viewport,
  onViewportChange,
}: {
  map: ClaimMap;
  viewport: string;
  onViewportChange: (viewport: string) => void;
}) {
  const graph = useMemo(() => buildGraph(map), [map]);

  return (
    <SigmaContainer graph={graph} options={OPTIONS}>
      <MapCamera viewport={viewport} onViewportChange={onViewportChange} />
    </SigmaContainer>
  );
}
