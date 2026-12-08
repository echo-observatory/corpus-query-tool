#!/usr/bin/env node
// Builds the Mode B binary, for the OS this runs on, or its MCP bundle, for
// every OS, if the output ends with ".mcpb".
const { dirname, join } = require("node:path");
const { parseArgs } = require("node:util");
const { buildModeB, buildModeBBundle } = require("@corpus-query-tool/builder");

const USAGE = "Usage: build-mode-b [--allowed-site <url>]... <binary | bundle.mcpb>";

let args;
try {
  args = parseArgs({ allowPositionals: true, options: { "allowed-site": { type: "string", multiple: true } } });
} catch (error) {
  console.error(`${error.message}\n${USAGE}`);
  process.exit(1);
}
if (args.positionals.length !== 1) {
  console.error(USAGE);
  process.exit(1);
}

// The main script, built by "npm run build-server"
const main = join(dirname(require.resolve("@corpus-query-tool/server/package.json")), "build", "modeB.cjs");

const [output] = args.positionals;
const allowedSites = args.values["allowed-site"] ?? [];
const isBundle = output.endsWith(".mcpb");
(isBundle ? buildModeBBundle : buildModeB)({ allowedSites, main, output }).then(
  () => console.log(`Mode B ${isBundle ? "bundle" : "binary"} built: ${output}`),
  (error) => {
    console.error(error.message);
    process.exitCode = 1;
  },
);
