import type { ScaleTime } from "d3-scale";
import { utcDay, utcMonday } from "d3-time";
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
 * Gives the times a range covers: from the start of its first day to the end
 * of its last one.
 */
export function toDomain([first, last]: [string, string]): Domain {
  return [parseDate(first), parseDate(last) + DAY];
}

/**
 * Gives the days of some times, from the nearest start of a day to the
 * nearest end of one. Moving times keeps the number of days.
 */
export function toRange([start, end]: Domain): [string, string] {
  const first = Math.round(start / DAY) * DAY;
  const last = Math.round(end / DAY) * DAY - DAY;
  return [formatDate(first), formatDate(last)];
}

// Room for a label and the gap after it, by how far apart ticks are, in
// pixels: "2010", "Oct 2010", "Oct 12, 2010"
const LABEL_WIDTHS = { year: 50, month: 75, day: 100 };

/**
 * Picks the dates to label on the time axis, and how to write them. Bins are
 * at least days: labels are too, always with their year. Weeks start on
 * Monday, as bins do. Labels never overlap: some ticks are left out.
 */
export function getTimeTicks(
  x: ScaleTime<number, number>,
  count: number,
): { ticks: Date[]; format: (date: Date) => string } {
  let ticks = x.ticks(count);
  const step = ticks.length > 1 ? ticks[1].getTime() - ticks[0].getTime() : Infinity;
  if (step < DAY) ticks = x.ticks(utcDay);
  if (step === 7 * DAY) ticks = x.ticks(utcMonday);

  let labelWidth = LABEL_WIDTHS.day;
  let format = utcFormat("%b %-d, %Y");
  if (step >= 365 * DAY) {
    labelWidth = LABEL_WIDTHS.year;
    format = utcFormat("%Y");
  } else if (step >= 28 * DAY) {
    labelWidth = LABEL_WIDTHS.month;
    format = utcFormat("%b %Y");
  }

  // Keeps one tick every few, as needed for their labels to fit
  if (ticks.length > 1) {
    const spacing = x(ticks[1]) - x(ticks[0]);
    const every = Math.ceil(labelWidth / spacing);
    ticks = ticks.filter((_, index) => index % every === 0);
  }

  return { ticks, format };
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
