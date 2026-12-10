import { useSigma } from "@react-sigma/core";
import { useEffect, useEffectEvent } from "react";

import { MAP_FRAME, cameraToViewport, viewportToCamera } from "../lib/camera";

// The camera must stay still for this long to change the query, in ms.
const DELAY = 300;

/**
 * Keeps the camera and the viewport of the query in sync. Draws nothing.
 */
export function MapCamera({
  viewport,
  onViewportChange,
}: {
  viewport: string;
  onViewportChange: (viewport: string) => void;
}) {
  const sigma = useSigma();

  useEffect(() => {
    sigma.setCustomBBox(MAP_FRAME);
    sigma.refresh();
  }, [sigma]);

  useEffect(() => {
    const camera = sigma.getCamera();
    // When the change comes from the camera itself, moving it to the rounded
    // viewport would make it jump.
    if (cameraToViewport(camera.getState()) === viewport) return;
    camera.setState(viewportToCamera(viewport));
  }, [sigma, viewport]);

  const updateViewport = useEffectEvent(() => {
    const newViewport = cameraToViewport(sigma.getCamera().getState());
    if (newViewport !== viewport) onViewportChange(newViewport);
  });

  useEffect(() => {
    const camera = sigma.getCamera();
    let timer: number | undefined;
    const handleMove = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => updateViewport(), DELAY);
    };

    camera.on("updated", handleMove);
    return () => {
      window.clearTimeout(timer);
      camera.off("updated", handleMove);
    };
  }, [sigma]);

  return null;
}
