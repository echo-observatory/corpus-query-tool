#!/usr/bin/env node
// Builds a release folder from a corpus snapshot.
const { parseArgs } = require("node:util");
const { buildRelease } = require("@corpus-query-tool/builder");

const USAGE = "Usage: build-release [--force] <snapshot zip or folder> <release folder>";

let args;
try {
  args = parseArgs({ options: { force: { type: "boolean" } }, allowPositionals: true });
} catch (error) {
  console.error(`${error.message}\n${USAGE}`);
  process.exit(1);
}
if (args.positionals.length !== 2) {
  console.error(USAGE);
  process.exit(1);
}

const [snapshot, out] = args.positionals;
buildRelease({ snapshot, out, force: args.values.force }).then(
  () => console.log(`Release built in ${out}`),
  (error) => {
    console.error(error.message);
    process.exitCode = 1;
  },
);
