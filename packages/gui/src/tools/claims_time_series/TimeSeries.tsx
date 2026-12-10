import { utcFormat } from "d3-time-format";
import { useMemo, useState } from "react";

import {
  MAX_TOP,
  SCALES,
  type Scale,
  type ToolParams,
  type ToolResult,
  checkScale,
  getBinEnd,
} from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

import type { Release } from "../../lib/app/engine";
import { type Hover, type Line, TimeChart } from "./TimeChart";
import { DAY, parseDate } from "./lib/time";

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

// Keys of lines: values cannot clash with the total.
const TOTAL_KEY = "total";
function getKey({ value }: Series): string {
  return `value:${value}`;
}

const formatDay = utcFormat("%b %-d, %Y");
const formatDayWithoutYear = utcFormat("%b %-d");

/**
 * Writes the days a bin counts, first and last included, such as "Jan 1 to Dec
 * 31, 2010": the time axis marks when bins start, not what they cover.
 */
function formatBin(scale: Scale, bin: string): string {
  const first = new Date(bin);
  const last = new Date(parseDate(getBinEnd(scale, bin)) - DAY);

  if (first.getTime() === last.getTime()) return formatDay(first);
  if (first.getUTCFullYear() === last.getUTCFullYear()) return `${formatDayWithoutYear(first)} to ${formatDay(last)}`;
  return `${formatDay(first)} to ${formatDay(last)}`;
}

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

  // The fields that the tool takes in this corpus, and its whole range
  const { groups, wholeRange } = useMemo(() => {
    const definition = release.engine.describe().find(({ name }) => name === "claims_time_series")!;
    const properties = definition.inputSchema.properties as {
      group_by: { enum: string[] };
      range: { default: string };
    };
    return { groups: properties.group_by.enum, wholeRange: properties.range.default };
  }, [release]);

  // Scales with too many periods over the range give an error. Checking them
  // takes time: not on each hover.
  const scales = useMemo(() => SCALES.filter((scale) => checkScale(scale, params.range) === null), [params.range]);

  // Like the sort of claims, changes apply at once.
  function change(changed: Partial<Query["params"]>) {
    const query = { tool: "claims_time_series", params: { ...params, ...changed } };
    window.location.hash = encodeLink({ query });
  }

  // A zoom leaves the scale out, so that the engine picks one for the new
  // range. Moving keeps it, unless it gives too many periods. Without a range,
  // it counts over the whole corpus.
  function changeRange(range: string | null, zoomed: boolean) {
    const changed: Query["params"] = { ...params };
    delete changed.range;
    if (range !== null) changed.range = range;

    const keepsScale = !zoomed && range !== null && checkScale(params.scale, range) === null;
    if (!keepsScale) delete changed.scale;

    window.location.hash = encodeLink({ query: { tool: "claims_time_series", params: changed } });
  }

  function toggle(value: string) {
    const hide = params.hide.includes(value)
      ? params.hide.filter((hidden) => hidden !== value)
      : [...params.hide, value];
    change({ hide });
  }

  const range = params.range.split(",") as [string, string];
  const limits = wholeRange.split(",") as [string, string];
  // The range is extended to whole bins: it can go beyond the corpus.
  const zoomedIn = range[0] > limits[0] || range[1] < limits[1];

  // Halfway between the start of each bin and the next one
  const centers = bins.map((bin) => {
    const start = new Date(bin).getTime();
    const end = new Date(getBinEnd(params.scale, bin)).getTime();
    return new Date((start + end) / 2);
  });

  // The hovered line, in the chart or in the legend
  const [hover, setHover] = useState<Hover | null>(null);

  // The total first, so that the values are drawn over it. Hidden ones have
  // no counts.
  const totalLabel = "All selected claims";
  const lines: Line[] = [];
  if (counts) lines.push({ key: TOTAL_KEY, label: totalLabel, color: TOTAL_COLOR, counts, strong: true });
  for (const item of series) {
    if (!item.counts) continue;
    const label = getValueLabel(params.group_by, item);
    lines.push({ key: getKey(item), label, color: SERIES_COLOR, counts: item.counts });
  }

  // Why some selected claims are not on the chart
  const leftOut: string[] = [];
  if (undated > 0) leftOut.push(`${undated} without dates`);
  if (out_of_range > 0) leftOut.push(`${out_of_range} outside the zoomed dates`);

  return (
    <div className="h-100 d-flex flex-column">
      <div className="bar bar-wrap justify-content-end gap-3">
        {zoomedIn && (
          <button
            type="button"
            className="btn btn-sm btn-outline-primary me-auto"
            onClick={() => changeRange(null, true)}
          >
            Reset zoom
          </button>
        )}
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
            {SCALES.map((scale) => (
              <option key={scale} value={scale} disabled={!scales.includes(scale)}>
                {SCALE_LABELS[scale]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex-shrink-0 p-3" style={{ height: "60%" }}>
        <TimeChart
          bins={bins}
          centers={centers}
          range={range}
          limits={limits}
          lines={lines}
          from={params.from}
          to={params.to}
          formatBin={(bin) => formatBin(params.scale, bin)}
          hover={hover}
          onHover={setHover}
          onRangeChange={(first, last, zoomed) => changeRange(`${first},${last}`, zoomed)}
        />
      </div>

      <div className="flex-grow-1 overflow-auto border-top p-3">
        <ul
          className="list-unstyled m-0"
          // Columns of at least 12rem, filled one after the other, top to bottom
          style={{ columns: "12rem", columnGap: "1rem" }}
        >
          <LegendItem
            label={totalLabel}
            claims={total - undated - out_of_range}
            checked={params.total}
            onChange={() => change({ total: !params.total })}
            highlighted={hover?.key === TOTAL_KEY}
            onHover={(hovered) => setHover(hovered ? { key: TOTAL_KEY, index: null } : null)}
            strong
          />
          {series.map((item) => (
            <LegendItem
              key={getKey(item)}
              label={getValueLabel(params.group_by, item)}
              claims={item.claims}
              checked={item.counts !== undefined}
              onChange={() => toggle(String(item.value))}
              highlighted={hover?.key === getKey(item)}
              onHover={(hovered) => setHover(hovered ? { key: getKey(item), index: null } : null)}
            />
          ))}
        </ul>

        {leftOut.length > 0 && (
          <p className="small text-body-secondary mt-3 mb-0">
            The chart leaves out {undated + out_of_range} of the {total} selected claims: {leftOut.join(" and ")}.
          </p>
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
  highlighted,
  onHover,
  strong,
}: {
  label: string;
  claims: number;
  checked: boolean;
  onChange: () => void;
  // When its line is hovered
  highlighted: boolean;
  onHover: (hovered: boolean) => void;
  strong?: boolean;
}) {
  return (
    <li style={{ breakInside: "avoid" }} onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)}>
      <label className={`d-flex gap-2 py-1 ${highlighted ? "text-primary" : ""}`}>
        <input type="checkbox" className="form-check-input flex-shrink-0" checked={checked} onChange={onChange} />
        <span className="lh-sm">
          <span className={`d-block ${strong ? "fw-bold" : ""}`}>{label}</span>
          <span className="d-block small text-body-secondary">{formatClaims(claims)}</span>
        </span>
      </label>
    </li>
  );
}
