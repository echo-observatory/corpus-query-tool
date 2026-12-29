import { DEFAULT_STEPS } from "../../lib/output/steps";
import type { ToolView } from "../tool";
import { ClaimList } from "./ClaimList";

export const claimsList: ToolView<"claims_list"> = {
  title: "Claims list",
  summary: "Lists the claims that match the filters, page by page.",
  steps: DEFAULT_STEPS,
  View: ({ release, response, highlighted }) => (
    <ClaimList
      fields={release.engine.fields}
      params={response.query.params}
      result={response.result}
      highlighted={highlighted}
    />
  ),
};
