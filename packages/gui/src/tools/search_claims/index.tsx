import { DEFAULT_STEPS } from "../../lib/output/steps";
import type { ToolView } from "../tool";
import { ClaimList } from "./ClaimList";

export const searchClaims: ToolView<"search_claims"> = {
  steps: DEFAULT_STEPS,
  View: ({ response, highlighted }) => (
    <ClaimList params={response.query.params} result={response.result} highlighted={highlighted} />
  ),
};
