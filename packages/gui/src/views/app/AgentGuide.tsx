import { useState } from "react";
import { PiDownloadSimple } from "react-icons/pi";

import { IS_DEMO } from "../../lib/app/demo";
import {
  MCP_GUIDES,
  MCP_SERVER_BUNDLE,
  MCP_SERVER_DOWNLOADS,
  getDemoBundle,
  getDemoDownloads,
} from "../../lib/app/downloads";
import { PAGE_URL } from "../../lib/app/page";
import { CodeSnippet } from "../widgets/CodeSnippet";

// The AI apps with a tab. Claude Desktop installs MCP bundles; the others get
// the MCP server by hand.
const APPS = ["Claude Desktop", "LM Studio", "Jan", "Other"];

// The configuration of an MCP server, as Claude Desktop and LM Studio take it
function writeMcpConfig(name: string, command: string, args: string[]): string {
  return JSON.stringify({ mcpServers: { [name]: { command, args } } }, null, 2);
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

function ClaudeDesktopGuide({ id }: { id: string }) {
  return (
    <>
      <ol className="d-flex flex-column gap-2">
        <li>
          Download the extension:
          <DownloadButtons downloads={[{ label: "Corpus Query Tool extension", url: MCP_SERVER_BUNDLE }]} />
        </li>
        <li>
          Open it: double-click the file, or in Claude Desktop, go to Settings &gt; Extensions &gt; Advanced settings
          &gt; Install Extension.
        </li>
        <li>
          Install it. When it asks for the corpus URL, give the URL of this page:
          <div className="mt-2">
            <CodeSnippet text={PAGE_URL} />
          </div>
        </li>
      </ol>
      <p className="mb-0">
        The first time, the extension downloads the corpus: it can take a moment. To explore another corpus, change the
        URL in the settings of the extension.
      </p>
      {IS_DEMO && (
        <div className="mt-3 pt-3 border-top">
          <h3 className="h6">For this demo</h3>
          <p className="mb-0">You can also install an extension with the corpus inside. It asks for no URL:</p>
          <DownloadButtons downloads={[{ label: "Demo corpus extension", url: getDemoBundle(id) }]} />
        </div>
      )}
    </>
  );
}

function ManualGuide({ id, app }: { id: string; app: string }) {
  const guide = MCP_GUIDES[app];
  return (
    <>
      <ol className="d-flex flex-column gap-2">
        <li>
          Download the MCP server for your computer, and extract it:
          <DownloadButtons downloads={MCP_SERVER_DOWNLOADS} />
        </li>
        <li>
          Add it to your AI app as a local MCP server, with this configuration. Replace <code>/path/to/</code> with the
          folder where you extracted it. On Windows, the file name ends with <code>.exe</code>.
          <div className="mt-2">
            <CodeSnippet text={writeMcpConfig(id, "/path/to/corpus-query-tool-mcp", [PAGE_URL])} />
          </div>
        </li>
        <li>Restart your AI app. The first time, the MCP server downloads the corpus: it can take a moment.</li>
      </ol>
      <p className="mb-0">
        {guide ? (
          <>
            Need help with step 2? See <a href={guide}>the {app} guide</a>.
          </>
        ) : (
          "Need help with step 2? See how to add a local MCP server in the documentation of your AI app."
        )}
      </p>
      {IS_DEMO && (
        <div className="mt-3 pt-3 border-top">
          <h3 className="h6">For this demo</h3>
          <p className="mb-0">
            You can also download an MCP server with the corpus inside. It is set up the same way, with no URL:
          </p>
          <DownloadButtons downloads={getDemoDownloads(id)} />
          <div className="mt-2">
            <CodeSnippet text={writeMcpConfig(`${id}-mcp`, `/path/to/${id}-mcp`, [])} />
          </div>
        </div>
      )}
    </>
  );
}

/**
 * How to explore the corpus from an AI app, with one tab per app.
 */
export function AgentGuide({ id }: { id: string }) {
  const [app, setApp] = useState(APPS[0]);
  return (
    <>
      <p>
        AI apps, such as Claude Desktop, can explore this corpus for you, with the same tools as this page. Their
        answers link back to this page, so that you can check what they saw. The corpus connects to your AI app through
        a small program, its MCP server.
      </p>
      <ul className="nav nav-tabs mb-3">
        {APPS.map((label) => (
          <li key={label} className="nav-item">
            <button
              type="button"
              className={`nav-link${label === app ? " active" : ""}`}
              aria-current={label === app ? "page" : undefined}
              onClick={() => setApp(label)}
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
      {app === "Claude Desktop" ? <ClaudeDesktopGuide id={id} /> : <ManualGuide id={id} app={app} />}
    </>
  );
}
