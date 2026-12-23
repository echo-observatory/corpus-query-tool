#!/usr/bin/env node
// Builds a release folder from a corpus snapshot.
const { dirname, join } = require("node:path");
const { parseArgs } = require("node:util");
const { buildRelease } = require("@corpus-query-tool/builder");

const USAGE =
  "Usage: build-release [--force] [--corpus-version <version>] [--all-fields] <snapshot zip or folder> <release folder>\n" +
  "--corpus-version: when the snapshot has no version; else the snapshot's creation and last revision.\n" +
  "--all-fields: also keeps the fields there to retrace the method.";

let args;
try {
  args = parseArgs({
    options: { force: { type: "boolean" }, "corpus-version": { type: "string" }, "all-fields": { type: "boolean" } },
    allowPositionals: true,
  });
} catch (error) {
  console.error(`${error.message}\n${USAGE}`);
  process.exit(1);
}
if (args.positionals.length !== 2) {
  console.error(USAGE);
  process.exit(1);
}

// The engine bundle and the GUI of this repo, built by "npm run build-engine"
// and "npm run build-gui"
const engine = join(dirname(require.resolve("@corpus-query-tool/engine/package.json")), "build", "engine.js");
const gui = join(dirname(require.resolve("@corpus-query-tool/gui/package.json")), "build");

const [snapshot, out] = args.positionals;
buildRelease({
  snapshot,
  out,
  engine,
  gui,
  force: args.values.force,
  corpusVersion: args.values["corpus-version"],
  allFields: args.values["all-fields"],
  log: (message) => console.warn(message),
}).then(
  () => console.log(`Release built in ${out}`),
  (error) => {
    console.error(error.message);
    process.exitCode = 1;
  },
);
