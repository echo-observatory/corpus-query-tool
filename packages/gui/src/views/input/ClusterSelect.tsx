import { useEffect, useMemo, useState } from "react";
import Select from "react-select";

import type { ReleaseEngine } from "@corpus-query-tool/engine";
import type { Query } from "@corpus-query-tool/engine-api";

import { getFilters } from "../../lib/input/filters";
import { type OnHighlight, hoverProps } from "../../lib/input/highlight";
import { selectProps } from "../../lib/input/selectProps";
import { Disc } from "../widgets/Disc";

// Under the input, as shortcuts
const TOP_CLUSTERS = 5;

interface ClusterOption {
  // The cluster number, as a link gives it
  value: string;
  label: string;
  color: string;
}

function toOption(cluster: number, colors: Map<number, string>): ClusterOption {
  return {
    value: String(cluster),
    label: cluster === -1 ? "No cluster" : `Cluster ${cluster}`,
    color: colors.get(cluster) ?? colors.get(-1)!,
  };
}

function OptionLabel({ label, color }: ClusterOption) {
  return (
    <span className="d-inline-flex align-items-center gap-2">
      <Disc color={color} />
      {label}
    </span>
  );
}

/**
 * Picks clusters, for the cluster filter. They are sent with the form as one
 * "cluster" field each. The largest clusters of the claims that the other
 * filters select come first, and the top ones are listed below, to add them
 * in one click.
 */
export function ClusterSelect({
  engine,
  clusterColors,
  onHighlight,
  query,
  onChange,
}: {
  engine: ReleaseEngine;
  clusterColors: Map<number, string>;
  onHighlight: OnHighlight;
  query: Query;
  // react-select sends no change event.
  onChange: () => void;
}) {
  const clusters = query.params.cluster;
  const [value, setValue] = useState<readonly ClusterOption[]>(() =>
    (Array.isArray(clusters) ? clusters : []).map((cluster) => toOption(Number(cluster), clusterColors)),
  );

  // The ids of the claims that the other filters select
  const [selection, setSelection] = useState<string[]>([]);
  useEffect(() => {
    let current = true;
    const params = getFilters(engine.filters, query, "cluster");
    engine.run({ tool: "claims_list", params: { ...params, limit: 1 } }).then((response) => {
      if (current) setSelection(response.ok ? response.selection : []);
    });
    return () => {
      current = false;
    };
  }, [engine, query]);

  // The clusters of the selection, largest first, then all others
  const options = useMemo(() => {
    const sizes = new Map<number, number>();
    for (const id of selection) {
      const cluster = engine.map.points.get(id)!.cluster;
      sizes.set(cluster, (sizes.get(cluster) ?? 0) + 1);
    }
    const all = [...clusterColors.keys()].sort((a, b) => (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0) || a - b);
    return {
      all: all.map((cluster) => toOption(cluster, clusterColors)),
      top: all.slice(0, TOP_CLUSTERS).filter((cluster) => sizes.has(cluster)),
    };
  }, [engine, clusterColors, selection]);

  function add(cluster: number) {
    if (value.some((option) => option.value === String(cluster))) return;
    setValue([...value, toOption(cluster, clusterColors)]);
    onChange();
  }

  return (
    <>
      <Select
        {...selectProps<ClusterOption, true>()}
        inputId="filter-cluster"
        name="cluster"
        isMulti
        isClearable
        options={options.all}
        value={value}
        onChange={(options) => {
          setValue(options);
          onChange();
        }}
        // Selected clusters show their claims while the mouse is over them.
        formatOptionLabel={(option, { context }) =>
          context === "value" ? (
            <span {...hoverProps(onHighlight, { filter: "cluster", value: option.value })}>
              <OptionLabel {...option} />
            </span>
          ) : (
            <OptionLabel {...option} />
          )
        }
        placeholder="Any cluster"
      />
      {options.top.length > 0 && (
        <div className="d-flex flex-wrap gap-1 mt-1">
          {options.top.map((cluster) => (
            <button
              key={cluster}
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => add(cluster)}
              {...hoverProps(onHighlight, { filter: "cluster", value: String(cluster) })}
            >
              <OptionLabel {...toOption(cluster, clusterColors)} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
