import { useEffect, useMemo, useState } from "react";
import { PiChatsCircle, PiFunnel, PiFunnelFill } from "react-icons/pi";

import type { ToolName, ToolResponse } from "@corpus-query-tool/engine";
import { type Query, decodeLink, encodeLink } from "@corpus-query-tool/engine-api";

import { IS_DEMO } from "../lib/app/demo";
import { type Release, loadRelease } from "../lib/app/engine";
import { useHash } from "../lib/app/useHash";
import { useNarrow } from "../lib/app/useNarrow";
import { countFilters } from "../lib/input/filters";
import type { Highlight } from "../lib/input/highlight";
import { loadLabelFont } from "../tools/claims_map/lib/labels";
import { AppHeader } from "./app/AppHeader";
import { DemoBanner } from "./app/DemoBanner";
import { HomePage } from "./app/HomePage";
import { QueryForm } from "./input/QueryForm";
import { ToolNav } from "./input/ToolNav";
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
  const narrow = useNarrow();
  // On narrow pages, the filters show instead of the result while edited.
  const [editing, setEditing] = useState(false);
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

  // The home page has none of the bars of the tools.
  if (!link) {
    return (
      <div className="d-flex flex-column vh-100">
        {IS_DEMO && <DemoBanner />}
        <HomePage release={release} />
      </div>
    );
  }

  // The canonical query shows the defaults. An invalid query is shown as
  // given, to be fixed.
  const canonicalQuery = response?.ok ? response.query : null;
  const filtersPanel = (
    <QueryForm
      engine={engine}
      clusterColors={release.clusterColors}
      onHighlight={setHighlight}
      query={canonicalQuery ?? link.query}
      onSubmit={() => setEditing(false)}
    />
  );
  // On narrow pages, the filters and the claims are tabs, after the tool.
  const filtered = countFilters(engine.filters, canonicalQuery ?? link.query) > 0;
  const panelTabs = narrow && (
    <div className="panel-tabs" role="tablist" aria-label="Panel">
      <button
        type="button"
        role="tab"
        className={`panel-tab panel-tab-filters${editing ? " active" : ""}`}
        aria-selected={editing}
        aria-label={filtered ? "Filters, some set" : "Filters"}
        title="Filters"
        onClick={() => setEditing(true)}
      >
        <span className="panel-tab-icon">{filtered ? <PiFunnelFill /> : <PiFunnel />}</span>
      </button>
      <button
        type="button"
        role="tab"
        className={`panel-tab panel-tab-claims${editing ? "" : " active"}`}
        aria-selected={!editing}
        aria-label="Claims"
        title="Claims"
        onClick={() => setEditing(false)}
      >
        <span className="panel-tab-icon">
          <PiChatsCircle />
        </span>
      </button>
    </div>
  );
  const resultPanel = (
    <section className="flex-grow-1 d-flex flex-column overflow-hidden bg-white">
      {response ? (
        <ViewPanel release={release} response={response} highlight={highlight} onQueryChange={changeQuery} />
      ) : (
        <p className="p-3">Running the query...</p>
      )}
    </section>
  );

  let body;
  if (!narrow) {
    body = (
      <main className="d-flex flex-grow-1 overflow-hidden">
        <section className="query-panel flex-shrink-0 border-end d-flex flex-column overflow-hidden">
          {filtersPanel}
        </section>
        {resultPanel}
      </main>
    );
  } else {
    // One panel at a time. The filters stay mounted, to keep their values
    // while hidden. The map does not: sigma needs a container with a size.
    body = (
      <main className="d-flex flex-column flex-grow-1 overflow-hidden">
        <section className={`flex-grow-1 flex-column overflow-hidden ${editing ? "d-flex" : "d-none"}`}>
          {filtersPanel}
        </section>
        {!editing && resultPanel}
      </main>
    );
  }

  return (
    <div className="d-flex flex-column vh-100">
      {IS_DEMO && <DemoBanner />}
      <AppHeader id={release.manifest.corpus.id} title={release.manifest.corpus.name} local={release.local}>
        <ToolNav engine={engine} query={link.query}>
          {panelTabs}
        </ToolNav>
      </AppHeader>
      {body}
    </div>
  );
}
