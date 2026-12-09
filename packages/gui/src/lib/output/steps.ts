// The steps from what users see to what agents get
export const STEPS = { claims: "Claims", zones: "Zones", graph: "Zone graph", verbatim: "Agent's text" };

// What each step shows, for all tools
export const STEP_SUMMARIES: Record<keyof typeof STEPS, string> = {
  claims: "The claims of the result",
  zones: "The claims, grouped into the dense zones of the map",
  graph: "The zones of the map as a graph: linked zones have close meanings",
  verbatim: "The exact text that an AI agent gets for this query",
};

export type Step = keyof typeof STEPS;
export type MapStep = Exclude<Step, "verbatim">;

export const MAP_STEPS: Step[] = ["claims", "zones", "graph", "verbatim"];
export const DEFAULT_STEPS: Step[] = ["claims", "verbatim"];
