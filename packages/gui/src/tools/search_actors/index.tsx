import { DEFAULT_STEPS } from "../../lib/output/steps";
import type { ToolView } from "../tool";
import { ActorList } from "./ActorList";

export const searchActors: ToolView<"search_actors"> = {
  title: "Search actors",
  summary: "Lists the actors of the claims that match the filters, those with the most claims first.",
  steps: DEFAULT_STEPS,
  View: ({ response }) => <ActorList params={response.query.params} result={response.result} />,
};
