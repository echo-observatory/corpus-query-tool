import { easeCubicInOut } from "d3-ease";
import { type ScaleTime, scaleLinear, scaleUtc } from "d3-scale";
import { utcDay } from "d3-time";
import { utcFormat } from "d3-time-format";
import { type PointerEvent, type RefObject, useEffect, useId, useRef, useState } from "react";
import { PiCaretLeft, PiCaretRight } from "react-icons/pi";

// Room at the top for the chevrons of the pointer line
const MARGIN = { top: 14, right: 16, bottom: 24, left: 40 };
// Room for one label of the time axis
const TICK_WIDTH = 100;
// How close to a point the pointer must be to hover its line, in pixels
const HOVER_DISTANCE = 24;
const HIGHLIGHT_COLOR = "var(--bs-primary)";
// A shorter drag is a click, not a brush or a pan, in pixels.
const MIN_BRUSH = 5;
// How much one step of the wheel zooms
const ZOOM_SPEED = 0.002;
// How long the wheel must stop before the zoom applies, in milliseconds
const ZOOM_DELAY = 300;
const DAY = 24 * 60 * 60 * 1000;
// How long the buttons take to move the dates, in milliseconds
const MOVE_DURATION = 400;

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Picks the dates to label on the time axis, and how to write them. Bins are
 * at least days: labels are too, always with their year.
 */
function getTimeTicks(x: ScaleTime<number, number>, count: number): { ticks: Date[]; format: (date: Date) => string } {
  let ticks = x.ticks(count);
  const step = ticks.length > 1 ? ticks[1].getTime() - ticks[0].getTime() : Infinity;
  if (step < DAY) ticks = x.ticks(utcDay);

  if (step >= 365 * DAY) return { ticks, format: utcFormat("%Y") };
  if (step >= 28 * DAY) return { ticks, format: utcFormat("%b %Y") };
  return { ticks, format: utcFormat("%b %-d, %Y") };
}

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
 * selected period, if any. Dragging from its top band picks a new range,
 * dragging elsewhere moves it, and the wheel zooms.
 */
