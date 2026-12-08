#!/usr/bin/env node
// Builds the Mode A binary of a release, for the OS this runs on.
const { dirname, join } = require("node:path");
const { buildModeA } = require("@corpus-query-tool/builder");

const USAGE = "Usage: build-mode-a <release folder> <binary>";

const args = process.argv.slice(2);
if (args.length !== 2) {
  console.error(USAGE);
  process.exit(1);
}

// The main script of the binary, built by "npm run build-server"
const main = join(dirname(require.resolve("@corpus-query-tool/server/package.json")), "build", "mode-a.cjs");

const [release, output] = args;
buildModeA({ release, main, output }).then(
  () => console.log(`Mode A binary built: ${output}`),
  (error) => {
    console.error(error.message);
    process.exitCode = 1;
  },
);
