// Where the published binaries are: the latest release has the MCP server.
const RELEASES_URL = "https://github.com/echo-observatory/corpus-query-tool/releases";

// The systems binaries are built for
const PLATFORMS = [{ label: "Linux x64", suffix: "linux-x64" }];

export const MCP_SERVER_DOWNLOADS = PLATFORMS.map(({ label, suffix }) => ({
  label,
  url: `${RELEASES_URL}/latest/download/corpus-query-tool-mcp-${suffix}.tar.gz`,
}));

// The MCP servers that embed the demo corpus, in the "preview" pre-release,
// named after the corpus id
export function getDemoDownloads(id: string) {
  return PLATFORMS.map(({ label, suffix }) => ({
    label,
    url: `${RELEASES_URL}/download/preview/${id}-mcp-${suffix}.tar.gz`,
  }));
}

// How to add a local MCP server, in common AI apps
export const MCP_GUIDES = [
  { label: "Claude Desktop", url: "https://modelcontextprotocol.io/docs/develop/connect-local-servers" },
  { label: "LM Studio", url: "https://lmstudio.ai/docs/app/mcp" },
  { label: "Jan", url: "https://jan.ai/docs/desktop/mcp" },
];
