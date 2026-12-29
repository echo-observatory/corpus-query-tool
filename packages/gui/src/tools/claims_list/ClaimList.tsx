import type { CorpusField, ToolParams, ToolResult } from "@corpus-query-tool/engine";
import { encodeLink } from "@corpus-query-tool/engine-api";

import { PageHeader } from "../../views/output/PageHeader";
import { ClaimItem } from "./ClaimItem";

/**
 * One page of claims, with its sort and links to the pages around it.
 */
export function ClaimList({
  fields,
  params,
  result,
  highlighted,
}: {
  // The corpus's own fields
  fields: CorpusField[];
  params: ToolParams<"claims_list">;
  result: ToolResult<"claims_list">;
  // The claims of a highlighted value of a filter
  highlighted: Set<string> | null;
}) {
  const { total, claims } = result;

  return (
    <div className="h-100 d-flex flex-column">
      <PageHeader query={{ tool: "claims_list", params }} items="claims" count={claims.length} total={total}>
        {/* A corpus without dates has no sort. Like pages, it applies at once. */}
        {params.sort && (
          <select
            className="form-select form-select-sm w-auto"
            aria-label="Sort"
            value={params.sort}
            onChange={(event) => {
              const sorted = { ...params, sort: event.target.value, offset: 0 };
              window.location.hash = encodeLink({ query: { tool: "claims_list", params: sorted } });
            }}
          >
            <option value="-date">Newest first</option>
            <option value="date">Oldest first</option>
          </select>
        )}
      </PageHeader>

      {/* The key makes each page start at its top, instead of keeping the scroll. */}
      <ol key={JSON.stringify(params)} className="list-unstyled flex-grow-1 overflow-auto m-0">
        {claims.map((claim) => (
          <ClaimItem
            key={claim.id}
            claim={claim}
            fields={fields}
            className={highlighted?.has(claim.id) ? "bg-primary-subtle" : ""}
          />
        ))}
      </ol>
    </div>
  );
}
