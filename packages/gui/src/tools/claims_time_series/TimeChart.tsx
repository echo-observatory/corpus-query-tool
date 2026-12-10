import { scaleLinear, scaleUtc } from "d3-scale";
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";

const MARGIN = { top: 8, right: 16, bottom: 24, left: 40 };
// Room for one label of the time axis
const TICK_WIDTH = 100;
// How close to a point the pointer must be to hover its line, in pixels
const HOVER_DISTANCE = 24;
const HIGHLIGHT_COLOR = "var(--bs-primary)";

export interface Line {
  key: string;
  label: string;
  color: string;
  // One per bin
  counts: number[];
  // Thicker, for the total
  strong?: boolean;
}

// A hovered line, and its hovered point, if any: hovering a line in the
// legend has none.
export interface Hover {
  key: string;
  index: number | null;
}

type Point = [number, number];

// The distance from a point to a segment from a to b.
function getSegmentDistance([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  if (length === 0) return Math.hypot(px - ax, py - ay);

  // Where the closest point is along the segment, from 0 at a to 1 at b
  const along = ((px - ax) * dx + (py - ay) * dy) / length;
  const t = Math.max(0, Math.min(1, along));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// The size of an element, kept up to date when it is resized.
function useSize(ref: RefObject<HTMLDivElement | null>): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/**
 * Draws lines over time, one point per bin at the date it starts on. Shows the
 * selected period, if any.
 */
export function TimeChart({
  bins,
  lines,
  from,
  to,
  formatBin,
  hover,
  onHover,
}: {
  // Dates as YYYY-MM-DD, which Date reads as UTC
  bins: string[];
  lines: Line[];
  from?: string;
  to?: string;
  formatBin: (bin: string) => string;
  hover: Hover | null;
  onHover: (hover: Hover | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(ref);

  const dates = bins.map((bin) => new Date(bin));
  const left = MARGIN.left;
  const right = width - MARGIN.right;
  const bottom = height - MARGIN.bottom;

  const x = scaleUtc()
    .domain([dates[0], dates[dates.length - 1]])
    .range([left, right]);

  let max = 1;
  for (const { counts } of lines) {
    for (const count of counts) max = Math.max(max, count);
  }
  const y = scaleLinear().domain([0, max]).nice().range([bottom, MARGIN.top]);

  // The selected period, cut to the chart
  const hasPeriod = from !== undefined || to !== undefined;
  const periodStart = from === undefined ? left : Math.max(left, x(new Date(from)));
  const periodEnd = to === undefined ? right : Math.min(right, x(new Date(to)));

  function pathOf(counts: number[]): string {
    const points = dates.map((date, index) => `${x(date)},${y(counts[index])}`);
    return `M${points.join("L")}`;
  }

  // Finds the line closest to the pointer, if close enough, and its point
  // closest to the pointer horizontally. Distances are to the segments around
  // this point, so that steep segments can be hovered too.
  function hoverAt(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const pointer: Point = [event.clientX - box.left, event.clientY - box.top];

    let index = 0;
    dates.forEach((date, i) => {
      if (Math.abs(x(date) - pointer[0]) < Math.abs(x(dates[index]) - pointer[0])) index = i;
    });

    let found: Hover | null = null;
    let distance = HOVER_DISTANCE;
    for (const { key, counts } of lines) {
      const pointAt = (i: number): Point => [x(dates[i]), y(counts[i])];
      const previous = pointAt(Math.max(0, index - 1));
      const next = pointAt(Math.min(dates.length - 1, index + 1));
      const lineDistance = Math.min(
        getSegmentDistance(pointer, previous, pointAt(index)),
        getSegmentDistance(pointer, pointAt(index), next),
      );
      if (lineDistance < distance) {
        found = { key, index };
        distance = lineDistance;
      }
    }
    onHover(found);
  }

  // The hovered line is drawn last, over the others.
  const hovered = lines.find(({ key }) => key === hover?.key);
  const ordered = hovered ? [...lines.filter((line) => line !== hovered), hovered] : lines;

  return (
    <div ref={ref} className="h-100 position-relative">
      {width > 0 && height > 0 && (
        <svg
          width={width}
          height={height}
          className="d-block text-secondary"
          fontSize={12}
          onPointerMove={hoverAt}
          onPointerLeave={() => onHover(null)}
        >
          {hasPeriod && periodEnd > periodStart && (
            <rect
              x={periodStart}
              y={MARGIN.top}
              width={periodEnd - periodStart}
              height={bottom - MARGIN.top}
              fill="var(--bs-gray-200)"
            />
          )}

          {y.ticks(4).map((tick) => (
            <g key={tick}>
              <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="var(--bs-border-color)" />
              <text x={left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle" fill="currentColor">
                {tick}
              </text>
            </g>
          ))}

          {x.ticks(Math.max(2, Math.floor(width / TICK_WIDTH))).map((tick) => (
            <text key={tick.getTime()} x={x(tick)} y={height - 6} textAnchor="middle" fill="currentColor">
              {x.tickFormat()(tick)}
            </text>
          ))}

          {ordered.map((line) => (
            <path
              key={line.key}
              d={pathOf(line.counts)}
              fill="none"
              stroke={line === hovered ? HIGHLIGHT_COLOR : line.color}
              strokeWidth={line.strong ? 2 : 1.5}
              opacity={hovered && line !== hovered ? 0.25 : 1}
            />
          ))}

          {hovered && hover?.index != null && (
            <circle cx={x(dates[hover.index])} cy={y(hovered.counts[hover.index])} r={3} fill={HIGHLIGHT_COLOR} />
          )}
        </svg>
      )}

      {hovered && hover?.index != null && (
        <HoverNote
          x={x(dates[hover.index])}
          y={y(hovered.counts[hover.index])}
          // On the side with more room
          onLeft={x(dates[hover.index]) > width / 2}
          label={hovered.label}
          bin={formatBin(bins[hover.index])}
          count={hovered.counts[hover.index]}
        />
      )}
    </div>
  );
}

/**
 * Says how many claims a point counts, next to it.
 */
function HoverNote({
  x,
  y,
  onLeft,
  label,
  bin,
  count,
}: {
  x: number;
  y: number;
  onLeft: boolean;
  label: string;
  bin: string;
  count: number;
}) {
  const shift = onLeft ? "calc(-100% - 8px)" : "8px";
  return (
    <div
      className="position-absolute bg-body border small px-2 py-1 text-nowrap pe-none"
      style={{ left: x, top: y, transform: `translate(${shift}, -50%)` }}
    >
      <div className="fw-bold">{label}</div>
      <div className="text-body-secondary">
        {bin}: {count === 1 ? "1 claim" : `${count} claims`}
      </div>
    </div>
  );
}
