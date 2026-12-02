#!/usr/bin/env node
// Runs a release folder as an MCP server over STDIO (Mode A). stdout is the
// MCP channel: messages go to stderr.
const { loadRelease, startServer } = require("@corpus-query-tool/server");

const args = process.argv.slice(2);
if (args.length !== 1) {
  console.error("Usage: mode-a <release folder>");
  process.exit(1);
}

loadRelease(args[0])
  .then((release) => startServer({ release }))
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
