import { DEFAULT_STEPS } from "../../lib/output/steps";
import type { ToolView } from "../tool";
import { ActorList } from "./ActorList";

export const searchActors: ToolView<"search_actors"> = {
  steps: DEFAULT_STEPS,
  View: ({ response }) => <ActorList params={response.query.params} result={response.result} />,
};
