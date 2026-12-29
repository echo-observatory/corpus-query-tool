import { type FormEvent, useEffect, useRef } from "react";
import { PiGithubLogo } from "react-icons/pi";

import { encodeLink } from "@corpus-query-tool/engine-api";

import type { Release } from "../../lib/app/engine";
import { ClaimItem } from "../../tools/claims_list/ClaimItem";
import { Logo } from "./Logo";

const ECHO_URL = "https://echolab-dtu.github.io/";
const SOURCES_URL = "https://github.com/echo-observatory/corpus-query-tool";

// Enough claims to fill the list twice over: it loops on its first half.
const SHOWN_CLAIMS = 40;
// In pixels per second
const SCROLL_SPEED = 20;

/**
 * Scrolls the list by itself, in a loop, but while the mouse is over it: then
 * users scroll it. Its items are there twice, so that the end of the first
 * series leads back to its start.
 */
function useAutoScroll() {
  const list = useRef<HTMLDivElement>(null);
  const paused = useRef(false);

  useEffect(() => {
    const element = list.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Browsers round scrollTop: the position is kept here.
    let position = element.scrollTop;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      if (paused.current) {
        position = element.scrollTop;
      } else {
        position += ((now - last) / 1000) * SCROLL_SPEED;
        const loop = element.scrollHeight / 2;
        if (position >= loop) position -= loop;
        element.scrollTop = position;
      }
      last = now;
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return {
    ref: list,
    onMouseEnter: () => (paused.current = true),
    onMouseLeave: () => (paused.current = false),
  };
}

/**
 * The page without a query: the corpus, a search to start with, and claims
 * scrolling by. The search opens the map: from there, users can pick any tool.
 */
export function HomePage({ release: { engine, manifest } }: { release: Release }) {
  const claims = [...engine.claims.values()].slice(0, SHOWN_CLAIMS);
  const scroll = useAutoScroll();

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const q = String(data.get("q") ?? "").trim();
    window.location.hash = encodeLink({ query: { tool: "claims_map", params: q ? { q } : {} } });
  }

  return (
    <main className="flex-grow-1 d-flex flex-column overflow-auto bg-white">
      <div className="home-page flex-grow-1 d-flex align-items-center p-3">
        <div className="d-flex align-items-center gap-5 flex-grow-1">
          <div className="home-column home-intro">
            <p className="small text-body-secondary mb-2">
              <Logo />
              Corpus Query Tool
            </p>
            <h1 className="display-5 fw-bold mb-3">{manifest.corpus.name}</h1>
            <p className="text-body-secondary mb-4">
              Search and map the claims of this corpus with the same tools as AI agents: what you see here is what they
              get.
            </p>
            <form className="d-flex gap-2 border border-dark p-2" onSubmit={search}>
              <input
                name="q"
                className="form-control border-0 shadow-none"
                placeholder="Search claims, e.g. a topic or a name"
                aria-label="Full-text search"
              />
              <button type="submit" className="btn btn-dark">
                Search
              </button>
            </form>
          </div>
          {/* Only an illustration: narrow pages do without. */}
          <div className="home-column d-none d-lg-block">
            <div className="home-claims" {...scroll}>
              <ol className="list-unstyled m-0">
                {claims.map((claim) => (
                  <ClaimItem key={claim.id} claim={claim} fields={engine.fields} />
                ))}
              </ol>
              {/* Only there for the loop */}
              <ol className="list-unstyled m-0" aria-hidden="true">
                {claims.map((claim) => (
                  <ClaimItem key={claim.id} claim={claim} fields={engine.fields} />
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
      <footer className="d-flex justify-content-center gap-3 p-3 small">
        <a href={ECHO_URL}>ECHO Lab</a>
        <a className="icon-link" href={SOURCES_URL}>
          <PiGithubLogo />
          Sources
        </a>
      </footer>
    </main>
  );
}
