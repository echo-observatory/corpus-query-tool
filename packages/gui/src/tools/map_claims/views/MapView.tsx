import { SigmaContainer, useSigma } from "@react-sigma/core";
import "@react-sigma/core/lib/style.css";
import { layerBorder } from "@sigma/node-border";
import { layerPiechart } from "@sigma/node-piechart";
import Graph from "graphology";
import type { Attributes } from "graphology-types";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { DEFAULT_STYLES } from "sigma";
import type { Settings } from "sigma/settings";
import type { SigmaOptions } from "sigma/types";

import { type Claim, type ClaimMap, getViewportLevel, parseViewport } from "@corpus-query-tool/engine";

import { UNSELECTED_COLOR } from "../../../lib/app/clusterColors";
import type { MapResponse, Release } from "../../../lib/app/engine";
import type { MapStep } from "../../../lib/output/steps";
import { MAX_RATIO, MIN_RATIO } from "../lib/camera";
import { LABEL_FONT, getClaimLabel } from "../lib/labels";
import { BACKGROUND_CLAIM_OPACITY, ZONE_BORDER_COLOR } from "../lib/mapColors";
import { getSliceColors, getSliceValueAttribute } from "../lib/zoneColors";
import { readZones } from "../lib/zones";
import { MapCamera } from "./MapCamera";
import { MapFrame } from "./MapFrame";
import { MapZoneGraph } from "./MapZoneGraph";
import { MapZones } from "./MapZones";
import { MapZoom } from "./MapZoom";

const SETTINGS: Partial<Settings> = {
  itemSizesReference: "positions",
  zoomToSizeRatioFunction: (ratio) => ratio,
  minCameraRatio: MIN_RATIO,
  maxCameraRatio: MAX_RATIO,
  enableCameraRotation: false,
};

// The primitives of the map: the pie charts of zones need the colors of
// clusters.
function getPrimitives(sliceColors: string[]) {
  return {
    nodes: {
      layers: [
        // Under the border layer: only zones show it, in their ring.
        layerPiechart({
          slices: sliceColors.map((color, i) => ({ color, value: { attribute: getSliceValueAttribute(i) } })),
          defaultColor: "transparent",
        }),
        layerBorder({
          borders: [
            { size: 1, mode: "pixels", color: { attribute: "borderColor" } },
            { size: { attribute: "ringSize" }, mode: "relative", color: "transparent" },
            { size: 0, fill: true, color: { attribute: "color" } },
          ],
        }),
      ],
      variables: {
        borderColor: { type: "color", default: "#000" },
        // The width of the ring of zones, relative to their size
        ringSize: { type: "number", default: 0 },
        ...Object.fromEntries(
          sliceColors.map((_, i) => [getSliceValueAttribute(i), { type: "number", default: 0 }] as const),
        ),
      },
    },
    depthLayers: ["background", "edges", "topEdges", "nodes", "topNodes"],
  } as const;
}

type Primitives = ReturnType<typeof getPrimitives>;

// The width of the ring of zones, relative to their size
const ZONE_RING_SIZE = 0.35;

interface MapState {
  step: MapStep;
}

