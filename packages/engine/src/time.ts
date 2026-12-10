import { type TimeInterval, utcDay, utcMonday, utcMonth, utcYear } from "d3-time";

// From the finest to the coarsest.
export const SCALES = ["day", "week", "month", "quarter", "year"] as const;

export type Scale = (typeof SCALES)[number];

// UTC intervals: bins do not depend on the time zone. Weeks start on Monday,
// quarters in January, April, July and October.
const INTERVALS: Record<Scale, TimeInterval> = {
  day: utcDay,
  week: utcMonday,
  month: utcMonth,
  quarter: utcMonth.every(3)!,
  year: utcYear,
};

// Dates are YYYY-MM-DD, which Date reads as UTC.
function parseDate(text: string): Date {
  return new Date(text);
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Lists the bins from the one that holds the date first to the one that holds
 * the date last, as the dates they start on.
 */
export function listBins(scale: Scale, first: string, last: string): string[] {
  const interval = INTERVALS[scale];
  const start = interval.floor(parseDate(first));
  const end = interval.offset(interval.floor(parseDate(last)), 1);
  return interval.range(start, end).map(formatDate);
}

/**
 * Gives the date the bin after a bin starts on: where this one ends.
 */
export function getBinEnd(scale: Scale, bin: string): string {
  const interval = INTERVALS[scale];
  return formatDate(interval.offset(parseDate(bin), 1));
}

/**
 * Extends dates to whole bins: from the first day of the bin that holds the
 * first date to the last day of the bin that holds the last one.
 */
export function extendToBins(scale: Scale, first: string, last: string): [string, string] {
  const interval = INTERVALS[scale];
  const start = interval.floor(parseDate(first));
  const end = interval.offset(interval.floor(parseDate(last)), 1);
  return [formatDate(start), formatDate(utcDay.offset(end, -1))];
}