export function TimeChart({
  bins,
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
  onRangeChange: (first: string, last: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(ref);
  const clipId = useId();

  // The ends of a drag from the top band, in pixels
  const [brush, setBrush] = useState<[number, number] | null>(null);
  // Where a drag elsewhere started, in pixels, and the dates shown then
  const [pan, setPan] = useState<{ fromX: number; domain: [number, number] } | null>(null);
  // The dates shown while zooming or moving, before they apply
  const [preview, setPreview] = useState<[number, number] | null>(null);
  const zoomTimer = useRef<number | undefined>(undefined);
  // Where the pointer is, in pixels, to draw a line there
  const [pointerX, setPointerX] = useState<number | null>(null);

  const dates = bins.map((bin) => new Date(bin));
  const left = MARGIN.left;
  const right = width - MARGIN.right;
  const bottom = height - MARGIN.bottom;
  const limitStart = new Date(limits[0]).getTime();
  const limitEnd = new Date(limits[1]).getTime();

  const x = scaleUtc()
    .domain(preview ?? range.map((date) => new Date(date)))
    .range([left, right]);

  // Applies new dates, if they change the range. Says whether they do.
  function applyRange([start, end]: [number, number]): boolean {
    const first = formatDate(new Date(start));
    const last = formatDate(new Date(end));
    if (first === range[0] && last === range[1]) return false;
    onRangeChange(first, last);
    return true;
  }

  function getPointerX(clientX: number, element: Element): number {
    const pointerX = clientX - element.getBoundingClientRect().left;
    return Math.max(left, Math.min(right, pointerX));
  }

  // Zooms around the pointer. The wheel needs a listener that is not passive,
  // to keep the page from scrolling: React only adds passive ones.
  useEffect(() => {
    const element = ref.current!;
    function zoom(event: WheelEvent) {
      event.preventDefault();
      const center = x.invert(getPointerX(event.clientX, element)).getTime();
      const [start, end] = x.domain().map((date) => date.getTime());
      const factor = Math.exp(event.deltaY * ZOOM_SPEED);
      const newStart = Math.max(limitStart, center - (center - start) * factor);
      const newEnd = Math.min(limitEnd, center + (end - center) * factor);
      if (newEnd - newStart < DAY) return;

      setPreview([newStart, newEnd]);
      window.clearTimeout(zoomTimer.current);
      zoomTimer.current = window.setTimeout(() => {
        // When applied, the preview stays until the new range comes.
        if (!applyRange([newStart, newEnd])) setPreview(null);
      }, ZOOM_DELAY);
    }
    element.addEventListener("wheel", zoom, { passive: false });
    return () => element.removeEventListener("wheel", zoom);
  });

  const moveAnimation = useRef<number | undefined>(undefined);
  // Whether the buttons are moving the dates
  const [moving, setMoving] = useState(false);
  useEffect(
    () => () => {
      window.clearTimeout(zoomTimer.current);
      window.cancelAnimationFrame(moveAnimation.current ?? 0);
    },
    [],
  );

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

  // Whether there are dates of the corpus out of the chart, to move to
  const canMoveLeft = range[0] > limits[0];
  const canMoveRight = range[1] < limits[1];
  const canPan = canMoveLeft || canMoveRight;

  // Moves dates by some time, without going beyond the corpus.
  function moveDomain([start, end]: [number, number], time: number): [number, number] {
    let newStart = start + time;
    let newEnd = end + time;
    if (newStart < limitStart) {
      newEnd += limitStart - newStart;
      newStart = limitStart;
    }
    if (newEnd > limitEnd) {
      newStart -= newEnd - limitEnd;
      newEnd = limitEnd;
    }
    return [newStart, newEnd];
  }

  // Moves the dates by their own length, as a pan would, then applies them.
  function moveBy(direction: -1 | 1) {
    setMoving(true);
    const [start, end] = range.map((date) => new Date(date).getTime());
    const [targetStart, targetEnd] = moveDomain([start, end], direction * (end - start));
    const startTime = performance.now();

    function step(now: number) {
      const progress = Math.min(1, (now - startTime) / MOVE_DURATION);
      const eased = easeCubicInOut(progress);
      setPreview([start + (targetStart - start) * eased, end + (targetEnd - end) * eased]);

      if (progress < 1) {
        moveAnimation.current = window.requestAnimationFrame(step);
        return;
      }
      // When applied, the preview stays until the new range comes.
      if (!applyRange([targetStart, targetEnd])) setPreview(null);
      setMoving(false);
    }
    moveAnimation.current = window.requestAnimationFrame(step);
  }

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;
    // Keeps the drag from selecting texts
    event.preventDefault();
    // Keeps getting the pointer when it leaves the chart
    event.currentTarget.setPointerCapture(event.pointerId);
    onHover(null);

    const pointerX = getPointerX(event.clientX, event.currentTarget);
    const pointerY = event.clientY - event.currentTarget.getBoundingClientRect().top;
    if (pointerY < MARGIN.top) {
      setBrush([pointerX, pointerX]);
    } else if (canPan) {
      const [start, end] = x.domain().map((date) => date.getTime());
      setPan({ fromX: pointerX, domain: [start, end] });
    }
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    const pointerX = getPointerX(event.clientX, event.currentTarget);

    if (brush !== null) {
      setBrush([brush[0], pointerX]);
    } else if (pan !== null) {
      if (Math.abs(pan.fromX - pointerX) < MIN_BRUSH) return;
      // Time per pixel, with the dates shown when the drag started
      const [start, end] = pan.domain;
      const time = ((pan.fromX - pointerX) * (end - start)) / (right - left);
      setPreview(moveDomain(pan.domain, time));
    } else {
      setPointerX(pointerX);
      hoverAt(event);
    }
  }

  function endDrag() {
    if (brush !== null) {
      setBrush(null);
      const start = Math.min(...brush);
      const end = Math.max(...brush);
      if (end - start >= MIN_BRUSH) applyRange([x.invert(start).getTime(), x.invert(end).getTime()]);
    }

    if (pan !== null) {
      setPan(null);
      const applied = preview !== null && applyRange(preview);
      // When applied, the preview stays until the new range comes.
      if (!applied) setPreview(null);
    }
  }

  let cursor: string | undefined;
  if (pan !== null) cursor = "grabbing";
  else if (canPan) cursor = "grab";

  const timeTicks = getTimeTicks(x, Math.max(2, Math.floor(width / TICK_WIDTH)));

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
          style={{ cursor }}
          fontSize={12}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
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

          {timeTicks.ticks.map((tick) => (
            <text key={tick.getTime()} x={x(tick)} y={height - 6} textAnchor="middle" fill="currentColor">
              {timeTicks.format(tick)}
            </text>
          ))}

          {/* Behind the lines. Its chevrons tell that dragging picks dates. */}
          {pointerX !== null && brush === null && pan === null && (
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
              x={Math.min(...brush)}
              y={0}
              width={Math.abs(brush[1] - brush[0])}
              height={bottom}
              fill={HIGHLIGHT_COLOR}
              opacity={0.15}
            />
          )}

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

      {/* On both sides of the time axis, only when there are dates to move to */}
      {canMoveLeft && (
        <button
          type="button"
          className="btn btn-sm btn-ghost position-absolute bottom-0 start-0 d-flex p-1"
          aria-label="Earlier dates"
          disabled={moving}
          onClick={() => moveBy(-1)}
        >
          <PiCaretLeft size={14} />
        </button>
      )}
      {canMoveRight && (
        <button
          type="button"
          className="btn btn-sm btn-ghost position-absolute bottom-0 end-0 d-flex p-1"
          aria-label="Later dates"
          disabled={moving}
          onClick={() => moveBy(1)}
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
