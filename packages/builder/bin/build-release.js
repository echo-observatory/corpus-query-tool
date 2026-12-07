#!/usr/bin/env node
// Builds a release folder from a corpus snapshot.
const { parseArgs } = require("node:util");
const { buildRelease } = require("@corpus-query-tool/builder");

const USAGE =
  "Usage: build-release [--force] [--corpus-version <version>] <snapshot zip or folder> <release folder>\n" +
  "--corpus-version is required when the snapshot has no version.";

let args;
try {
  args = parseArgs({
    options: { force: { type: "boolean" }, "corpus-version": { type: "string" } },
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

const [snapshot, out] = args.positionals;
buildRelease({ snapshot, out, force: args.values.force, corpusVersion: args.values["corpus-version"] }).then(
  () => console.log(`Release built in ${out}`),
  (error) => {
    console.error(error.message);
    process.exitCode = 1;
  },
);
