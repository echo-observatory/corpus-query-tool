import { useEffect, useMemo, useState } from "react";

import type { ToolName, ToolResponse } from "@corpus-query-tool/engine";
import { type Query, decodeLink, encodeLink } from "@corpus-query-tool/engine-api";

import { type Release, loadRelease } from "../lib/engine";
import type { Highlight } from "../lib/highlight";
import { loadLabelFont } from "../lib/labels";
import { useHash } from "../lib/useHash";
import { ToolPanel } from "./ToolPanel";
import { ViewPanel } from "./ViewPanel";

export function Root() {
  const hash = useHash();
  const [release, setRelease] = useState<Release | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [response, setResponse] = useState<ToolResponse<ToolName> | null>(null);
  const [highlight, setHighlight] = useState<Highlight | null>(null);

  useEffect(() => {
    // In dev, StrictMode runs effects twice: only one engine must be used, since
    // the map is drawn again when the engine changes.
    let current = true;
    Promise.all([loadRelease(), loadLabelFont()]).then(
      ([release]) => {
        if (current) setRelease(release);
      },
      (error: Error) => {
        if (current) setLoadError(error.message);
      },
    );
    return () => {
      current = false;
    };
  }, []);

  const engine = release?.engine;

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

  // Replaces the current URL: moving the map must not fill the browser history.
  function changeQuery(query: Query) {
    window.location.replace(encodeLink({ ...link, query }));
  }

  if (loadError) {
    return (
      <main className="container py-3">
        <div className="alert alert-danger">The corpus could not be loaded: {loadError}</div>
      </main>
    );
  }

  if (!release || !engine) {
    return (
      <main className="container py-3">
        <p>Loading the corpus...</p>
      </main>
    );
  }

  return (
    <main className="d-flex vh-100">
      <section className="w-50 p-3 border-end overflow-auto">
        <ToolPanel
          engine={engine}
          clusterColors={release.clusterColors}
          onHighlight={setHighlight}
          query={link && link.query}
          canonicalQuery={link && response?.ok ? response.query : null}
        />
      </section>
      <section className="w-50 d-flex flex-column bg-white">
        {link && response ? (
          <ViewPanel release={release} response={response} highlight={highlight} onQueryChange={changeQuery} />
        ) : (
          <p className="p-3">Choose a tool to see its result here.</p>
        )}
      </section>
    </main>
  );
}
