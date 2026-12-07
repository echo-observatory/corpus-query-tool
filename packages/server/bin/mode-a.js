#!/usr/bin/env node
// Runs a release folder as an MCP server over STDIO (Mode A). stdout is the
// MCP channel: messages go to stderr.
const { parseArgs } = require("node:util");
const { createEngine } = require("@corpus-query-tool/engine");
const { loadRelease, startServer } = require("@corpus-query-tool/server");

const USAGE = "Usage: mode-a [--public-url <url>] <release folder>";

let args;
try {
  args = parseArgs({
    options: {
      // Where the same release is published, if anywhere: results then get
      // public links too.
      "public-url": { type: "string" },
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

// From the sources, it runs the engine of the sources, not the one of the
// release.
loadRelease(args.positionals[0], createEngine)
  .then((release) => startServer({ release, publicUrl: args.values["public-url"] }))
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
