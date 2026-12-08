import { PiRobot } from "react-icons/pi";

import type { ReleaseEngine } from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

import { writeAgentPrompt } from "../../lib/input/agentPrompt";
import { getFilters } from "../../lib/input/filters";
import type { OnHighlight } from "../../lib/input/highlight";
import { CodeSnippet } from "../widgets/CodeSnippet";
import { QueryForm } from "./QueryForm";

// Switching tools keeps the common filters, and resets the params of the tool.
function switchTool(query: Query | null, tool: string): Query {
  return { tool, params: getFilters(query) };
}

/**
 * The input: everything the user can do.
 */
export function ToolPanel({
  engine,
  clusterColors,
  onHighlight,
  query,
  canonicalQuery,
}: {
  engine: ReleaseEngine;
  clusterColors: Map<number, string>;
  onHighlight: OnHighlight;
  query: Query | null;
  // The query as the engine ran it, or null if it is not valid.
  canonicalQuery: Query | null;
}) {
  return (
    <>
      <div className="p-3">
        <nav className="btn-group mb-3" aria-label="Tool">
          {engine.describe().map(({ name }) => (
            <a
              key={name}
              className={`btn btn-outline-primary font-monospace ${name === query?.tool ? "active" : ""}`}
              aria-current={name === query?.tool ? "page" : undefined}
              href={encodeLink({ query: switchTool(query, name) })}
            >
              {name}
            </a>
          ))}
        </nav>

        {/* The canonical query shows the defaults. An invalid query is shown
        as given, to be fixed. */}
        {query && (
          <QueryForm
            engine={engine}
            clusterColors={clusterColors}
            onHighlight={onHighlight}
            query={canonicalQuery ?? query}
          />
        )}
      </div>

      {canonicalQuery && (
        <div className="p-3 border-top">
          <h2 className="h6 d-flex align-items-center gap-2">
            <PiRobot />
            Run this query with an agent
          </h2>
          <p className="small mb-2">Give it this text:</p>
          <CodeSnippet text={writeAgentPrompt(canonicalQuery)} />
        </div>
      )}
    </>
  );
}
