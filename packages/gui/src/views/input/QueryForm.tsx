import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { PiArrowCounterClockwise, PiBracketsCurly, PiFunnel, PiInfo, PiTrash } from "react-icons/pi";

import type { ReleaseEngine } from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

import { changedParams, countFilters } from "../../lib/input/filters";
import type { OnHighlight } from "../../lib/input/highlight";
import { getFieldLabel } from "../../lib/output/fields";
import { ClearableInput } from "../widgets/ClearableInput";
import { ModalLink } from "../widgets/ModalLink";
import { ActorSelect } from "./ActorSelect";
import { ClusterSelect } from "./ClusterSelect";
import { FieldSelect } from "./FieldSelect";
import { SearchSyntax } from "./SearchSyntax";
import { ZoneField } from "./ZoneField";

// The params that the form edits as plain text fields.
const TEXT_FIELDS = ["q", "from", "to"];
// The params that the form edits as lists, one field per value, besides the
// filters of the corpus's own fields
const LIST_FIELDS = ["actor", "zone", "cluster"];

// The value of a param, as a text field shows it.
function fieldValue(query: Query, name: string): string {
  const value = query.params[name];
  if (value === undefined || Array.isArray(value)) return "";
  return String(value);
}

// The params of the query, with the values of the form. The others stay: those
// of the tool, that its result sets, such as the sort or the viewport.
function readParams(form: HTMLFormElement, query: Query, lists: string[]): Query["params"] {
  const data = new FormData(form);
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
  for (const name of lists) {
    const values = data.getAll(name).filter((value) => value !== "");
    if (values.length > 0) {
      params[name] = values.map(String);
    } else {
      delete params[name];
    }
  }
  return params;
}

// Said after the label of a field whose value is not applied yet
function NotApplied({ changed }: { changed: boolean }) {
  return changed && <span className="small text-body-secondary ms-2">not applied</span>;
}

/**
 * Edits the filters of the query: they are the same for all tools. Submitting
 * it opens the new query, as a new entry of the browser history. Its buttons
 * stay in a bar under the fields, whatever their size, and the fields whose
 * values are not applied yet say so.
 */
