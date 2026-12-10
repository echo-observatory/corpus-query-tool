import { z } from "zod";

import { getLevelName } from "@corpus-query-tool/map-graph";

import type { Claim, Corpus } from "../corpus";
import { SCALES, type Scale, listBins } from "../time";
import { compareStrings } from "./pages";
import { defineTool } from "./tool";

// Bins over the whole corpus: finer scales are not available.
const MAX_BINS = 200;
const MAX_TOP = 20;

type Value = string | number | null;

export interface Series {
  value: Value;
  // Only for actors
  name?: string;
  claims: number;
  counts: number[];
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

/**
 * Lists the scales with at most MAX_BINS bins over the corpus. The coarsest
 * scale always stays, so that there is one.
 */
function listScales(corpus: Corpus): Scale[] {
  const [first, last] = getCorpusDates(corpus);
  return SCALES.filter((scale) => scale === "year" || listBins(scale, first, last).length <= MAX_BINS);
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
  if (groupBy === "actor_kind") return claim.actor.kind;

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
- total: number of selected claims. undated: how many of them have no date. They are not counted below.
- bins: the periods, as the dates they start on, from the first date of the corpus to the last, whatever the from and to
  filters. Empty periods are included.
- counts: number of selected claims in each period.
- values: number of values of the field among the selected claims with dates.
- series: the \`top\` values with the most claims, each with its value, its number of claims and its counts per period.
  For actors, also their name.

A claim made over several periods counts in each of them: counts can add up to more than total. To focus on a value, use
it in the filter of the same name (actor, cluster or zone).`,
  datedOnly: true,
  params: (corpus) => {
    const groups = ["actor", "actor_kind", "cluster", ...listLevels(corpus).map((level) => `zone_${level}`)];
    const scales = listScales(corpus);
    return {
      group_by: z
        .enum(groups as [string, ...string[]])
        .default("cluster")
        .describe(
          'Field to count claims by: "actor", "actor_kind", "cluster", or the zones of a level of the map, such as ' +
            '"zone_A" for the largest ones.',
        ),
      top: z.coerce
        .number<number>()
        .int()
        .min(1)
        .default(8)
        .transform((top) => Math.min(top, MAX_TOP))
        .describe(`Number of values to return, those with the most claims first, at most ${MAX_TOP}.`),
      scale: z
        .enum(scales as [Scale, ...Scale[]], {
          error: `Must be one of ${scales.join(", ")}: finer scales give more than ${MAX_BINS} periods over the corpus`,
        })
        .default(scales[0])
        .describe(
          `Length of the periods. Weeks start on Monday. The finest scale with at most ${MAX_BINS} periods over the ` +
            "corpus by default.",
        ),
    };
  },
  execute: (corpus, selection, { group_by, top, scale }) => {
    const [first, last] = getCorpusDates(corpus);
    const bins = listBins(scale, first, last);
    const binIndexes = new Map(bins.map((bin, index) => [bin, index]));

    const counts = bins.map(() => 0);
    const series = new Map<Value, Series>();
    let undated = 0;

    for (const claim of selection) {
      const dates = getDates(claim);
      if (dates === null) {
        undated += 1;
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

      for (const bin of listBins(scale, dates[0], dates[1])) {
        const index = binIndexes.get(bin)!;
        counts[index] += 1;
        item.counts[index] += 1;
      }
    }

    // Ties are sorted by value, for stable results.
    const sorted = [...series.values()].sort((a, b) => {
      if (a.claims !== b.claims) return b.claims - a.claims;
      return compareStrings(String(a.value), String(b.value));
    });

    return {
      total: selection.length,
      undated,
      bins,
      counts,
      values: series.size,
      series: sorted.slice(0, top),
    };
  },
});
