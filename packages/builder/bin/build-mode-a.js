#!/usr/bin/env node
// Builds the Mode A binary of a release, for the OS this runs on, or its MCP
// bundle, for every OS, if the output ends with ".mcpb".
const { dirname, join } = require("node:path");
const { buildModeA, buildModeABundle } = require("@corpus-query-tool/builder");

const USAGE = "Usage: build-mode-a <release folder> <binary | bundle.mcpb>";

const args = process.argv.slice(2);
if (args.length !== 2) {
  console.error(USAGE);
  process.exit(1);
}

// The main script, built by "npm run build-server"
const main = join(dirname(require.resolve("@corpus-query-tool/server/package.json")), "build", "modeA.cjs");

const [release, output] = args;
const isBundle = output.endsWith(".mcpb");
(isBundle ? buildModeABundle : buildModeA)({ release, main, output }).then(
  () => console.log(`Mode A ${isBundle ? "bundle" : "binary"} built: ${output}`),
  (error) => {
    console.error(error.message);
    process.exitCode = 1;
  },
);
