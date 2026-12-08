import { Fragment } from "react";
import { PiCompass, PiDownloadSimple, PiRobot } from "react-icons/pi";

import { IS_DEMO } from "../../lib/app/demo";
import { MCP_GUIDES, MCP_SERVER_DOWNLOADS, getDemoDownloads } from "../../lib/app/downloads";
import { PAGE_URL } from "../../lib/app/page";
import { CodeSnippet } from "../widgets/CodeSnippet";
import { ModalLink } from "../widgets/ModalLink";

// The configuration of an MCP server, as Claude Desktop and LM Studio take it,
// named after the corpus
function writeMcpConfig(id: string, command: string, args: string[]): string {
  return JSON.stringify({ mcpServers: { [id]: { command, args } } }, null, 2);
}

function DownloadButtons({ downloads }: { downloads: { label: string; url: string }[] }) {
  return (
    <div className="d-flex flex-wrap gap-2 mt-2">
      {downloads.map(({ label, url }) => (
        <a key={url} className="btn btn-sm btn-outline-primary icon-link" href={url}>
          <PiDownloadSimple />
          {label}
        </a>
      ))}
    </div>
  );
}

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
            <p>
              AI apps, such as Claude Desktop, can explore this corpus for you, with the same tools as this page. Their
              answers link back to this page, so that you can check what they saw.
            </p>
            <p>The corpus connects to your AI app through a small program, its MCP server:</p>
            <ol className="d-flex flex-column gap-2">
              <li>
                Download the MCP server for your computer, and extract it:
                <DownloadButtons downloads={MCP_SERVER_DOWNLOADS} />
              </li>
              <li>
                Add it to your AI app as a local MCP server, with this configuration. Replace <code>/path/to/</code>{" "}
                with the folder where you extracted it. On Windows, the file name ends with <code>.exe</code>.
                <div className="mt-2">
                  <CodeSnippet text={writeMcpConfig(id, "/path/to/corpus-query-tool-mcp", [PAGE_URL])} />
                </div>
              </li>
              <li>Restart your AI app. The first time, the MCP server downloads the corpus: it can take a moment.</li>
            </ol>
            <p className="mb-0">
              Need help with step 2? See the guides for{" "}
              {MCP_GUIDES.map(({ label, url }, index) => (
                <Fragment key={url}>
                  {index > 0 && (index === MCP_GUIDES.length - 1 ? " or " : ", ")}
                  <a href={url}>{label}</a>
                </Fragment>
              ))}
              .
            </p>
            {IS_DEMO && (
              <div className="mt-3 pt-3 border-top">
                <h3 className="h6">For this demo</h3>
                <p className="mb-0">
                  You can also download an MCP server with the corpus inside. It is set up the same way, with no URL:
                </p>
                <DownloadButtons downloads={getDemoDownloads(id)} />
                <div className="mt-2">
                  <CodeSnippet text={writeMcpConfig(id, `/path/to/${id}-mcp`, [])} />
                </div>
              </div>
            )}
          </ModalLink>
        )}
      </p>
    </header>
  );
}
