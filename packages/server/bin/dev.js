#!/usr/bin/env node
// Serves a release folder as an MCP server over HTTP, for development.
const { parseArgs } = require("node:util");
const { createEngine } = require("@corpus-query-tool/engine");
const { loadRelease } = require("@corpus-query-tool/server");
const { startDevServer } = require("@corpus-query-tool/server/dev");

const USAGE = "Usage: dev [--port <port>] [--gui-url <url>] <release folder>";

let args;
try {
  args = parseArgs({
    options: {
      port: { type: "string", default: "7300" },
      // Without it, results have no links.
      "gui-url": { type: "string" },
    },
    allowPositionals: true,
  });
} catch (error) {
  console.error(`${error.message}\n${USAGE}`);
  process.exit(1);
}
if (args.positionals.length !== 1) {
  console.error(USAGE);
  process.exit(1);
}

const port = Number(args.values.port);
loadRelease(args.positionals[0], createEngine)
  .then((release) => startDevServer({ release, port, guiUrl: args.values["gui-url"] }))
  .then(() => console.log(`MCP server: http://127.0.0.1:${port}/mcp`))
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
