import type { ReleaseEngine, ToolParams, ToolResult } from "@corpus-query-tool/engine";
import { encodeLink } from "@corpus-query-tool/engine-api";

import { getFilters } from "../../lib/input/filters";
import { PageHeader } from "../../views/output/PageHeader";

/**
 * One page of actors. Each one links to its claims, with the other filters.
 */
export function ActorList({
  engine,
  params,
  result,
}: {
  engine: ReleaseEngine;
  params: ToolParams<"actors_list">;
  result: ToolResult<"actors_list">;
}) {
  const { total, actors } = result;
  const filters = getFilters(engine.filters, { tool: "actors_list", params }, "actor");

  return (
    <div className="h-100 d-flex flex-column">
      <PageHeader query={{ tool: "actors_list", params }} items="actors" count={actors.length} total={total} />

      {/* The key makes each page start at its top, instead of keeping the scroll. */}
      <ol key={JSON.stringify(params)} className="list-unstyled flex-grow-1 overflow-auto m-0">
        {actors.map(({ id, name, kind, claims }) => (
          <li key={id} className="border-bottom">
            <a
              className="d-flex gap-3 p-3 text-reset text-decoration-none"
              href={encodeLink({ query: { tool: "claims_list", params: { ...filters, actor: [id] } } })}
            >
              <span className="flex-grow-1">
                <strong>{name}</strong>
                {kind && <span className="text-secondary">, {kind}</span>}
              </span>
              <span className="text-nowrap text-secondary">{claims === 1 ? "1 claim" : `${claims} claims`}</span>
              <span className="text-nowrap text-secondary font-monospace">{id}</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
