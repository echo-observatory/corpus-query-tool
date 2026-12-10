import { useCamera } from "@react-sigma/core";
import { PiArrowCounterClockwise, PiMagnifyingGlassMinus, PiMagnifyingGlassPlus } from "react-icons/pi";

// A bit more than between two levels of zones (the square root of 2): each click
// changes the level, until the last one.
const FACTOR = 1.5;

/**
 * Buttons to zoom on the map.
 */
export function MapZoom() {
  const { zoomIn, zoomOut, reset } = useCamera({ factor: FACTOR });

  const buttons = [
    { label: "Zoom in", Icon: PiMagnifyingGlassPlus, onClick: () => zoomIn() },
    { label: "Zoom out", Icon: PiMagnifyingGlassMinus, onClick: () => zoomOut() },
    { label: "Reset zoom", Icon: PiArrowCounterClockwise, onClick: () => reset() },
  ];

  return (
    <div className="map-zoom btn-group-vertical" role="group" aria-label="Zoom">
      {buttons.map(({ label, Icon, onClick }) => (
        <button
          key={label}
          type="button"
          className="btn btn-outline-primary lh-1 p-2"
          aria-label={label}
          title={label}
          onClick={onClick}
        >
          <Icon size={16} />
        </button>
      ))}
    </div>
  );
}
