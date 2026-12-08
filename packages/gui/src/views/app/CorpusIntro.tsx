import { PiCompass, PiRobot } from "react-icons/pi";

import { ModalLink } from "../widgets/ModalLink";
import { AgentGuide } from "./AgentGuide";

/**
 * What the corpus is, and how to use this page and the corpus.
 */
export function CorpusIntro({
  id,
  title,
  description,
  local,
}: {
  id: string;
  title: string;
  description: string | null;
  // Served by a local MCP server: the user already runs one.
  local: boolean;
}) {
  return (
    <header className="p-3 border-bottom">
      <h1 className="h4">{title}</h1>
      {description && <p className="mb-2">{description}</p>}
      <p className="d-flex gap-3 mb-0">
        <ModalLink icon={<PiCompass />} label="How to explore" title="How to explore">
          <p>This page queries the corpus with the same tools as AI agents.</p>
          <ul>
            <li>Pick a tool, set its filters, and apply them.</li>
            <li>
              The result shows on the right: as lists, on the claim map, and as the exact text an agent gets
              ("Verbatim").
            </li>
            <li>Each query has its own URL: share it to show the same result.</li>
          </ul>
          <p className="mb-0">Below the filters, a text gives the same query to an agent.</p>
        </ModalLink>
        {!local && (
          <ModalLink icon={<PiRobot />} label="How to use with an AI agent" title="How to use with an AI agent">
            <AgentGuide id={id} />
          </ModalLink>
        )}
      </p>
    </header>
  );
}
