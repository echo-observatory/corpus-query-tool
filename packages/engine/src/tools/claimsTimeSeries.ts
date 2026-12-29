import { z } from "zod";

import { getLevelName } from "@corpus-query-tool/map-graph";

import { type Claim, type Corpus, getFieldValue } from "../corpus";
import { NO_VALUE, filterValueOf } from "../fields";
import { listOf } from "../filters";
import { SCALES, type Scale, extendToBins, listBins } from "../time";
import { compareStrings } from "./pages";
import { defineTool } from "./tool";

// Finer scales than that are refused.
const MAX_BINS = 200;
// The default scale is the finest with at most that many bins.
const DEFAULT_BINS = 60;
export const MAX_TOP = 20;

type Value = string | number;

export interface Series {
  value: Value;
  // Only for actors
  name?: string;
  claims: number;
  // Not for hidden values
  counts?: number[];
}

/**
 * Gives the first and last dates of a claim, or null if it has none. A claim
 * with one date only is made on that day.
 */
function getDates({ from, to }: Claim): [string, string] | null {
  const first = from ?? to;
  const last = to ?? from;
  if (first === null || last === null) return null;
  return [first, last];
}

function getCorpusDates({ claims }: Corpus): [string, string] {
  let first = "9999-12-31";
  let last = "0000-01-01";
  for (const claim of claims) {
    const dates = getDates(claim);
    if (dates === null) continue;
    if (dates[0] < first) first = dates[0];
    if (dates[1] > last) last = dates[1];
  }
  return [first, last];
}

// Two dates, as "YYYY-MM-DD,YYYY-MM-DD".
const RANGE_FORMAT = /^\d{4}-\d{2}-\d{2},\d{4}-\d{2}-\d{2}$/;

function parseRange(range: string): [string, string] {
  const [first, last] = range.split(",");
  return [first, last];
}

function isValidRange(range: string): boolean {
  const [first, last] = parseRange(range);
  return z.iso.date().safeParse(first).success && z.iso.date().safeParse(last).success && first <= last;
}

// Links give booleans as strings.
function parseBoolean(value: boolean | string): boolean | string {
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}

/**
 * Cuts a range to the dates of the corpus. Gives null if they do not overlap.
 */
function clampRange(corpus: Corpus, range: string): string | null {
  const [corpusFirst, corpusLast] = getCorpusDates(corpus);
  let [first, last] = parseRange(range);
  if (first < corpusFirst) first = corpusFirst;
  if (last > corpusLast) last = corpusLast;
  if (first > last) return null;
  return `${first},${last}`;
}

/**
 * Says why a scale gives too many bins over a range, or null if it does not.
 */
export function checkScale(scale: Scale, range: string): string | null {
  const [first, last] = parseRange(range);
  const bins = listBins(scale, first, last).length;
  if (bins <= MAX_BINS) return null;

  const coarser = SCALES.slice(SCALES.indexOf(scale) + 1).join(", ");
  return (
    `"scale": "${scale}" gives ${bins} periods over the range, more than ${MAX_BINS}. ` +
    `Use a coarser scale (${coarser}), or a shorter range.`
  );
}

/**
 * Gives the finest scale with at most DEFAULT_BINS bins over a range, or years.
 */
function getDefaultScale(range: string): Scale {
  const [first, last] = parseRange(range);
  for (const scale of SCALES) {
    if (listBins(scale, first, last).length <= DEFAULT_BINS) return scale;
  }
  return "year";
}

// "A" for the whole map, then "B", "C"...
function listLevels({ map }: Corpus): string[] {
  const levels: string[] = [];
  // Each level has at least one zone: the first one tells whether it exists.
  while (map.zoneGraph.hasNode(`${getLevelName(levels.length)}1`)) {
    levels.push(getLevelName(levels.length));
  }
  return levels;
}

/**
 * Gives the value of the field group_by for a claim: what the filter of the
 * same name takes.
 */
function getValue(corpus: Corpus, claim: Claim, groupBy: string): Value {
  if (groupBy === "actor") return claim.actor.id;
  const field = corpus.fields.find(({ use, param }) => use === "filter" && param === groupBy);
  if (field) return filterValueOf(getFieldValue(claim, field));

  const point = corpus.map.points.get(claim.id)!;
  if (groupBy === "cluster") return point.cluster;

  // "zone_B": zones are listed by level, from A
  const level = listLevels(corpus).indexOf(groupBy.slice("zone_".length));
  return point.zones[level];
}

