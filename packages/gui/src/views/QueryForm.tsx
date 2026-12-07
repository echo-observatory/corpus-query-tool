import type { FormEvent } from "react";

import type { ReleaseEngine } from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

import { ActorSelect } from "./ActorSelect";

// The params that the form edits as plain text fields.
const TEXT_FIELDS = ["text", "from", "to", "sort"];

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
export function QueryForm({ engine, query }: { engine: ReleaseEngine; query: Query }) {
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
    const actors = data.getAll("actor").filter((id) => id !== "");
    if (actors.length > 0) {
      params.actor = actors.map(String);
    } else {
      delete params.actor;
    }

    // New filters show their first page.
    delete params.offset;

    window.location.hash = encodeLink({ query: { tool: query.tool, params } });
  }

  return (
    // The key resets the fields when the query changes, e.g. from the map.
    <form key={encodeLink({ query })} className="mb-4" onSubmit={submit}>
      <div className="mb-3">
        <label htmlFor="filter-text" className="form-label">
          Text
        </label>
        <input
          id="filter-text"
          name="text"
          type="search"
          className="form-control"
          defaultValue={fieldValue(query, "text")}
        />
      </div>

      <div className="mb-3">
        <label htmlFor="filter-actor" className="form-label">
          Actors
        </label>
        <ActorSelect engine={engine} query={query} />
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

      <button type="submit" className="btn btn-primary">
        Apply
      </button>
    </form>
  );
}
