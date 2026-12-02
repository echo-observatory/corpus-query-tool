import { useEffect, useMemo, useState } from "react";

import type { ReleaseEngine, ToolName, ToolResponse } from "@corpus-query-tool/engine";
import { decodeLink, encodeLink } from "@corpus-query-tool/engine-api";

import { loadEngine } from "../lib/engine";
import { useHash } from "../lib/useHash";

const EXAMPLE_HASH = "#?tool=search_claims";

export function Root() {
  const hash = useHash();
  const [engine, setEngine] = useState<ReleaseEngine | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [response, setResponse] = useState<ToolResponse<ToolName> | null>(null);

  useEffect(() => {
    loadEngine().then(setEngine, (error: Error) => setLoadError(error.message));
  }, []);

  // TODO: check the release hash of public links
  const link = useMemo(() => decodeLink(hash), [hash]);

  useEffect(() => {
    if (!engine || !link) return;
    // Ignores the response of a query that the URL no longer shows.
    let current = true;
    engine.runAny(link.query).then((response) => {
      if (current) setResponse(response);
    });
    return () => {
      current = false;
    };
  }, [engine, link]);

  if (loadError) {
    return (
      <main className="container py-3">
        <div className="alert alert-danger">The corpus could not be loaded: {loadError}</div>
      </main>
    );
  }

  if (!engine) {
    return (
      <main className="container py-3">
        <p>Loading the corpus...</p>
      </main>
    );
  }

  if (!link) {
    return (
      <main className="container py-3">
        <p>
          No query in the URL. Try <a href={EXAMPLE_HASH}>{EXAMPLE_HASH}</a>.
        </p>
      </main>
    );
  }

  return (
    <main className="container py-3">
      {response && (
        <>
          <p className="font-monospace">{encodeLink({ query: response.query })}</p>
          {response.ok ? (
            <pre>{JSON.stringify(response.result, null, 2)}</pre>
          ) : (
            <div className="alert alert-danger">{response.error}</div>
          )}
        </>
      )}
    </main>
  );
}
