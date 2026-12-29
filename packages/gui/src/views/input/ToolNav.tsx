import { type ReactNode, useState } from "react";
import { PiCaretDown, PiHouse } from "react-icons/pi";

import type { ReleaseEngine } from "@corpus-query-tool/engine";
import { type Query, encodeLink } from "@corpus-query-tool/engine-api";

import { useNarrow } from "../../lib/app/useNarrow";
import { getFilters } from "../../lib/input/filters";
import { listTools } from "../../tools";
import { Modal } from "../widgets/Modal";

// Switching tools keeps the common filters, and resets the params of the tool.
function switchTool(filters: string[], query: Query | null, tool: string): Query {
  return { tool, params: getFilters(filters, query) };
}

// The home page has no query.
const HOME_HREF = "#";

/**
 * Picks the tool, after the home page, set apart: it sets both the filters and
 * the result. Links in a row, or on narrow pages, a button that opens the list
 * of tools, then the children.
 */
export function ToolNav({
  engine,
  query,
  children,
}: {
  engine: ReleaseEngine;
  query: Query | null;
  // Shown after the tool, on narrow pages only
  children?: ReactNode;
}) {
  const narrow = useNarrow();
  const [open, setOpen] = useState(false);
  const tools = listTools(engine);
  const current = tools.find(({ name }) => name === query?.tool);
  const home = query === null;

  if (!narrow) {
    return (
      <nav className="nav nav-underline column-gap-4 px-3" aria-label="Tool">
        <a
          className={`nav-link icon-link${home ? " active" : ""}`}
          aria-current={home ? "page" : undefined}
          href={HOME_HREF}
        >
          <PiHouse />
          Home
        </a>
        <div className="vr my-3" />
        {tools.map(({ name, title, summary }) => (
          <a
            key={name}
            className={`nav-link${name === current?.name ? " active" : ""}`}
            aria-current={name === current?.name ? "page" : undefined}
            title={summary}
            href={encodeLink({ query: switchTool(engine.filters, query, name) })}
          >
            {title}
          </a>
        ))}
      </nav>
    );
  }

  return (
    // Without bottom padding: the children can reach the panel under the band.
    <div className="d-flex gap-2 px-3 pt-3">
      <a
        className={`btn btn-outline-light d-flex align-items-center mb-3${home ? " active" : ""}`}
        aria-current={home ? "page" : undefined}
        aria-label="Home"
        title="Home"
        href={HOME_HREF}
      >
        <PiHouse />
      </a>
      <button
        type="button"
        className="btn btn-outline-light d-flex align-items-center gap-2 flex-grow-1 mb-3 text-start overflow-hidden"
        onClick={() => setOpen(true)}
      >
        <span className="flex-grow-1 text-truncate">
          <strong>{current ? current.title : "Choose a tool"}</strong>
          {current && <span className="small"> - {current.summary}</span>}
        </span>
        <PiCaretDown className="flex-shrink-0" />
      </button>
      {children}
      <Modal open={open} onClose={() => setOpen(false)} title="Tools">
        <div className="list-group">
          {tools.map(({ name, title, summary }) => (
            <a
              key={name}
              className={`list-group-item list-group-item-action${name === current?.name ? " active" : ""}`}
              aria-current={name === current?.name ? "page" : undefined}
              href={encodeLink({ query: switchTool(engine.filters, query, name) })}
              onClick={() => setOpen(false)}
            >
              <strong className="d-block">{title}</strong>
              <span className="small">{summary}</span>
            </a>
          ))}
        </div>
      </Modal>
    </div>
  );
}
