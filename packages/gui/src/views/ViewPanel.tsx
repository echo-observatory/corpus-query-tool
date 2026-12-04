import { useState } from "react";

import { type ReleaseEngine, type ToolName, type ToolResponse, isResultOf } from "@corpus-query-tool/engine";
import { type Query, formatForAgents } from "@corpus-query-tool/engine-api";

import { ClaimList } from "./ClaimList";
import { MapView } from "./MapView";

// TODO: add the augmented mode, for the tools that have it
const MODES = { gui: "GUI", verbatim: "Verbatim" };
type Mode = keyof typeof MODES;

// The page without its query, as the links of agents start
const GUI_URL = window.location.origin + window.location.pathname;

interface ViewProps {
  engine: ReleaseEngine;
  response: ToolResponse<ToolName>;
  // Interacting with a dataviz can change the query.
  onQueryChange: (query: Query) => void;
}

/**
 * The output: the result of the query, for humans or exactly as agents get it.
 */
export function ViewPanel({ engine, response, onQueryChange }: ViewProps) {
  const [mode, setMode] = useState<Mode>("gui");

  return (
    <>
      <div className="p-3 border-bottom">
        <div className="btn-group btn-group-sm" role="group" aria-label="Output mode">
          {(Object.keys(MODES) as Mode[]).map((name) => (
            <button
              key={name}
              type="button"
              className={`btn btn-outline-primary ${name === mode ? "active" : ""}`}
              aria-pressed={name === mode}
              onClick={() => setMode(name)}
            >
              {MODES[name]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-grow-1 overflow-auto">
        {mode === "verbatim" ? (
          <p className="p-3 font-monospace small text-break">{formatForAgents(response, GUI_URL)}</p>
        ) : (
          <ResultView engine={engine} response={response} onQueryChange={onQueryChange} />
        )}
      </div>
    </>
  );
}

function ResultView({ engine, response, onQueryChange }: ViewProps) {
  if (!response.ok) return <div className="alert alert-danger m-3">{response.error}</div>;

  if (isResultOf(response, "map_claims")) {
    const { tool, params } = response.query;
    return (
      <MapView
        map={engine.map}
        selection={response.selection}
        viewport={params.viewport}
        onViewportChange={(viewport) => onQueryChange({ tool, params: { ...params, viewport } })}
      />
    );
  }

  if (isResultOf(response, "search_claims")) {
    return <ClaimList params={response.query.params} result={response.result} />;
  }

  // TODO: show the results of other tools
  return null;
}
