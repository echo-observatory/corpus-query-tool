import { useState } from "react";

import type { ToolName, ToolResponse } from "@corpus-query-tool/engine";
import { formatForAgents } from "@corpus-query-tool/engine-api";

// TODO: add the augmented mode, for the tools that have it
const MODES = { gui: "GUI", verbatim: "Verbatim" };
type Mode = keyof typeof MODES;

/**
 * The output: the result of the query, for humans or exactly as agents get it.
 */
export function ViewPanel({ response }: { response: ToolResponse<ToolName> }) {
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
          <p className="p-3 font-monospace small text-break">{formatForAgents(response)}</p>
        ) : (
          <ResultView response={response} />
        )}
      </div>
    </>
  );
}

function ResultView({ response }: { response: ToolResponse<ToolName> }) {
  if (!response.ok) return <div className="alert alert-danger m-3">{response.error}</div>;

  // TODO: show a dataviz for each tool
  return <pre className="p-3">{JSON.stringify(response.result, null, 2)}</pre>;
}
