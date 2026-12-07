import { FILTER_NAMES, type ReleaseEngine } from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

import { writeAgentPrompt } from "../lib/agentPrompt";
import { CodeSnippet } from "./CodeSnippet";
import { QueryForm } from "./QueryForm";

// Switching tools keeps the common filters, and resets the params of the tool.
function switchTool(query: Query | null, tool: string): Query {
  const params: Query["params"] = {};
  for (const name of FILTER_NAMES) {
    const value = query?.params[name];
    if (value !== undefined) params[name] = value;
  }
  return { tool, params };
}

/**
 * The input: everything the user can do.
 */
export function ToolPanel({
  engine,
  query,
  canonicalQuery,
}: {
  engine: ReleaseEngine;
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
      {query && <QueryForm engine={engine} query={canonicalQuery ?? query} />}

      {canonicalQuery && (
        <>
          <p className="small mb-2">To run this query with an agent, give it this text:</p>
          <CodeSnippet text={writeAgentPrompt(canonicalQuery)} />
        </>
      )}
    </>
  );
}
