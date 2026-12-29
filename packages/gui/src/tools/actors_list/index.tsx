import { DEFAULT_STEPS } from "../../lib/output/steps";
import type { ToolView } from "../tool";
import { ActorList } from "./ActorList";

export const actorsList: ToolView<"actors_list"> = {
  title: "Actors list",
  summary: "Lists the actors of the claims that match the filters, those with the most claims first.",
  steps: DEFAULT_STEPS,
  View: ({ release, response }) => (
    <ActorList engine={release.engine} params={response.query.params} result={response.result} />
  ),
};
