import { useMemo } from "react";

import { MAX_TOP, SCALES, type ToolParams, type ToolResult, checkScale } from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

import type { Release } from "../../lib/app/engine";
import { type Line, TimeChart } from "./TimeChart";

type Params = ToolParams<"claims_time_series">;
type Series = ToolResult<"claims_time_series">["series"][number];

// No colors for now: they would clash with those of clusters.
const TOTAL_COLOR = "var(--bs-body-color)";
const SERIES_COLOR = "var(--bs-gray-500)";

const SCALE_LABELS: Record<string, string> = {
  day: "Days",
  week: "Weeks",
  month: "Months",
  quarter: "Quarters",
  year: "Years",
};

const TOPS = Array.from({ length: MAX_TOP }, (_, index) => index + 1);

function getGroupLabel(groupBy: string): string {
  if (groupBy === "actor") return "Actors";
  if (groupBy === "actor_kind") return "Actor kinds";
  if (groupBy === "cluster") return "Clusters";
  // "zone_B"
  return `Zones, level ${groupBy.slice("zone_".length)}`;
}

function getValueLabel(groupBy: string, { value, name }: Series): string {
  if (name !== undefined) return name;
  if (groupBy === "actor_kind") return value === "none" ? "No kind" : String(value);
  if (groupBy === "cluster") return value === -1 ? "No cluster" : `Cluster ${value}`;
  return `Zone ${value}`;
}

function formatClaims(claims: number): string {
  return claims === 1 ? "1 claim" : `${claims} claims`;
}

/**
 * The counts of claims over time, overall and for the values of a field, with
 * the field, the scale and the number of values to pick, and the values to
 * show.
 */
export function TimeSeries({
  release,
  params,
  result,
}: {
  release: Release;
  params: Params;
  result: ToolResult<"claims_time_series">;
}) {
  const { total, undated, out_of_range, bins, counts, series } = result;

  // The fields that the tool takes in this corpus
  const groups = useMemo(() => {
    const definition = release.engine.describe().find(({ name }) => name === "claims_time_series")!;
    const properties = definition.inputSchema.properties as Record<string, { enum: string[] }>;
    return properties.group_by.enum;
  }, [release]);

  // Like the sort of claims, changes apply at once.
  function change(changed: Partial<Query["params"]>) {
    const query = { tool: "claims_time_series", params: { ...params, ...changed } };
    window.location.hash = encodeLink({ query });
  }

  function toggle(value: string) {
    const hide = params.hide.includes(value)
      ? params.hide.filter((hidden) => hidden !== value)
      : [...params.hide, value];
    change({ hide });
  }

  // The total first, so that the values are drawn over it. Hidden ones have
  // no counts.
  const lines: Line[] = [];
  if (counts) lines.push({ key: "total", color: TOTAL_COLOR, counts, strong: true });
  for (const item of series) {
    if (item.counts) lines.push({ key: String(item.value), color: SERIES_COLOR, counts: item.counts });
  }

  const notCounted: string[] = [];
  if (undated > 0) notCounted.push(`${formatClaims(undated)} without dates`);
  if (out_of_range > 0) notCounted.push(`${formatClaims(out_of_range)} out of the range`);

  return (
    <div className="h-100 d-flex flex-column">
      <div className="bar bar-wrap justify-content-end gap-3">
        <label className="d-flex align-items-center gap-2 small text-body-secondary">
          Group by
          {/* Values differ from one field to another: none stays hidden. */}
          <select
            className="form-select form-select-sm w-auto"
            value={params.group_by}
            onChange={(event) => change({ group_by: event.target.value, hide: [] })}
          >
            {groups.map((groupBy) => (
              <option key={groupBy} value={groupBy}>
                {getGroupLabel(groupBy)}
              </option>
            ))}
          </select>
        </label>
        <label className="d-flex align-items-center gap-2 small text-body-secondary">
          Show
          <select
            className="form-select form-select-sm w-auto"
            value={params.top}
            onChange={(event) => change({ top: event.target.value })}
          >
            {TOPS.map((top) => (
              <option key={top} value={top}>
                {top}
              </option>
            ))}
          </select>
        </label>
        <label className="d-flex align-items-center gap-2 small text-body-secondary">
          Per
          <select
            className="form-select form-select-sm w-auto"
            value={params.scale}
            onChange={(event) => change({ scale: event.target.value })}
          >
            {/* Scales with too many periods over the range give an error. */}
            {SCALES.map((scale) => (
              <option key={scale} value={scale} disabled={checkScale(scale, params.range) !== null}>
                {SCALE_LABELS[scale]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex-shrink-0 p-3" style={{ height: "60%" }}>
        <TimeChart bins={bins} lines={lines} from={params.from} to={params.to} />
      </div>

      <div className="flex-grow-1 overflow-auto border-top p-3">
        <ul
          className="list-unstyled m-0"
          // Columns of at least 12rem, filled one after the other, top to bottom
          style={{ columns: "12rem", columnGap: "1rem" }}
        >
          <LegendItem
            label="All selected claims"
            claims={total - undated - out_of_range}
            checked={params.total}
            onChange={() => change({ total: !params.total })}
            strong
          />
          {series.map((item) => (
            <LegendItem
              key={String(item.value)}
              label={getValueLabel(params.group_by, item)}
              claims={item.claims}
              checked={item.counts !== undefined}
              onChange={() => toggle(String(item.value))}
            />
          ))}
        </ul>

        {notCounted.length > 0 && (
          <p className="small text-body-secondary mt-3 mb-0">Not counted: {notCounted.join(", ")}.</p>
        )}
      </div>
    </div>
  );
}

function LegendItem({
  label,
  claims,
  checked,
  onChange,
  strong,
}: {
  label: string;
  claims: number;
  checked: boolean;
  onChange: () => void;
  strong?: boolean;
}) {
  return (
    <li style={{ breakInside: "avoid" }}>
      <label className="d-flex gap-2 py-1">
        <input type="checkbox" className="form-check-input flex-shrink-0" checked={checked} onChange={onChange} />
        <span className="lh-sm">
          <span className={`d-block ${strong ? "fw-bold" : ""}`}>{label}</span>
          <span className="d-block small text-body-secondary">{formatClaims(claims)}</span>
        </span>
      </label>
    </li>
  );
}
