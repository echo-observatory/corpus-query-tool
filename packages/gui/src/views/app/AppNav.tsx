import { PiHeart } from "react-icons/pi";
import { PiGithubLogo, PiInfo } from "react-icons/pi";

import { ModalLink } from "../widgets/ModalLink";

const ECHO_URL = "https://echolab-dtu.github.io/";
const OUESTWARE_URL = "https://www.ouestware.com/en/";
const SOURCES_URL = "https://github.com/echo-observatory/corpus-query-tool";
const PIPELINE_URL = "https://github.com/echo-observatory/pipeline";

/**
 * The bar atop the left column: what this tool is, and who makes it.
 */
export function AppNav() {
  return (
    <nav className="d-flex gap-3 px-3 py-2 border-bottom bg-white small">
      <span className="me-auto">
        Made with <PiHeart /> by <a href={ECHO_URL}>ECHO</a>
      </span>
      <a className="icon-link" href={SOURCES_URL}>
        <PiGithubLogo />
        Sources
      </a>
      <ModalLink icon={<PiInfo />} label="About" title="About Corpus Query Tool">
        <p>
          Corpus Query Tool lets AI agents explore corpora of claims built by the{" "}
          <a href={PIPELINE_URL}>ECHO pipeline</a>, through MCP tools.
        </p>
        <p>
          Humans can check everything agents see: each result links to the same query in this page, which shows it as
          lists, on a map of the claims, and as the exact text the agent got.
        </p>
        <p className="mb-0">
          It is made by <a href={OUESTWARE_URL}>Ouestware</a> for <a href={ECHO_URL}>ECHO Lab</a>.
        </p>
      </ModalLink>
    </nav>
  );
}
