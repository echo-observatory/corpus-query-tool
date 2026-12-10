import { scaleLinear } from "d3-scale";
import { type PointerEvent, type RefObject, useEffect, useId, useRef, useState } from "react";
import { PiCaretLeft, PiCaretRight } from "react-icons/pi";

import { type Point, getSegmentDistance } from "./lib/geometry";
import { getTimeTicks } from "./lib/time";
import { useTimeNavigation } from "./useTimeNavigation";

// Room at the top for the band to drag from, with the chevrons of the pointer
// line
const MARGIN = { top: 14, right: 16, bottom: 24, left: 40 };
// Room for one label of the time axis
const TICK_WIDTH = 100;
// The buttons at both ends of the time axis, and room for half of the longest
// label, such as "Mar 12, 2009", in pixels: labels stay clear of the buttons.
const BUTTON_WIDTH = 24;
const HALF_LABEL = 40;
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
 * Draws lines over time, one point in the middle of each bin. Shows the
 * selected period, if any. Dragging from its top band picks a new range,
 * dragging elsewhere moves it, and the wheel zooms.
 */
export function TimeChart({
  bins,
  centers,
  range,
  lines,
  from,
  to,
  formatBin,
  limits,
  hover,
  onHover,
  onRangeChange,
}: {
  // Dates as YYYY-MM-DD, which Date reads as UTC
  bins: string[];
  // Where to draw the points: in the middle of their bins
  centers: Date[];
  // The first and last dates shown
  range: [string, string];
  // The first and last dates of the corpus: zooms stay within them.
  limits: [string, string];
  lines: Line[];
  from?: string;
  to?: string;
  formatBin: (bin: string) => string;
  hover: Hover | null;
  onHover: (hover: Hover | null) => void;
  onRangeChange: (first: string, last: string, zoomed: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(ref);
  const clipId = useId();

  // Where the pointer is, in pixels, to draw a line there
  const [pointerX, setPointerX] = useState<number | null>(null);

  const left = MARGIN.left;
  const right = width - MARGIN.right;
  const bottom = height - MARGIN.bottom;

  const navigation = useTimeNavigation({
    ref,
    range,
    limits,
    left,
    right,
    bandHeight: MARGIN.top,
    onRangeChange,
  });
  const { x, brush, busy } = navigation;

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
    const points = centers.map((date, index) => `${x(date)},${y(counts[index])}`);
    return `M${points.join("L")}`;
  }

  // Finds the line closest to the pointer, if close enough, and its point
  // closest to the pointer horizontally. Distances are to the segments around
  // this point, so that steep segments can be hovered too.
  function hoverAt(pointer: Point) {
    let index = 0;
    centers.forEach((date, i) => {
      if (Math.abs(x(date) - pointer[0]) < Math.abs(x(centers[index]) - pointer[0])) index = i;
    });

    let found: Hover | null = null;
    let distance = HOVER_DISTANCE;
    for (const { key, counts } of lines) {
      const pointAt = (i: number): Point => [x(centers[i]), y(counts[i])];
      const previous = pointAt(Math.max(0, index - 1));
      const next = pointAt(Math.min(centers.length - 1, index + 1));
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

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    onHover(null);
    navigation.pointerHandlers.onPointerDown(event);
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    navigation.pointerHandlers.onPointerMove(event);
    if (busy) return;

    const box = event.currentTarget.getBoundingClientRect();
    const pointer: Point = [event.clientX - box.left, event.clientY - box.top];
    setPointerX(Math.max(left, Math.min(right, pointer[0])));
    hoverAt(pointer);
  }

  const timeTicks = getTimeTicks(x, Math.max(2, Math.floor(width / TICK_WIDTH)));
  function isClearOfButtons(tick: Date): boolean {
    return x(tick) >= BUTTON_WIDTH + HALF_LABEL && x(tick) <= width - BUTTON_WIDTH - HALF_LABEL;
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
          className="d-block text-secondary user-select-none"
          style={{ cursor: navigation.cursor }}
          fontSize={12}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={navigation.pointerHandlers.onPointerUp}
          onPointerCancel={navigation.pointerHandlers.onPointerCancel}
          onPointerLeave={() => {
            setPointerX(null);
            onHover(null);
          }}
        >
          {/* While zooming, lines go beyond the plot. */}
          <clipPath id={clipId}>
            <rect x={left} y={0} width={right - left} height={height} />
          </clipPath>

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

          {timeTicks.ticks.filter(isClearOfButtons).map((tick) => (
            <text key={tick.getTime()} x={x(tick)} y={height - 6} textAnchor="middle" fill="currentColor">
              {timeTicks.format(tick)}
            </text>
          ))}

          {/* Behind the lines. Its chevrons tell that dragging picks dates. */}
          {pointerX !== null && !busy && (
            <g stroke="var(--bs-gray-400)" fill="none">
              <line x1={pointerX} x2={pointerX} y1={0} y2={bottom} />
              <polyline points={`${pointerX - 3},2 ${pointerX - 7},6 ${pointerX - 3},10`} />
              <polyline points={`${pointerX + 3},2 ${pointerX + 7},6 ${pointerX + 3},10`} />
            </g>
          )}

          <g clipPath={`url(#${clipId})`}>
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
          </g>

          {/* The band to drag from to pick dates */}
          <rect x={left} y={0} width={right - left} height={MARGIN.top} fill="transparent" cursor="col-resize" />

          {brush !== null && (
            <rect
              x={brush[0]}
              y={0}
              width={brush[1] - brush[0]}
              height={bottom}
              fill={HIGHLIGHT_COLOR}
              opacity={0.15}
            />
          )}

          {hovered && hover?.index != null && (
            <circle cx={x(centers[hover.index])} cy={y(hovered.counts[hover.index])} r={3} fill={HIGHLIGHT_COLOR} />
          )}
        </svg>
      )}

      {hovered && hover?.index != null && (
        <HoverNote
          x={x(centers[hover.index])}
          y={y(hovered.counts[hover.index])}
          // On the side with more room
          onLeft={x(centers[hover.index]) > width / 2}
          label={hovered.label}
          bin={formatBin(bins[hover.index])}
          count={hovered.counts[hover.index]}
        />
      )}

      {/* On both sides of the time axis, only when there are dates to move to.
          Never disabled: Bootstrap lets clicks on disabled buttons through, to
          the chart, where they would stop the move. Clicks during a gesture do
          nothing. */}
      {navigation.canMoveLeft && (
        <button
          type="button"
          className="btn btn-sm btn-ghost position-absolute bottom-0 start-0 d-flex p-1"
          aria-label="Earlier dates"
          onClick={() => navigation.moveBy(-1)}
        >
          <PiCaretLeft size={14} />
        </button>
      )}
      {navigation.canMoveRight && (
        <button
          type="button"
          className="btn btn-sm btn-ghost position-absolute bottom-0 end-0 d-flex p-1"
          aria-label="Later dates"
          onClick={() => navigation.moveBy(1)}
        >
          <PiCaretRight size={14} />
        </button>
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
