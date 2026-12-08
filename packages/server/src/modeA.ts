// The main script of the Mode A binary, a Node single executable that embeds
// its release. Not an entry point of the package: Vite bundles it alone.
import { getRawAsset, isSea } from "node:sea";
import { parseArgs } from "node:util";

import { extractRelease, getCacheFolder } from "./cache";
import { startServer } from "./index";
import { loadRelease, requireEngine } from "./release";

const USAGE = "Usage: mode-a [--public-url <url>]";

async function main(): Promise<void> {
  if (!isSea()) throw new Error("This script only runs as the Mode A binary.");

  const { values } = parseArgs({
    options: {
      // Where the same release is published, if anywhere: results then get
      // public links too.
      "public-url": { type: "string" },
    },
  });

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
  const folder = await extractRelease(files, getCacheFolder());
  const release = await loadRelease(folder, requireEngine(folder));
  await startServer({ release, publicUrl: values["public-url"] });
}

// stdout is the MCP channel: messages go to stderr.
main().catch((error: Error) => {
  // eslint-disable-next-line no-console
  console.error(`${error.message}\n${USAGE}`);
  process.exitCode = 1;
});