export const claimsTimeSeries = defineTool({
  name: "claims_time_series",
  description: `Counts the claims that match all filters per period of time, overall and for the values of a field with the
most claims. Use it to see how things change over time: when a topic appears or fades, who speaks when, which clusters or
zones grow.

Returns:
- total: number of selected claims. undated: how many of them have no date. out_of_range: how many of them are out of the
  range. Neither is counted below.
- bins: the periods, as the dates they start on, over the range. Empty periods are included.
- counts: number of selected claims in each period. Only with total set to true.
- values: number of values of the field among the selected claims in the range.
- series: the \`top\` values with the most claims in the range, each with its value, its number of claims and its counts
  per period. For actors, also their name. Hidden values have no counts.

A claim made over several periods counts in each of them: counts can add up to more than total. The range only frames the
counts: to select claims by date, use the from and to filters. To focus on a value, use it in the filter of the same name
(actor, cluster, a field of the corpus, or zone).`,
  datedOnly: true,
  params: (corpus) => {
    const fields = corpus.fields.filter(({ use }) => use === "filter").map(({ param }) => param);
    const groups = ["actor", "cluster", ...fields, ...listLevels(corpus).map((level) => `zone_${level}`)];
    const fieldGroups = fields.length > 0 ? `, a field of the corpus (${fields.join(", ")})` : "";
    const [first, last] = getCorpusDates(corpus);
    return {
      group_by: z
        .enum(groups as [string, ...string[]])
        .default("cluster")
        .describe(
          `Field to count claims by: "actor", "cluster"${fieldGroups}, or the zones of a level of the map, such as ` +
            '"zone_A" for the largest ones.',
        ),
      top: z.coerce
        .number<number>()
        .int()
        .min(1)
        .default(8)
        .transform((top) => Math.min(top, MAX_TOP))
        .describe(`Number of values to return, those with the most claims first, at most ${MAX_TOP}.`),
      hide: listOf(z.string()).describe(
        `Values of the field whose counts are left out, such as cluster numbers. "${NO_VALUE}" for claims without a ` +
          "value of a field of the corpus.",
      ),
      total: z
        .preprocess(parseBoolean, z.boolean())
        .default(true)
        .describe("Whether to return the counts of all selected claims. True by default."),
      range: z
        .string()
        .regex(RANGE_FORMAT, 'Must be "YYYY-MM-DD,YYYY-MM-DD"')
        .refine(isValidRange, "Must be two valid dates, the first one not after the last one")
        .default(`${first},${last}`)
        .describe(
          'Dates to count claims over, as "first,last", cut to the dates of the corpus, then extended to whole periods. ' +
            "The whole corpus by default. " +
            "Zoom in to use a finer scale.",
        ),
      scale: z
        .enum(SCALES)
        .optional()
        .describe(
          `Length of the periods. Weeks start on Monday. At most ${MAX_BINS} periods over the range. By default, the ` +
            `finest scale with at most ${DEFAULT_BINS} periods.`,
        ),
    };
  },
  complete: (corpus, params) => {
    const range = clampRange(corpus, params.range);
    if (range === null) {
      const [first, last] = getCorpusDates(corpus);
      return `"range": Must overlap the dates of the corpus, from ${first} to ${last}.`;
    }

    let scale = params.scale;
    if (scale === undefined) {
      scale = getDefaultScale(range);
    } else {
      const error = checkScale(scale, range);
      if (error) return error;
    }

    // Whole bins only: those at both ends count all their days.
    const [first, last] = parseRange(range);
    return { ...params, range: extendToBins(scale, first, last).join(","), scale };
  },
  execute: (corpus, selection, { group_by, top, hide, total, range, scale }) => {
    const [first, last] = parseRange(range);
    const bins = listBins(scale, first, last);
    const binIndexes = new Map(bins.map((bin, index) => [bin, index]));

    const counts = bins.map(() => 0);
    const series = new Map<Value, Series>();
    let undated = 0;
    let outOfRange = 0;

    for (const claim of selection) {
      const dates = getDates(claim);
      if (dates === null) {
        undated += 1;
        continue;
      }

      // The part of the claim in the range
      const claimFirst = dates[0] > first ? dates[0] : first;
      const claimLast = dates[1] < last ? dates[1] : last;
      if (claimFirst > claimLast) {
        outOfRange += 1;
        continue;
      }

      const value = getValue(corpus, claim, group_by);
      let item = series.get(value);
      if (!item) {
        item = { value, claims: 0, counts: bins.map(() => 0) };
        if (group_by === "actor") item.name = claim.actor.name;
        series.set(value, item);
      }
      item.claims += 1;

      for (const bin of listBins(scale, claimFirst, claimLast)) {
        const index = binIndexes.get(bin)!;
        counts[index] += 1;
        item.counts![index] += 1;
      }
    }

    // Ties are sorted by value, for stable results.
    const sorted = [...series.values()].sort((a, b) => {
      if (a.claims !== b.claims) return b.claims - a.claims;
      return compareStrings(String(a.value), String(b.value));
    });

    const shown = sorted.slice(0, top);
    for (const item of shown) {
      if (hide.includes(String(item.value))) delete item.counts;
    }

    return {
      total: selection.length,
      undated,
      out_of_range: outOfRange,
      bins,
      counts: total ? counts : undefined,
      values: series.size,
      series: shown,
    };
  },
});
