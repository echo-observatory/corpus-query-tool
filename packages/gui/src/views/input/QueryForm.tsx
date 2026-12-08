import type { FormEvent } from "react";

import type { ReleaseEngine } from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

import type { OnHighlight } from "../../lib/input/highlight";
import { ClearableInput } from "../widgets/ClearableInput";
import { ActorSelect } from "./ActorSelect";
import { ClusterSelect } from "./ClusterSelect";

// The params that the form edits as plain text fields.
const TEXT_FIELDS = ["text", "from", "to", "sort"];
// The params that the form edits with react-select, one field per value
const LIST_FIELDS = ["actor", "cluster"];

// The value of a param, as a text field shows it.
function fieldValue(query: Query, name: string): string {
  const value = query.params[name];
  if (value === undefined || Array.isArray(value)) return "";
  return String(value);
}

/**
 * Edits the query. Submitting it opens the new query, as a new entry of the
 * browser history.
 */
export function QueryForm({
  engine,
  clusterColors,
  onHighlight,
  query,
}: {
  engine: ReleaseEngine;
  clusterColors: Map<number, string>;
  onHighlight: OnHighlight;
  query: Query;
}) {
  // Only the params that the tool has in this corpus: a corpus without dates
  // has no date filters, nor sort.
  const definition = engine.describe().find(({ name }) => name === query.tool);
  const properties = (definition?.inputSchema.properties ?? {}) as Record<string, unknown>;
  const hasDates = "from" in properties;
  const hasSort = "sort" in properties;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);

    const params: Query["params"] = { ...query.params };
    for (const name of TEXT_FIELDS) {
      const value = data.get(name);
      if (typeof value === "string" && value !== "") {
        params[name] = value;
      } else {
        delete params[name];
      }
    }
    // react-select sends an empty value when nothing is selected.
    for (const name of LIST_FIELDS) {
      const values = data.getAll(name).filter((value) => value !== "");
      if (values.length > 0) {
        params[name] = values.map(String);
      } else {
        delete params[name];
      }
    }

    // New filters show their first page.
    delete params.offset;

    window.location.hash = encodeLink({ query: { tool: query.tool, params } });
  }

  // Opens the query without the params of the form. The others stay, e.g.
  // the viewport of the map.
  function reset() {
    const params: Query["params"] = { ...query.params };
    for (const name of [...TEXT_FIELDS, ...LIST_FIELDS, "offset"]) delete params[name];
    window.location.hash = encodeLink({ query: { tool: query.tool, params } });
  }

  return (
    // The key resets the fields when the query changes, e.g. from the map.
    <form key={encodeLink({ query })} className="mb-4" onSubmit={submit}>
      <div className="mb-3">
        <label htmlFor="filter-text" className="form-label">
          Text
        </label>
        <ClearableInput id="filter-text" name="text" defaultValue={fieldValue(query, "text")} />
      </div>

      <div className="mb-3">
        <label htmlFor="filter-actor" className="form-label">
          Actors
        </label>
        <ActorSelect engine={engine} onHighlight={onHighlight} query={query} />
      </div>

      <div className="mb-3">
        <label htmlFor="filter-cluster" className="form-label">
          Clusters
        </label>
        <ClusterSelect engine={engine} clusterColors={clusterColors} onHighlight={onHighlight} query={query} />
      </div>

      {hasDates && (
        <div className="row mb-3">
          <div className="col">
            <label htmlFor="filter-from" className="form-label">
              From
            </label>
            <input
              id="filter-from"
              name="from"
              type="date"
              className="form-control"
              defaultValue={fieldValue(query, "from")}
            />
          </div>
          <div className="col">
            <label htmlFor="filter-to" className="form-label">
              To
            </label>
            <input
              id="filter-to"
              name="to"
              type="date"
              className="form-control"
              defaultValue={fieldValue(query, "to")}
            />
          </div>
        </div>
      )}

      {hasSort && (
        <div className="mb-3">
          <label htmlFor="param-sort" className="form-label">
            Sort
          </label>
          <select id="param-sort" name="sort" className="form-select" defaultValue={fieldValue(query, "sort")}>
            <option value="-date">Newest first</option>
            <option value="date">Oldest first</option>
          </select>
        </div>
      )}

      <div className="d-flex gap-2">
        <button type="button" className="btn btn-outline-secondary" onClick={reset}>
          Reset
        </button>
        <button type="submit" className="btn btn-primary">
          Apply
        </button>
      </div>
    </form>
  );
}
