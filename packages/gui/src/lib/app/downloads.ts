// Where the published binaries are: the latest release has the MCP server.
const RELEASES_URL = "https://github.com/echo-observatory/corpus-query-tool/releases";

// The systems binaries are built for, and their archives (see
// .github/actions/build-binary)
const PLATFORMS = [
  { label: "Windows", file: "windows-x64.zip" },
  { label: "macOS (Apple silicon)", file: "macos-arm64.tar.gz" },
  { label: "Linux", file: "linux-x64.tar.gz" },
];

export const MCP_SERVER_DOWNLOADS = PLATFORMS.map(({ label, file }) => ({
  label,
  url: `${RELEASES_URL}/latest/download/corpus-query-tool-mcp-${file}`,
}));

// The MCP servers that embed the demo corpus, in the "preview" pre-release,
// named after the corpus id
export function getDemoDownloads(id: string) {
  return PLATFORMS.map(({ label, file }) => ({
    label,
    url: `${RELEASES_URL}/download/preview/${id}-mcp-${file}`,
  }));
}

// The MCP bundle of the MCP server, for Claude Desktop, on every system
export const MCP_SERVER_BUNDLE = `${RELEASES_URL}/latest/download/corpus-query-tool-mcp.mcpb`;

// The MCP bundle that embeds the demo corpus
export function getDemoBundle(id: string): string {
  return `${RELEASES_URL}/download/preview/${id}-mcp.mcpb`;
}

// How to add a local MCP server, in AI apps that do not take MCP bundles
export const MCP_GUIDES: Record<string, string> = {
  "LM Studio": "https://lmstudio.ai/docs/app/mcp",
  Jan: "https://jan.ai/docs/desktop/mcp",
};
