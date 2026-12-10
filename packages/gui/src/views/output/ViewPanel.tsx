import { useState } from "react";

import { type ToolName, type ToolResponse, isResultOf } from "@corpus-query-tool/engine";
import type { Query } from "@corpus-query-tool/engine-api";

import type { Release } from "../../lib/app/engine";
import { type Highlight, useHighlightedClaims } from "../../lib/input/highlight";
import { DEFAULT_STEPS, type MapStep, STEPS, STEP_SUMMARIES, type Step } from "../../lib/output/steps";
import { TOOL_VIEWS } from "../../tools";
import { MapLegend } from "../../tools/claims_map/views/MapLegend";
import type { ToolView } from "../../tools/tool";
import { AgentButton } from "./AgentButton";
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
}: ViewProps & {
  highlight: Highlight | null;
}) {
  const highlighted = useHighlightedClaims(release.engine, highlight);
  const [chosenStep, setStep] = useState<Step>("claims");

  // An error has no result to show in steps.
  const steps = response.ok ? TOOL_VIEWS[response.query.tool].steps : DEFAULT_STEPS;
  const step = steps.includes(chosenStep) ? chosenStep : "claims";

  return (
    <>
      <div className="bar">
        {/* Narrow pages need the room for the steps. */}
        <span className="d-none d-md-inline small text-body-secondary">View:</span>
        <div className="btn-group btn-group-sm" role="group" aria-label="View">
          {steps.map((name) => (
            <button
              key={name}
              type="button"
              className={`btn btn-outline-primary ${name === step ? "active" : ""}`}
              aria-pressed={name === step}
              title={STEP_SUMMARIES[name]}
              onClick={() => setStep(name)}
            >
              {STEPS[name]}
            </button>
          ))}
        </div>
        {/* Stretched: without its label, on narrow pages, the button would be
            lower than the steps. */}
        <div className="d-flex gap-2 ms-auto align-self-stretch">
          {/* The query as the engine ran it: an agent gets the same result. */}
          {response.ok && <AgentButton query={response.query} />}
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
        {isResultOf(response, "claims_map") && (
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

  // Sound: the tool of the response picks its view, but TypeScript cannot
  // follow it.
  const { View } = TOOL_VIEWS[response.query.tool] as ToolView<ToolName>;
  return (
    <View release={release} response={response} step={step} highlighted={highlighted} onQueryChange={onQueryChange} />
  );
}
