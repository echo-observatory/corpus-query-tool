import { useSigma } from "@react-sigma/core";
import { useEffect, useRef } from "react";

import { parseViewport } from "@corpus-query-tool/engine";

/**
 * Draws the outline of the viewport over the map, and fades what is outside:
 * agents get the zones that have claims in the viewport, and their neighbors.
 */
export function MapFrame({ viewport }: { viewport: string }) {
  const sigma = useSigma();
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const { style } = frameRef.current!;
    const { x, y, side } = parseViewport(viewport);

    // The frame follows the camera.
    const updatePosition = () => {
      const topLeft = sigma.graphToViewport({ x: x - side / 2, y: y + side / 2 });
      const screenSide = side * sigma.getGraphToViewportRatio();

      style.left = `${topLeft.x}px`;
      style.top = `${topLeft.y}px`;
      style.width = `${screenSide}px`;
      style.height = `${screenSide}px`;
    };

    updatePosition();
    sigma.on("afterRender", updatePosition);
    return () => {
      sigma.off("afterRender", updatePosition);
    };
  }, [sigma, viewport]);

  return (
    <div className="map-layer">
      <div ref={frameRef} className="map-frame" />
    </div>
  );
}
