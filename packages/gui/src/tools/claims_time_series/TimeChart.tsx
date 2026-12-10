import { scaleLinear, scaleUtc } from "d3-scale";
import { type RefObject, useEffect, useRef, useState } from "react";

const MARGIN = { top: 8, right: 16, bottom: 24, left: 40 };
// Room for one label of the time axis
const TICK_WIDTH = 100;

export interface Line {
  key: string;
  color: string;
  // One per bin
  counts: number[];
  // Thicker, for the total
  strong?: boolean;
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
}: {
  // Dates as YYYY-MM-DD, which Date reads as UTC
  bins: string[];
  lines: Line[];
  from?: string;
  to?: string;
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

  return (
    <div ref={ref} className="h-100">
      {width > 0 && height > 0 && (
        <svg width={width} height={height} className="d-block text-secondary" fontSize={12}>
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

          {lines.map(({ key, color, counts, strong }) => (
            <path key={key} d={pathOf(counts)} fill="none" stroke={color} strokeWidth={strong ? 2 : 1.5} />
          ))}
        </svg>
      )}
    </div>
  );
}
