import { useMemo, useState } from "react";

import { MAX_TOP, SCALES, type Scale, type ToolParams, type ToolResult, checkScale } from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

import type { Release } from "../../lib/app/engine";
import { getFieldLabel, getValueLabel as getFieldValueLabel } from "../../lib/output/fields";
import { type Hover, type Line, TimeChart } from "./TimeChart";
import { usePreviewResult } from "./usePreviewResult";

type Params = ToolParams<"claims_time_series">;
type Series = ToolResult<"claims_time_series">["series"][number];

// No colors for now: they would clash with those of clusters.
const TOTAL_COLOR = "var(--bs-body-color)";
const SERIES_COLOR = "var(--bs-gray-500)";

const SCALE_LABELS: Record<Scale, string> = {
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

const TOPS = Array.from({ length: MAX_TOP }, (_, index) => index + 1);

// Zones are groups of their own: other groups are fields of the corpus.
function isZones(groupBy: string): boolean {
  return /^zone_[A-Z]+$/.test(groupBy);
}

function getGroupLabel(groupBy: string): string {
  if (groupBy === "actor") return "Actors";
  if (groupBy === "cluster") return "Clusters";
  // "zone_B"
  if (isZones(groupBy)) return `Zones, level ${groupBy.slice("zone_".length)}`;
  return getFieldLabel(groupBy);
}

function getValueLabel(groupBy: string, { value, name }: Series): string {
  if (name !== undefined) return name;
  if (groupBy === "cluster") return value === -1 ? "No cluster" : `Cluster ${value}`;
  if (isZones(groupBy)) return `Zone ${value}`;
  return getFieldValueLabel(groupBy, String(value));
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

  // The query for other dates. A zoom leaves the scale out, so that the engine
  // picks one for the new range. Moving keeps it, unless it gives too many
  // periods. Without a range, it counts over the whole corpus.
  function queryForRange(range: string | null, zoomed: boolean): Query {
    const changed: Query["params"] = { ...params };
    delete changed.range;
    if (range !== null) changed.range = range;

    const keepsScale = !zoomed && range !== null && checkScale(params.scale, range) === null;
    if (!keepsScale) delete changed.scale;

    return { tool: "claims_time_series", params: changed };
  }

  function changeRange(range: string | null, zoomed: boolean) {
    window.location.hash = encodeLink({ query: queryForRange(range, zoomed) });
  }

  // During a gesture, the chart shows the counts of its dates, as soon as the
  // engine gives them. They are over once the new range comes.
  const preview = usePreviewResult(release.engine);
  const shown = preview.preview?.base === params.range ? preview.preview : null;
  const shownScale = shown?.params.scale ?? params.scale;
  const { total, undated, out_of_range, bins, counts, series } = shown?.result ?? result;

  function toggle(value: string) {
    const hide = params.hide.includes(value)
      ? params.hide.filter((hidden) => hidden !== value)
      : [...params.hide, value];
    change({ hide });
  }

  const range = params.range.split(",") as [string, string];
  const shownRange = (shown?.params.range ?? params.range).split(",") as [string, string];
  const limits = wholeRange.split(",") as [string, string];
  // The range is extended to whole bins: it can go beyond the corpus.
  const zoomedIn = range[0] > limits[0] || range[1] < limits[1];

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
          scale={shownScale}
          range={range}
          shownRange={shownRange}
          limits={limits}
          lines={lines}
          from={params.from}
          to={params.to}
          hover={hover}
          onHover={setHover}
          onRangeChange={(first, last, zoomed) => changeRange(`${first},${last}`, zoomed)}
          onPreview={(first, last, zoomed) => preview.request(params.range, queryForRange(`${first},${last}`, zoomed))}
          onPreviewEnd={preview.clear}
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
