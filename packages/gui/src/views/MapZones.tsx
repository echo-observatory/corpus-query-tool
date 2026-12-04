import { useSigma } from "@react-sigma/core";
import { bindWebGLLayer, createContoursProgram } from "@sigma/layer-webgl";
import { useEffect } from "react";

import type { ClaimMap } from "@corpus-query-tool/engine";
import { type LevelShapes, getLevelName } from "@corpus-query-tool/map-graph";

import { DENSITY_COLORS } from "../lib/mapColors";
import { MapFrontiers } from "./MapFrontiers";

// Sigma spreads each claim up to a radius, and not with a Gaussian blur. With
// this ratio, a claim has the same total weight in both.
const RADIUS_PER_BANDWIDTH = 2.58;

// Where the first plateau starts: a lone claim makes a density of 1.
const MIN_DENSITY = 0.5;

/**
 * Adds the zones of a level to the map: the density that they come from, under
 * the claims, their frontiers and their names.
 */
export function MapZones({ map, level, shapes }: { map: ClaimMap; level: number; shapes: LevelShapes }) {
  const sigma = useSigma();

  useEffect(() => {
    const { bandwidth, maxDensity } = shapes;
    // Sigma expects the densest level first.
    const program = createContoursProgram([...map.points.keys()], {
      radius: bandwidth * RADIUS_PER_BANDWIDTH,
      // From map coordinates to pixels. Sigma divides by it, for each frame.
      zoomToRadiusRatioFunction: () => 1 / sigma.scaleSize(1),
      // Most places are far from the highest density: the first plateaus are closer to each other.
      levels: DENSITY_COLORS.map((color, index) => ({
        color,
        threshold: MIN_DENSITY + (maxDensity - MIN_DENSITY) * (index / DENSITY_COLORS.length) ** 2,
      })).reverse(),
    });
    // Layers go under the edges of the same depth.
    return bindWebGLLayer("edges", sigma, program, "density");
  }, [sigma, map, shapes]);

  useEffect(() => {
    const graph = sigma.getGraph();
    const names = map.zoneGraph.filterNodes((_name, attributes) => attributes.level === getLevelName(level));
    for (const name of names) {
      // Where the node of the zone is at the graph step
      const { x, y } = map.zoneGraph.getNodeAttributes(name);
      graph.addNode(`name ${name}`, { kind: "zoneName", label: name, x, y, size: 0 });
    }

    return () => {
      for (const name of names) graph.dropNode(`name ${name}`);
    };
  }, [sigma, map, level]);

  return <MapFrontiers map={map} level={level} shapes={shapes} />;
}
