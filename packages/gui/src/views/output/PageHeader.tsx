import type { ReactNode } from "react";
import { PiCaretLeft, PiCaretRight } from "react-icons/pi";

import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

interface PageParams {
  offset: number;
  limit: number;
}

/**
 * Says which items of a list a page shows, with links to the pages around it,
 * after the controls of the list, if any (children).
 */
export function PageHeader({
  query,
  items,
  count,
  total,
  children,
}: {
  query: { tool: string; params: Query["params"] & PageParams };
  // What the list holds, e.g. "claims"
  items: string;
  // The number of items in the page
  count: number;
  total: number;
  children?: ReactNode;
}) {
  const { offset, limit } = query.params;
  const end = offset + count;
  const label = items.charAt(0).toUpperCase() + items.slice(1);

  return (
    <div className="bar">
      <span className="flex-grow-1">
        {count > 0 ? `${label} ${offset + 1} to ${end}, of ${total}` : `0 of ${total} ${items}`}
      </span>
      {children}
      <PageLink label={`Previous ${items}`} query={query} offset={offset > 0 ? Math.max(0, offset - limit) : null}>
        <PiCaretLeft size={16} />
      </PageLink>
      <PageLink label={`Next ${items}`} query={query} offset={end < total && count > 0 ? end : null}>
        <PiCaretRight size={16} />
      </PageLink>
    </div>
  );
}

function PageLink({
  label,
  query,
  offset,
  children,
}: {
  label: string;
  query: Query;
  // Null if there is no such page
  offset: number | null;
  children: ReactNode;
}) {
  return (
    <a
      className={`btn btn-sm btn-ghost d-flex p-2 ${offset === null ? "disabled" : ""}`}
      aria-label={label}
      aria-disabled={offset === null}
      href={offset === null ? undefined : encodeLink({ query: { ...query, params: { ...query.params, offset } } })}
    >
      {children}
    </a>
  );
}
