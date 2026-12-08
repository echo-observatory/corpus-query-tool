import type { ToolParams, ToolResult } from "@corpus-query-tool/engine";

import { PageHeader } from "../../views/output/PageHeader";
import { formatDates } from "./dates";

/**
 * One page of claims, with links to the pages around it.
 */
export function ClaimList({
  params,
  result,
  highlighted,
}: {
  params: ToolParams<"search_claims">;
  result: ToolResult<"search_claims">;
  // The claims of a highlighted value of a filter
  highlighted: Set<string> | null;
}) {
  const { total, claims } = result;

  return (
    <div className="h-100 d-flex flex-column">
      <PageHeader query={{ tool: "search_claims", params }} items="claims" count={claims.length} total={total} />

      {/* The key makes each page start at its top, instead of keeping the scroll. */}
      <ol key={JSON.stringify(params)} className="list-unstyled flex-grow-1 overflow-auto m-0">
        {claims.map(({ id, actor, text, from, to }) => (
          <li key={id} className={`p-3 border-bottom ${highlighted?.has(id) ? "bg-primary-subtle" : ""}`}>
            <div className="d-flex gap-3 small text-secondary mb-1">
              <span className="flex-grow-1">
                <strong className="text-body">{actor.name}</strong>
                {actor.kind && `, ${actor.kind}`}
              </span>
              <span className="text-nowrap">{formatDates(from, to)}</span>
              <span className="text-nowrap font-monospace">{id}</span>
            </div>
            {text}
          </li>
        ))}
      </ol>
    </div>
  );
}
