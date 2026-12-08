import { describe, expect, it } from "vitest";

import { formatDates } from "../dates";

describe("formatDates", () => {
  it("writes a single day once", () => {
    expect(formatDates("2009-09-05", "2009-09-05")).toBe("2009-09-05");
  });

  it("writes both ends of a period", () => {
    expect(formatDates("2009-09-05", "2009-10-01")).toBe("2009-09-05 to 2009-10-01");
  });

  it("shows which dates are missing", () => {
    expect(formatDates("2009-09-05", null)).toBe("2009-09-05 to ?");
    expect(formatDates(null, "2009-10-01")).toBe("? to 2009-10-01");
    expect(formatDates(null, null)).toBe("no date");
  });
});
