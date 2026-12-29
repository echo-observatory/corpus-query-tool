import { useEffect, useState } from "react";
import Select from "react-select";

import { type CorpusField, NO_VALUE, type ReleaseEngine, isResultOf } from "@corpus-query-tool/engine";
import type { Query } from "@corpus-query-tool/engine-api";

import { getFilters } from "../../lib/input/filters";
import { selectProps } from "../../lib/input/selectProps";
import { getValueLabel } from "../../lib/output/fields";

interface ValueOption {
  // As a link gives it
  value: string;
  label: string;
}

function toOption(param: string, value: string, claims?: number): ValueOption {
  const label = getValueLabel(param, value);
  return { value, label: claims === undefined ? label : `${label} (${claims})` };
}

/**
 * Picks values of a field of the corpus with categories, for its filter. They
 * are sent with the form as one field each, named after the filter. Options
 * say how many of the claims that the other filters select have each value.
 */
export function FieldSelect({
  engine,
  field,
  query,
  onChange,
}: {
  engine: ReleaseEngine;
  field: CorpusField;
  query: Query;
  // react-select sends no change event.
  onChange: () => void;
}) {
  const { param, table, name } = field;
  const values = query.params[param];
  const [value, setValue] = useState<readonly ValueOption[]>(() =>
    (Array.isArray(values) ? values : []).map((value) => toOption(param, String(value))),
  );

  // The number of claims with each value, among those of the other filters
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    let current = true;
    const params = getFilters(engine.filters, query, param);
    engine.runAny({ tool: "corpus_description", params }).then((response) => {
      if (!current || !isResultOf(response, "corpus_description")) return;
      const described = response.result.fields[table].find((described) => described.name === name);
      const counted = described && "values" in described ? described.values : [];
      setCounts(new Map(counted.map(({ value, claims }) => [value, claims])));
    });
    return () => {
      current = false;
    };
  }, [engine, query, param, table, name]);

  const options = [...field.values, NO_VALUE].map((value) => toOption(param, value, counts.get(value) ?? 0));

  return (
    <Select
      {...selectProps<ValueOption, true>()}
      inputId={`filter-${param}`}
      name={param}
      isMulti
      isClearable
      options={options}
      value={value}
      onChange={(options) => {
        setValue(options.map(({ value }) => toOption(param, value)));
        onChange();
      }}
      placeholder="Any value"
    />
  );
}
