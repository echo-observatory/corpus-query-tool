// The steps from what users see to what agents get
export const STEPS = { claims: "Claims", zones: "Zones", graph: "Graph", verbatim: "Verbatim" };

export type Step = keyof typeof STEPS;
export type MapStep = Exclude<Step, "verbatim">;

export const MAP_STEPS: Step[] = ["claims", "zones", "graph", "verbatim"];
export const DEFAULT_STEPS: Step[] = ["claims", "verbatim"];
