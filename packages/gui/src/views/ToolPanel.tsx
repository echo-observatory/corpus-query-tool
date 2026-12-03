import { FILTER_NAMES, type ReleaseEngine } from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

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
export function ToolPanel({ engine, query }: { engine: ReleaseEngine; query: Query | null }) {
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

      {/* TODO: edit the query with a form */}
      {query && <p className="font-monospace text-break">{encodeLink({ query })}</p>}
    </>
  );
}
