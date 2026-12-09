import type { ReactNode } from "react";
import { PiInfo, PiRobot } from "react-icons/pi";

import { ModalLink } from "../widgets/ModalLink";
import { AgentGuide } from "./AgentGuide";
import { Logo } from "./Logo";

const ECHO_URL = "https://echolab-dtu.github.io/";
const OUESTWARE_URL = "https://www.ouestware.com/en/";
const SOURCES_URL = "https://github.com/echo-observatory/corpus-query-tool";
const PIPELINE_URL = "https://github.com/echo-observatory/pipeline";

/**
 * The top of the page, dark to set it apart from the panels: the corpus, the
 * texts to read while exploring, and the tool picker as children. The texts to
 * start with are on the home page.
 */
export function AppHeader({
  id,
  title,
  local,
  children,
}: {
  id: string;
  title: string;
  // Served by a local MCP server: the user already runs one.
  local: boolean;
  children: ReactNode;
}) {
  return (
    <header className="app-header bg-body text-body" data-bs-theme="dark">
      <div className="d-flex flex-wrap align-items-baseline column-gap-3 row-gap-1 p-3 border-bottom">
        <h1 className="h5 mb-0 me-auto">
          <Logo />
          {title}
        </h1>
        <div className="d-flex flex-wrap column-gap-3 small">
          {!local && (
            <ModalLink icon={<PiRobot />} label="Use with an AI agent" title="How to use with an AI agent">
              <AgentGuide id={id} />
            </ModalLink>
          )}
          <ModalLink icon={<PiInfo />} label="About" title="About Corpus Query Tool">
            <p>
              Corpus Query Tool lets AI agents explore corpora of claims built by the{" "}
              <a href={PIPELINE_URL}>ECHO pipeline</a>, through MCP tools.
            </p>
            <p>
              Humans can check everything agents see: each result links to the same query in this page, which shows it
              as lists, on a map of the claims, and as the exact text the agent got.
            </p>
            <p className="mb-0">
              It is made by <a href={OUESTWARE_URL}>Ouestware</a> for <a href={ECHO_URL}>ECHO Lab</a>. Its sources are{" "}
              <a href={SOURCES_URL}>on GitHub</a>.
            </p>
          </ModalLink>
        </div>
      </div>
      <div className="tool-band">{children}</div>
    </header>
  );
}
