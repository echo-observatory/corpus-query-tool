#!/usr/bin/env node
// Builds the Mode B binary, for the OS this runs on.
const { dirname, join } = require("node:path");
const { parseArgs } = require("node:util");
const { buildModeB } = require("@corpus-query-tool/builder");

const USAGE = "Usage: build-mode-b [--allowed-site <url>]... <binary>";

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

// The main script of the binary, built by "npm run build-server"
const main = join(dirname(require.resolve("@corpus-query-tool/server/package.json")), "build", "modeB.cjs");

const [output] = args.positionals;
const allowedSites = args.values["allowed-site"] ?? [];
buildModeB({ allowedSites, main, output }).then(
  () => console.log(`Mode B binary built: ${output}`),
  (error) => {
    console.error(error.message);
    process.exitCode = 1;
  },
);