export function QueryForm({
  engine,
  clusterColors,
  onHighlight,
  query,
  onSubmit,
}: {
  engine: ReleaseEngine;
  clusterColors: Map<number, string>;
  onHighlight: OnHighlight;
  query: Query;
  onSubmit: () => void;
}) {
  // Only the params that the tool has in this corpus: a corpus without dates
  // has no date filters.
  const properties = useMemo(() => {
    const definition = engine.describe().find(({ name }) => name === query.tool);
    return (definition?.inputSchema.properties ?? {}) as Record<string, { default?: unknown }>;
  }, [engine, query.tool]);
  const defaults = useMemo(
    () => Object.fromEntries(Object.entries(properties).map(([name, { default: value }]) => [name, value])),
    [properties],
  );
  const hasDates = "from" in properties;

  // The corpus's own fields with categories each have a filter.
  const fieldFilters = useMemo(() => engine.fields.filter(({ use }) => use === "filter"), [engine]);
  const lists = useMemo(() => [...LIST_FIELDS, ...fieldFilters.map(({ param }) => param)], [fieldFilters]);

  // Clearing empties the fields, without applying: the fields show this query
  // instead, until the query changes.
  const [clearedFor, setClearedFor] = useState<Query | null>(null);
  const shown = useMemo(() => {
    if (clearedFor !== query) return query;
    const params: Query["params"] = { ...query.params };
    for (const name of [...TEXT_FIELDS, ...lists]) delete params[name];
    return { tool: query.tool, params };
  }, [clearedFor, query, lists]);
  const zones = shown.params.zone;

  const form = useRef<HTMLFormElement>(null);
  // Fields change without events (react-select, clear buttons): they count
  // their edits, and the form is read once they are rendered.
  const [edits, setEdits] = useState(0);
  const onEdit = () => setEdits((count) => count + 1);
  // Remounts the fields, to drop their values.
  const [resets, setResets] = useState(0);
  // The params whose values are not applied yet
  const [changed, setChanged] = useState<string[]>([]);
  const [filled, setFilled] = useState(false);

  useEffect(() => {
    if (!form.current) return;
    const params = readParams(form.current, query, lists);
    setChanged(changedParams(params, query.params, defaults));
    setFilled(countFilters(engine.filters, { tool: query.tool, params }) > 0);
  }, [edits, resets, shown, query, defaults, lists, engine]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = readParams(event.currentTarget, query, lists);
    // New filters show their first page.
    delete params.offset;
    window.location.hash = encodeLink({ query: { tool: query.tool, params } });
    onSubmit();
  }

  function reset(cleared: boolean) {
    setClearedFor(cleared ? query : null);
    setResets((count) => count + 1);
  }

  const isChanged = (name: string) => changed.includes(name);

  return (
    <form ref={form} className="flex-grow-1 d-flex flex-column overflow-hidden" onSubmit={submit} onChange={onEdit}>
      <div className="bar">
        <strong>Filters</strong>
      </div>

      {/* The key resets the fields when the query changes, e.g. from the map. */}
      <div
        className="flex-grow-1 overflow-auto d-flex flex-column gap-3 p-3"
        key={`${encodeLink({ query: shown })} ${resets}`}
      >
        <div>
          <div className="form-label d-flex align-items-baseline justify-content-between">
            <label htmlFor="filter-q">
              Full-text search
              <NotApplied changed={isChanged("q")} />
            </label>
            <span className="small">
              <ModalLink icon={<PiBracketsCurly />} label="Syntax" title="Full-text search syntax">
                <SearchSyntax />
              </ModalLink>
            </span>
          </div>
          <ClearableInput id="filter-q" name="q" defaultValue={fieldValue(shown, "q")} onClear={onEdit} />
        </div>

        <div>
          <label htmlFor="filter-actor" className="form-label">
            Actors
            <NotApplied changed={isChanged("actor")} />
          </label>
          <ActorSelect engine={engine} onHighlight={onHighlight} query={shown} onChange={onEdit} />
        </div>

        <div>
          <label htmlFor="filter-cluster" className="form-label">
            Clusters
            <NotApplied changed={isChanged("cluster")} />
          </label>
          <ClusterSelect
            engine={engine}
            clusterColors={clusterColors}
            onHighlight={onHighlight}
            query={shown}
            onChange={onEdit}
          />
        </div>

        {fieldFilters.map((field) => (
          <div key={field.param}>
            <div className="form-label d-flex align-items-baseline justify-content-between">
              <label htmlFor={`filter-${field.param}`}>
                {getFieldLabel(field.param)}
                <NotApplied changed={isChanged(field.param)} />
              </label>
              <span className="small">
                <ModalLink icon={<PiInfo />} label="About" title={getFieldLabel(field.param)}>
                  <p className="mb-0">{field.description}</p>
                </ModalLink>
              </span>
            </div>
            <FieldSelect engine={engine} field={field} query={shown} onChange={onEdit} />
          </div>
        ))}

        {/* Only agents set zones: the form can only remove them. */}
        <div>
          <span className="form-label d-block">
            Zones
            <NotApplied changed={isChanged("zone")} />
          </span>
          <ZoneField zones={Array.isArray(zones) ? zones.map(String) : []} onChange={onEdit} />
        </div>

        {hasDates && (
          <div className="row">
            <div className="col">
              <label htmlFor="filter-from" className="form-label">
                From
                <NotApplied changed={isChanged("from")} />
              </label>
              <input
                id="filter-from"
                name="from"
                type="date"
                className="form-control"
                defaultValue={fieldValue(shown, "from")}
              />
            </div>
            <div className="col">
              <label htmlFor="filter-to" className="form-label">
                To
                <NotApplied changed={isChanged("to")} />
              </label>
              <input
                id="filter-to"
                name="to"
                type="date"
                className="form-control"
                defaultValue={fieldValue(shown, "to")}
              />
            </div>
          </div>
        )}
      </div>

      <div className="bar bar-wrap bar-bottom justify-content-end">
        <button
          type="button"
          className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1"
          title="Empty all the fields, without applying"
          disabled={!filled}
          onClick={() => reset(true)}
        >
          <PiTrash />
          Clear all
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1"
          title="Give the fields back the values of the applied filters"
          disabled={changed.length === 0}
          onClick={() => reset(false)}
        >
          <PiArrowCounterClockwise />
          Undo changes
        </button>
        <button
          type="submit"
          className="btn btn-sm btn-primary d-flex align-items-center gap-1"
          disabled={changed.length === 0}
        >
          <PiFunnel />
          Apply filters
        </button>
      </div>
    </form>
  );
}
