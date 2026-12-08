import { MAP_STEPS } from "../../lib/output/steps";
import type { ToolView } from "../tool";
import { MapView } from "./views/MapView";

export const mapClaims: ToolView<"map_claims"> = {
  steps: MAP_STEPS,
  View: ({ release, response, step, highlighted, onQueryChange }) => {
    const { tool, params } = response.query;
    return (
      <MapView
        release={release}
        response={response}
        step={step}
        highlighted={highlighted}
        onViewportChange={(viewport) => onQueryChange({ tool, params: { ...params, viewport } })}
      />
    );
  },
};
