import { useSigma } from "@react-sigma/core";
import { useEffect } from "react";

import { getLevelZoom } from "@corpus-query-tool/map-graph";

import { LINK_COLOR, getZoneColor } from "../lib/mapColors";
import type { Zone, ZoneLink } from "../lib/zones";

// Close zones would overlap at their full radius, with no room for their link.
const RADIUS_RATIO = 0.5;

// Width of a link with the maximum density, in map coordinates, when the whole
// map is visible
const MAX_LINK_WIDTH = 4;

/**
 * Adds the zones to the map as nodes, and their links as edges. Draws nothing
 * itself.
 */
export function MapZoneGraph({ level, zones, links }: { level: number; zones: Zone[]; links: ZoneLink[] }) {
  const sigma = useSigma();

  useEffect(() => {
    const graph = sigma.getGraph();
    for (const { name, x, y, radius, spacing } of zones) {
      graph.addNode(`zone ${name}`, {
        kind: "zone",
        label: name,
        x,
        y,
        size: radius * RADIUS_RATIO,
        color: getZoneColor(spacing),
      });
    }
    // Links keep about the same width on screen at all levels.
    const maxWidth = MAX_LINK_WIDTH / getLevelZoom(level);
    for (const { source, target, density } of links) {
      graph.addEdge(`zone ${source}`, `zone ${target}`, {
        size: (density / 100) * maxWidth,
        color: LINK_COLOR,
      });
    }

    return () => {
      // This drops their edges too.
      for (const { name } of zones) graph.dropNode(`zone ${name}`);
    };
  }, [sigma, level, zones, links]);

  return null;
}
