import type { ReleaseEngine } from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

import { writeAgentPrompt } from "../lib/agentPrompt";
import { getFilters } from "../lib/filters";
import type { OnHighlight } from "../lib/highlight";
import { CodeSnippet } from "./CodeSnippet";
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
      <nav className="nav nav-pills font-monospace mb-3">
        {engine.describe().map(({ name }) => (
          <a
            key={name}
            className={`nav-link ${name === query?.tool ? "active" : ""}`}
            href={encodeLink({ query: switchTool(query, name) })}
          >
            {name}
          </a>
        ))}
      </nav>

      {/* The canonical query shows the defaults. An invalid query is shown as
      given, to be fixed. */}
      {query && (
        <QueryForm
          engine={engine}
          clusterColors={clusterColors}
          onHighlight={onHighlight}
          query={canonicalQuery ?? query}
        />
      )}

      {canonicalQuery && (
        <>
          <p className="small mb-2">To run this query with an agent, give it this text:</p>
          <CodeSnippet text={writeAgentPrompt(canonicalQuery)} />
        </>
      )}
    </>
  );
}
