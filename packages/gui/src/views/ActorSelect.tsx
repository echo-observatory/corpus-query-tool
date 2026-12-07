import { uniqBy } from "lodash-es";
import { useMemo } from "react";
import AsyncSelect from "react-select/async";

import { FILTER_NAMES, type ReleaseEngine } from "@corpus-query-tool/engine";
import type { Query } from "@corpus-query-tool/engine-api";

import { selectProps } from "../lib/selectProps";

interface ActorOption {
  value: string;
  label: string;
}

// The actors whose names contain the input, as options.
async function findActors(engine: ReleaseEngine, params: Query["params"], name: string): Promise<ActorOption[]> {
  const response = await engine.run({ tool: "search_actors", params: { ...params, name, limit: 50 } });
  if (!response.ok) return [];
  return response.result.actors.map(({ id, name }) => ({ value: id, label: name }));
}

/**
 * Picks actors by name, for the actor filter. Its values are actor ids, sent
 * with the form as one "actor" field each.
 */
export function ActorSelect({ engine, query }: { engine: ReleaseEngine; query: Query }) {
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

  // The common filters of the query, but the actor one: its actors come
  // first, then all others.
  const selectionParams: Query["params"] = {};
  for (const name of FILTER_NAMES) {
    if (name !== "actor" && query.params[name] !== undefined) selectionParams[name] = query.params[name];
  }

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
      placeholder="Any actor"
    />
  );
}
