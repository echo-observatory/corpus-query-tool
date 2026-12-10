import { useRef, useState } from "react";

import { type ReleaseEngine, type ToolParams, type ToolResult, isResultOf } from "@corpus-query-tool/engine";
import type { Query } from "@corpus-query-tool/engine-api";

interface Preview {
  // The range that the preview replaces
  base: string;
  params: ToolParams<"claims_time_series">;
  result: ToolResult<"claims_time_series">;
}

/**
 * Runs the queries of a preview, such as the dates shown during a pan, one at
 * a time, as fast as the engine goes: when a query ends, only the last one
 * asked for since runs.
 */
export function usePreviewResult(engine: ReleaseEngine) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const waiting = useRef<{ base: string; query: Query } | null>(null);
  const running = useRef(false);
  // Counts the clears: a query that started before one is dropped.
  const clears = useRef(0);

  async function runWaiting() {
    running.current = true;
    while (waiting.current !== null) {
      const { base, query } = waiting.current;
      waiting.current = null;
      const clearsBefore = clears.current;
      const response = await engine.runAny(query);
      if (clears.current !== clearsBefore) continue;
      if (!isResultOf(response, "claims_time_series")) continue;
      setPreview({ base, params: response.query.params, result: response.result });
    }
    running.current = false;
  }

  function request(base: string, query: Query) {
    waiting.current = { base, query };
    if (!running.current) runWaiting();
  }

  function clear() {
    clears.current += 1;
    waiting.current = null;
    setPreview(null);
  }

  return { preview, request, clear };
}
