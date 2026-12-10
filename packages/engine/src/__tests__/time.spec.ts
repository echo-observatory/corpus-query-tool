import { describe, expect, it } from "vitest";

import { extendToBins, getBinEnd, listBins } from "../time";

describe("listBins", () => {
  it("lists the bins that hold the dates, by the dates they start on", () => {
    expect(listBins("day", "2009-12-30", "2010-01-02")).toEqual([
      "2009-12-30",
      "2009-12-31",
      "2010-01-01",
      "2010-01-02",
    ]);
    expect(listBins("month", "2009-11-08", "2010-01-15")).toEqual(["2009-11-01", "2009-12-01", "2010-01-01"]);
    expect(listBins("year", "2009-11-08", "2010-01-15")).toEqual(["2009-01-01", "2010-01-01"]);
  });

  it("starts weeks on Monday", () => {
    // 2026-12-10 is a Thursday, 2026-12-14 a Monday
    expect(listBins("week", "2026-12-10", "2026-12-14")).toEqual(["2026-12-07", "2026-12-14"]);
  });

  it("starts quarters in January, April, July and October", () => {
    expect(listBins("quarter", "2009-02-15", "2009-11-08")).toEqual([
      "2009-01-01",
      "2009-04-01",
      "2009-07-01",
      "2009-10-01",
    ]);
  });

  it("gives one bin when both dates are in it", () => {
    expect(listBins("month", "2009-11-08", "2009-11-30")).toEqual(["2009-11-01"]);
    expect(listBins("day", "2009-11-08", "2009-11-08")).toEqual(["2009-11-08"]);
  });
});

describe("getBinEnd", () => {
  it("gives the start of the next bin", () => {
    expect(getBinEnd("day", "2009-12-31")).toBe("2010-01-01");
    expect(getBinEnd("week", "2026-12-07")).toBe("2026-12-14");
    expect(getBinEnd("month", "2009-02-01")).toBe("2009-03-01");
    expect(getBinEnd("quarter", "2009-10-01")).toBe("2010-01-01");
    expect(getBinEnd("year", "2009-01-01")).toBe("2010-01-01");
  });
});

describe("extendToBins", () => {
  it("extends dates to the first and last days of their bins", () => {
    // 2009-11-08 is a Sunday, 2010-12-03 a Friday
    expect(extendToBins("week", "2009-11-08", "2010-12-03")).toEqual(["2009-11-02", "2010-12-05"]);
    expect(extendToBins("quarter", "2009-11-08", "2010-02-03")).toEqual(["2009-10-01", "2010-03-31"]);
    expect(extendToBins("day", "2009-11-08", "2009-11-08")).toEqual(["2009-11-08", "2009-11-08"]);
  });
});
