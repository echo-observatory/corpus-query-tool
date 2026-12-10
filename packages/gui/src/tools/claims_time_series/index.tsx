import { DEFAULT_STEPS } from "../../lib/output/steps";
import type { ToolView } from "../tool";
import { TimeSeries } from "./TimeSeries";

export const claimsTimeSeries: ToolView<"claims_time_series"> = {
  title: "Claims time series",
  summary: "Counts the claims that match the filters per period, overall and for the values of a field.",
  steps: DEFAULT_STEPS,
  View: ({ release, response }) => (
    <TimeSeries release={release} params={response.query.params} result={response.result} />
  ),
};