function getOptions(
  clusterColors: Map<number, string>,
): SigmaOptions<Attributes, Attributes, Attributes, unknown, unknown, MapState, Primitives> {
  const sliceColors = getSliceColors(clusterColors);
  return {
    settings: SETTINGS,
    primitives: getPrimitives(sliceColors),
    customGraphState: { step: "claims" },
    styles: {
      nodes: [
        DEFAULT_STYLES.nodes,
        {
          zIndex: { attribute: "zIndex", defaultValue: 0 },
          ...Object.fromEntries(
            sliceColors.map((_, i) => [
              getSliceValueAttribute(i),
              { attribute: getSliceValueAttribute(i), defaultValue: 0 },
            ]),
          ),
          borderColor: { attribute: "borderColor" },
          labelFont: LABEL_FONT,
          labelColor: "#000",
          // Only claims react to the mouse, at their own step.
          depth: "nodes",
          labelVisibility: "hidden",
          backdropVisibility: "hidden",
        },
        {
          when: ({ kind }, { isHovered }, { step }) => kind === "claim" && step === "claims" && isHovered,
          then: {
            depth: "topNodes",
            labelVisibility: "visible",
            labelPosition: "above",
            backdropVisibility: "visible",
            backdropShadowColor: "transparent",
            backdropBorderColor: ZONE_BORDER_COLOR,
            backdropBorderWidth: 1,
          },
        },
        {
          // Claims behind the graph of zones: they help to follow it when it changes.
          when: ({ kind }, _state, { step }) => kind === "claim" && step === "graph",
          then: {
            depth: "background",
            opacity: BACKGROUND_CLAIM_OPACITY,
          },
        },
        {
          whenData: { kind: "zone" },
          then: {
            borderColor: ZONE_BORDER_COLOR,
            // The colors of its selected claims, around its density
            ringSize: ZONE_RING_SIZE,
            labelVisibility: "visible",
            labelPosition: "over",
          },
        },
        {
          // Only a label: the node has no size. There is always a claim under it, at the center of the zone.
          whenData: { kind: "zoneName" },
          then: {
            depth: "topNodes",
            labelVisibility: "visible",
            labelPosition: "over",
            labelBackgroundColor: "#ffffffcc",
            labelBackgroundPadding: 2,
          },
        },
      ],
      edges: DEFAULT_STYLES.edges,
    },
  };
}

// The claims as a graph without edges, which is what sigma draws.
function buildGraph({ points }: ClaimMap, claims: Map<string, Claim>): Graph {
  const graph = new Graph();
  for (const [id, { x, y, radius }] of points) {
    graph.addNode(id, { kind: "claim", x, y, size: radius, label: getClaimLabel(claims.get(id)?.text ?? "") });
  }
  return graph;
}

// Selected claims have the color of their cluster, and are drawn on top. The
// others are only outlined. When a value of a filter is highlighted, only its
// claims are, selected or not.
function showSelection(
  graph: Graph,
  { points }: ClaimMap,
  colors: Map<number, string>,
  selection: string[],
  highlighted: Set<string> | null,
) {
  const selected = highlighted ?? new Set(selection);
  graph.updateEachNodeAttributes(
    (id, attributes) => {
      const point = points.get(id);
      // Zones are in the graph too.
      if (!point) return attributes;
      const color = colors.get(point.cluster);
      return {
        ...attributes,
        color: selected.has(id) ? color : "transparent",
        borderColor: selected.has(id) ? color : UNSELECTED_COLOR,
        zIndex: selected.has(id) ? 1 : 0,
      };
    },
    { attributes: ["color", "borderColor", "zIndex"] },
  );
}

// Gives the step to the styles. Draws nothing.
function MapStepState({ step }: MapState) {
  const sigma = useSigma<Attributes, Attributes, Attributes, unknown, unknown, MapState>();
  useEffect(() => {
    sigma.setGraphState({ step });
  }, [sigma, step]);
  return null;
}

export function MapView({
  release: { engine, zoneShapes, clusterColors },
  response: { query, result, selection },
  step,
  highlighted,
  onViewportChange,
}: {
  release: Release;
  response: MapResponse;
  step: MapStep;
  // The claims of a highlighted value of a filter
  highlighted: Set<string> | null;
  onViewportChange: (viewport: string) => void;
}) {
  const { map, claims } = engine;
  const { viewport } = query.params;
  const level = getViewportLevel(map, parseViewport(viewport));

  const options = useMemo(() => getOptions(clusterColors), [clusterColors]);
  const graph = useMemo(() => buildGraph(map, claims), [map, claims]);
  const { zones, links } = useMemo(() => readZones(result.graph), [result.graph]);

  // A layout effect runs before sigma is created: its first frame is right.
  useLayoutEffect(
    () => showSelection(graph, map, clusterColors, selection, highlighted),
    [graph, map, clusterColors, selection, highlighted],
  );

  return (
    <SigmaContainer graph={graph} options={options}>
      <MapStepState step={step} />
      <MapCamera viewport={viewport} onViewportChange={onViewportChange} />
      {step === "zones" && <MapZones map={map} level={level} shapes={zoneShapes[level]} />}
      {step === "graph" && (
        <>
          <MapFrame viewport={viewport} />
          <MapZoneGraph level={level} zones={zones} links={links} clusterColors={clusterColors} />
        </>
      )}
      <MapZoom />
    </SigmaContainer>
  );
}
