import type { ComponentType } from "react";

import type { ToolName, ToolResponse } from "@corpus-query-tool/engine";
import type { Query } from "@corpus-query-tool/engine-api";

import type { Release } from "../lib/app/engine";
import type { MapStep, Step } from "../lib/output/steps";

export interface ToolViewProps<N extends ToolName> {
  release: Release;
  response: Extract<ToolResponse<N>, { ok: true }>;
  step: MapStep;
  // The claims of a highlighted value of a filter
  highlighted: Set<string> | null;
  // Interacting with a dataviz can change the query.
  onQueryChange: (query: Query) => void;
}

/**
 * How the GUI shows the results of the tool N.
 */
export interface ToolView<N extends ToolName> {
  // For humans: the descriptions of the engine are for agents.
  title: string;
  summary: string;
  // The steps of the output, from what users see to what agents get
  steps: Step[];
  View: ComponentType<ToolViewProps<N>>;
}
