import type { ReactNode } from "react";
import { PiCaretLeft, PiCaretRight } from "react-icons/pi";

import type { ToolParams, ToolResult } from "@corpus-query-tool/engine";
import { encodeLink } from "@corpus-query-tool/engine-api";

import { formatDates } from "../lib/dates";

type Params = ToolParams<"search_claims">;

/**
 * One page of claims, with links to the pages around it.
 */
export function ClaimList({
  params,
  result,
  highlighted,
}: {
  params: Params;
  result: ToolResult<"search_claims">;
  // The claims of a highlighted value of a filter
  highlighted: Set<string> | null;
}) {
  const { offset, limit } = params;
  const { total, claims } = result;
  const end = offset + claims.length;

  return (
    <div className="h-100 d-flex flex-column">
      <div className="d-flex align-items-center px-3 py-2 border-bottom">
        <span className="flex-grow-1">
          {claims.length > 0 ? `Claims ${offset + 1} to ${end}, of ${total}` : `0 of ${total} claims`}
        </span>
        <PageLink label="Previous claims" params={params} offset={offset > 0 ? Math.max(0, offset - limit) : null}>
          <PiCaretLeft size={16} />
        </PageLink>
        <PageLink label="Next claims" params={params} offset={end < total && claims.length > 0 ? end : null}>
          <PiCaretRight size={16} />
        </PageLink>
      </div>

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

function PageLink({
  label,
  params,
  offset,
  children,
}: {
  label: string;
  params: Params;
  // Null if there is no such page
  offset: number | null;
  children: ReactNode;
}) {
  return (
    <a
      className={`btn btn-sm btn-ghost d-flex p-2 ${offset === null ? "disabled" : ""}`}
      aria-label={label}
      aria-disabled={offset === null}
      href={
        offset === null ? undefined : encodeLink({ query: { tool: "search_claims", params: { ...params, offset } } })
      }
    >
      {children}
    </a>
  );
}
