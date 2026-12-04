import { useSigma } from "@react-sigma/core";
import { useEffect, useRef } from "react";
import { getPixelRatio } from "sigma/utils";

import type { ClaimMap } from "@corpus-query-tool/engine";
import { type LevelShapes, getLevelZoom } from "@corpus-query-tool/map-graph";

import { FRONTIER_COLOR } from "../lib/mapColors";

// Width of the sharpest frontiers, in map coordinates, when the whole map is visible
const MAX_WIDTH = 0.8;

// In pixels
const MIN_WIDTH = 1;

/**
 * Draws the frontiers between the zones of a level, over the map.
 */
export function MapFrontiers({ map, level, shapes }: { map: ClaimMap; level: number; shapes: LevelShapes }) {
  const sigma = useSigma();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext("2d")!;

    const lines = shapes.frontiers.flatMap(({ zones, path }) => {
      // Not from what agents get: it misses the frontiers between zones out of the viewport.
      const link = map.zoneGraph.getEdgeAttributes(zones[0], zones[1]);
      if (link.type !== "frontier") return [];
      return [{ path, width: ((1 - link.density / 100) * MAX_WIDTH) / getLevelZoom(level) }];
    });

    const draw = () => {
      const pixelRatio = getPixelRatio();

      // This clears the canvas too.
      const { width, height } = sigma.getDimensions();
      canvas.width = width * pixelRatio;
      canvas.height = height * pixelRatio;

      // Then, everything is in map coordinates, with y to the top.
      const origin = sigma.graphToViewport({ x: 0, y: 0 });
      const scale = sigma.getGraphToViewportRatio();
      context.scale(pixelRatio, pixelRatio);
      context.translate(origin.x, origin.y);
      context.scale(scale, -scale);

      context.strokeStyle = FRONTIER_COLOR;
      context.lineCap = "square";
      for (const line of lines) {
        context.lineWidth = Math.max(line.width, MIN_WIDTH / scale);
        context.beginPath();
        for (const [x, y] of line.path) context.lineTo(x, y);
        context.stroke();
      }
    };

    draw();
    sigma.on("afterRender", draw);
    return () => {
      sigma.off("afterRender", draw);
    };
  }, [sigma, map, level, shapes]);

  return <canvas ref={canvasRef} className="map-layer" />;
}
