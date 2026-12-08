import { useEffect, useMemo, useState } from "react";

import type { ToolName, ToolResponse } from "@corpus-query-tool/engine";
import { type Query, decodeLink, encodeLink } from "@corpus-query-tool/engine-api";

import { IS_DEMO } from "../lib/app/demo";
import { type Release, loadRelease } from "../lib/app/engine";
import { useHash } from "../lib/app/useHash";
import type { Highlight } from "../lib/input/highlight";
import { loadLabelFont } from "../tools/map_claims/lib/labels";
import { AppNav } from "./app/AppNav";
import { CorpusIntro } from "./app/CorpusIntro";
import { DemoBanner } from "./app/DemoBanner";
import { ToolPanel } from "./input/ToolPanel";
import { ViewPanel } from "./output/ViewPanel";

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

  const link = useMemo(() => decodeLink(hash), [hash]);
  // A public link from another release: its query could give another result
  // here.
  const otherRelease =
    release && link?.release !== undefined && link.release !== release.manifest.release_hash ? link.release : null;

  useEffect(() => {
    if (!engine || !link || otherRelease) return;
    // Ignores the response of a query that the URL no longer shows.
    let current = true;
    engine.runAny(link.query).then((response) => {
      if (current) setResponse(response);
    });
    return () => {
      current = false;
    };
  }, [engine, link, otherRelease]);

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

  if (link && otherRelease) {
    return (
      <main className="container py-3">
        <div className="alert alert-danger">
          <p>
            This link was made with another release of the corpus (<code>{otherRelease}</code>). This page runs the
            release <code>{release.manifest.release_hash}</code>: the same query could give another result.
          </p>
          <a className="btn btn-outline-danger" href={encodeLink({ query: link.query })}>
            Run the query on this release anyway
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="d-flex vh-100">
      <section className="w-50 border-end overflow-auto">
        {IS_DEMO && <DemoBanner />}
        <AppNav />
        <CorpusIntro
          id={release.manifest.corpus.id}
          title={release.manifest.corpus.name}
          description={release.description}
          local={release.local}
        />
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
