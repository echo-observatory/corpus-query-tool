import { DEFAULT_STEPS } from "../../lib/output/steps";
import type { ToolView } from "../tool";
import { CorpusDescription } from "./CorpusDescription";

export const corpusDescription: ToolView<"corpus_description"> = {
  title: "Corpus description",
  summary: "Describes the corpus, how it was made, and what the fields of the results mean.",
  steps: DEFAULT_STEPS,
  View: ({ response }) => <CorpusDescription result={response.result} />,
};
