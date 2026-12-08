// The main script of Mode A, in two forms. Not an entry point of the package:
// Vite bundles it alone.
// - The binary, a Node single executable that embeds its release.
// - An MCP bundle (.mcpb), run by the Node of the AI app, with its release in
//   a folder next to it.
import { join } from "node:path";
import { getRawAsset, isSea } from "node:sea";
import { parseArgs } from "node:util";

import { extractRelease, getCacheFolder } from "./cache";
import { startServer } from "./index";
import { loadRelease, requireEngine } from "./release";

const USAGE = "Usage: mode-a [--public-url <url>]";

// The release folder, in the bundle
const BUNDLE_RELEASE = "release";

// The release folder: in the bundle, or else in the cache, where the binary
// writes its embedded files.
async function getReleaseFolder(): Promise<string> {
  if (!isSea()) return join(__dirname, BUNDLE_RELEASE);

  // Its embedded files are the release, keyed by their path. They are
  // already in memory: each one is a stream of one chunk.
  const files = {
    open: async (path: string) =>
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array(getRawAsset(path)));
          controller.close();
        },
      }),
  };
  return extractRelease(files, getCacheFolder());
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    // Explicit: the AI app may run this script in a host process of its own.
    args: process.argv.slice(2),
    options: {
      // Where the same release is published, if anywhere: results then get
      // public links too.
      "public-url": { type: "string" },
    },
  });

  const folder = await getReleaseFolder();
  // The engine is loaded once the manifest is read: a folder that is not a
  // release then says so.
  const release = await loadRelease(folder, (host) => requireEngine(folder)(host));
  await startServer({ release, publicUrl: values["public-url"] });
}

// stdout is the MCP channel: messages go to stderr.
main().catch((error: Error) => {
  // eslint-disable-next-line no-console
  console.error(`${error.message}\n${USAGE}`);
  process.exitCode = 1;
});
