import { useState } from "react";

import { type ToolName, type ToolResponse, isResultOf } from "@corpus-query-tool/engine";
import type { Query } from "@corpus-query-tool/engine-api";

import type { Release } from "../../lib/app/engine";
import { type Highlight, useHighlightedClaims } from "../../lib/input/highlight";
import { DEFAULT_STEPS, MAP_STEPS, type MapStep, STEPS, type Step } from "../../lib/output/steps";
import { MapLegend } from "../../tools/map_claims/views/MapLegend";
import { MapView } from "../../tools/map_claims/views/MapView";
import { ActorList } from "../../tools/search_actors/ActorList";
import { ClaimList } from "../../tools/search_claims/ClaimList";
import { VerbatimView } from "./VerbatimView";

interface ViewProps {
  release: Release;
  response: ToolResponse<ToolName>;
  // Interacting with a dataviz can change the query.
  onQueryChange: (query: Query) => void;
}

/**
 * The output: the result of the query, for humans or as agents get it.
 */
export function ViewPanel({
  release,
  response,
  highlight,
  onQueryChange,
}: ViewProps & { highlight: Highlight | null }) {
  const highlighted = useHighlightedClaims(release.engine, highlight);
  const [chosenStep, setStep] = useState<Step>("claims");

  const steps = response.query.tool === "map_claims" ? MAP_STEPS : DEFAULT_STEPS;
  const step = steps.includes(chosenStep) ? chosenStep : "claims";

  return (
    <>
      <div className="p-3 border-bottom">
        <div className="btn-group btn-group-sm" role="group" aria-label="Output step">
          {steps.map((name) => (
            <button
              key={name}
              type="button"
              className={`btn btn-outline-primary ${name === step ? "active" : ""}`}
              aria-pressed={name === step}
              onClick={() => setStep(name)}
            >
              {STEPS[name]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-grow-1 position-relative overflow-hidden">
        <div className="h-100 overflow-auto">
          {step === "verbatim" ? (
            <VerbatimView response={response} />
          ) : (
            <ResultView
              release={release}
              response={response}
              step={step}
              highlighted={highlighted}
              onQueryChange={onQueryChange}
            />
          )}
        </div>
        {isResultOf(response, "map_claims") && (
          <MapLegend release={release} response={response} step={step} onStepChange={setStep} />
        )}
      </div>
    </>
  );
}

function ResultView({
  release,
  response,
  step,
  highlighted,
  onQueryChange,
}: ViewProps & { step: MapStep; highlighted: Set<string> | null }) {
  if (!response.ok) return <div className="alert alert-danger m-3">{response.error}</div>;

  if (isResultOf(response, "map_claims")) {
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
  }

  if (isResultOf(response, "search_claims")) {
    return <ClaimList params={response.query.params} result={response.result} highlighted={highlighted} />;
  }

  if (isResultOf(response, "search_actors")) {
    return <ActorList params={response.query.params} result={response.result} />;
  }

  // TODO: show the results of other tools
  return null;
}
