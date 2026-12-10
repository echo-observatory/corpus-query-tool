import { scaleUtc } from "d3-scale";
import { describe, expect, it } from "vitest";

import {
  DAY,
  type Domain,
  formatDate,
  getTimeTicks,
  moveDomain,
  parseDate,
  toDomain,
  toRange,
  zoomDomain,
} from "../time";

const LIMITS: Domain = [parseDate("2009-01-01"), parseDate("2010-12-31")];

function format([start, end]: Domain): string {
  return `${formatDate(start)},${formatDate(end)}`;
}

describe("moveDomain", () => {
  it("moves dates by some time", () => {
    const domain: Domain = [parseDate("2009-03-01"), parseDate("2009-03-31")];
    expect(format(moveDomain(domain, 10 * DAY, LIMITS))).toBe("2009-03-11,2009-04-10");
  });

  it("stops at the limits, keeping the length", () => {
    const domain: Domain = [parseDate("2009-01-11"), parseDate("2009-01-21")];
    expect(format(moveDomain(domain, -30 * DAY, LIMITS))).toBe("2009-01-01,2009-01-11");
    expect(format(moveDomain(LIMITS, 30 * DAY, LIMITS))).toBe("2009-01-01,2010-12-31");
  });
});

describe("zoomDomain", () => {
  const domain: Domain = [parseDate("2009-03-01"), parseDate("2009-03-31")];
  const center = parseDate("2009-03-11");

  it("zooms around a center", () => {
    expect(format(zoomDomain(domain, center, 0.5, LIMITS)!)).toBe("2009-03-06,2009-03-21");
    expect(format(zoomDomain(domain, center, 2, LIMITS)!)).toBe("2009-02-19,2009-04-20");
  });

  it("stays within the limits, and above one day", () => {
    expect(format(zoomDomain(domain, center, 100, LIMITS)!)).toBe("2009-01-01,2010-12-31");
    expect(zoomDomain(domain, center, 0.01, LIMITS)).toBeNull();
  });
});

describe("getTimeTicks", () => {
  function labels(first: string, last: string, count: number, width = 1000): string[] {
    const x = scaleUtc()
      .domain([new Date(first), new Date(last)])
      .range([0, width]);
    const { ticks, format } = getTimeTicks(x, count);
    return ticks.map(format);
  }

  it("writes years, months or days, always with the year", () => {
    expect(labels("2005-01-01", "2026-01-01", 5)).toEqual(["2005", "2010", "2015", "2020", "2025"]);
    expect(labels("2009-01-01", "2009-12-31", 4)).toEqual(["Jan 2009", "Apr 2009", "Jul 2009", "Oct 2009"]);
    expect(labels("2009-03-01", "2009-03-03", 10)).toEqual(["Mar 1, 2009", "Mar 2, 2009", "Mar 3, 2009"]);
  });

  it("starts weeks on Monday", () => {
    // 2009-10-05 is a Monday
    expect(labels("2009-10-01", "2009-10-31", 4)[0]).toBe("Oct 5, 2009");
  });

  it("leaves out ticks whose labels would overlap", () => {
    // Weekly ticks, 70 pixels apart: one every two
    expect(labels("2009-10-05", "2010-01-11", 9, 980)).toEqual([
      "Oct 5, 2009",
      "Oct 19, 2009",
      "Nov 2, 2009",
      "Nov 16, 2009",
      "Nov 30, 2009",
      "Dec 14, 2009",
      "Dec 28, 2009",
      "Jan 11, 2010",
    ]);
  });
});

describe("toDomain and toRange", () => {
  it("covers the last day of the range", () => {
    const [start, end] = toDomain(["2010-08-27", "2010-09-08"]);
    expect(end - start).toBe(13 * DAY);
    expect(toRange([start, end])).toEqual(["2010-08-27", "2010-09-08"]);
  });

  it("rounds to the nearest days, keeping their number", () => {
    const [start, end] = toDomain(["2010-08-27", "2010-09-08"]);
    expect(toRange([start - 0.4 * DAY, end - 0.4 * DAY])).toEqual(["2010-08-27", "2010-09-08"]);
    expect(toRange([start - 1.3 * DAY, end - 1.3 * DAY])).toEqual(["2010-08-26", "2010-09-07"]);
  });
});
