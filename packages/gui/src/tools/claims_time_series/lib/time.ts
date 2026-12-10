import type { ScaleTime } from "d3-scale";
import { utcDay } from "d3-time";
import { utcFormat } from "d3-time-format";

export const DAY = 24 * 60 * 60 * 1000;

// Start and end of some dates, in milliseconds
export type Domain = [number, number];

// Dates as YYYY-MM-DD, which Date reads as UTC
export function parseDate(text: string): number {
  return new Date(text).getTime();
}

export function formatDate(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/**
 * Picks the dates to label on the time axis, and how to write them. Bins are
 * at least days: labels are too, always with their year.
 */
export function getTimeTicks(
  x: ScaleTime<number, number>,
  count: number,
): { ticks: Date[]; format: (date: Date) => string } {
  let ticks = x.ticks(count);
  const step = ticks.length > 1 ? ticks[1].getTime() - ticks[0].getTime() : Infinity;
  if (step < DAY) ticks = x.ticks(utcDay);

  if (step >= 365 * DAY) return { ticks, format: utcFormat("%Y") };
  if (step >= 28 * DAY) return { ticks, format: utcFormat("%b %Y") };
  return { ticks, format: utcFormat("%b %-d, %Y") };
}

/**
 * Moves dates by some time, without going beyond the limits: they stop there.
 */
export function moveDomain([start, end]: Domain, time: number, [limitStart, limitEnd]: Domain): Domain {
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

/**
 * Zooms dates around a center, by a factor: below 1 zooms in. Stays within the
 * limits. Gives null below one day.
 */
export function zoomDomain(
  [start, end]: Domain,
  center: number,
  factor: number,
  [limitStart, limitEnd]: Domain,
): Domain | null {
  const newStart = Math.max(limitStart, center - (center - start) * factor);
  const newEnd = Math.min(limitEnd, center + (end - center) * factor);
  if (newEnd - newStart < DAY) return null;
  return [newStart, newEnd];
}
