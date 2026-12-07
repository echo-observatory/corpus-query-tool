import { useEffect, useState } from "react";

import type { ReleaseEngine } from "@corpus-query-tool/engine";

/**
 * A value of a filter that the mouse is over, in the tool panel: the view
 * shows its claims.
 */
export interface Highlight {
  filter: "actor" | "cluster";
  // As a link gives it
  value: string;
}

export type OnHighlight = (highlight: Highlight | null) => void;

// The props that highlight a value while the mouse is over an element.
export function hoverProps(onHighlight: OnHighlight, highlight: Highlight) {
  return {
    onMouseEnter: () => onHighlight(highlight),
    onMouseLeave: () => onHighlight(null),
  };
}

/**
 * The ids of the claims of a highlighted value, as its filter selects them.
 */
export function useHighlightedClaims(engine: ReleaseEngine, highlight: Highlight | null): Set<string> | null {
  const [claims, setClaims] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (!highlight) {
      setClaims(null);
      return;
    }
    // Ignores the claims of a value that the mouse has left.
    let current = true;
    const params = { [highlight.filter]: [highlight.value], limit: 1 };
    engine.run({ tool: "search_claims", params }).then((response) => {
      if (current) setClaims(response.ok ? new Set(response.selection) : null);
    });
    return () => {
      current = false;
    };
  }, [engine, highlight]);

  return claims;
}
