import { uniqBy } from "lodash-es";
import { useMemo } from "react";
import AsyncSelect from "react-select/async";

import type { ReleaseEngine } from "@corpus-query-tool/engine";
import type { Query } from "@corpus-query-tool/engine-api";

import { getFilters } from "../../lib/input/filters";
import { type OnHighlight, hoverProps } from "../../lib/input/highlight";
import { selectProps } from "../../lib/input/selectProps";

interface ActorOption {
  value: string;
  label: string;
}

// The actors whose names contain the input, as options.
async function findActors(engine: ReleaseEngine, params: Query["params"], name: string): Promise<ActorOption[]> {
  const response = await engine.run({ tool: "actors_list", params: { ...params, name, limit: 50 } });
  if (!response.ok) return [];
  return response.result.actors.map(({ id, name }) => ({ value: id, label: name }));
}

/**
 * Picks actors by name, for the actor filter. Its values are actor ids, sent
 * with the form as one "actor" field each.
 */
export function ActorSelect({
  engine,
  onHighlight,
  query,
  onChange,
}: {
  engine: ReleaseEngine;
  onHighlight: OnHighlight;
  query: Query;
  // react-select sends no change event.
  onChange: () => void;
}) {
  const actorNames = useMemo(() => {
    const names = new Map<string, string>();
    for (const { actor } of engine.claims.values()) names.set(actor.id, actor.name);
    return names;
  }, [engine.claims]);

  const ids = query.params.actor;
  const defaultValue = (Array.isArray(ids) ? ids : []).map(String).map((id) => ({
    value: id,
    label: actorNames.get(id) ?? id,
  }));

  // The actors of the claims that the other filters select come first.
  const selectionParams = getFilters(engine.filters, query, "actor");

  async function loadOptions(input: string): Promise<ActorOption[]> {
    const [selected, all] = await Promise.all([
      findActors(engine, selectionParams, input),
      findActors(engine, {}, input),
    ]);
    return uniqBy([...selected, ...all], "value");
  }

  return (
    <AsyncSelect
      {...selectProps<ActorOption, true>()}
      inputId="filter-actor"
      name="actor"
      isMulti
      isClearable
      defaultOptions
      loadOptions={loadOptions}
      defaultValue={defaultValue}
      onChange={onChange}
      placeholder="Any actor"
      // Selected actors show their claims while the mouse is over them.
      formatOptionLabel={({ value, label }, { context }) =>
        context === "value" ? <span {...hoverProps(onHighlight, { filter: "actor", value })}>{label}</span> : label
      }
    />
  );
}
