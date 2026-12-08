// The main script of the Mode B binary, a Node single executable that serves
// a corpus published at a public URL. Not an entry point of the package: Vite
// bundles it alone.
import { getAsset, getAssetKeys, isSea } from "node:sea";
import { parseArgs } from "node:util";

import { getCacheFolder } from "./cache";
import { folderUrl, getPinnedRelease } from "./download";
import { startServer } from "./index";
import { loadRelease, requireEngine } from "./release";

const USAGE = "Usage: mode-b <public URL> [--reset]";

// The asset that lists the sites this binary may download releases from: URL
// prefixes, each ending with "/", as the builder writes them. Without it, any
// site is allowed.
const ALLOWED_SITES = "allowed-sites.json";

async function main(): Promise<void> {
  if (!isSea()) throw new Error("This script only runs as the Mode B binary.");

  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      // Forgets the release pinned to the URL, and downloads the one it serves.
      reset: { type: "boolean", default: false },
    },
  });
  if (positionals.length !== 1) throw new Error("Give the public URL of one corpus.");
  if (!URL.canParse(positionals[0])) throw new Error(`"${positionals[0]}" is not a URL.`);
  const url = folderUrl(new URL(positionals[0]).href);

  // The binary runs code that it downloads (engine.js): only from known sites.
  if (getAssetKeys().includes(ALLOWED_SITES)) {
    const sites = JSON.parse(getAsset(ALLOWED_SITES, "utf8")) as string[];
    if (!sites.some((site) => url.startsWith(site))) {
      throw new Error(`This binary only serves corpora published under: ${sites.join(", ")}. Not ${url}.`);
    }
  }

  const folder = await getPinnedRelease(url, getCacheFolder(), values.reset);
  const release = await loadRelease(folder, requireEngine(folder));
  await startServer({ release, publicUrl: url });
}

// stdout is the MCP channel: messages go to stderr.
main().catch((error: Error) => {
  // eslint-disable-next-line no-console
  console.error(`${error.message}\n${USAGE}`);
  process.exitCode = 1;
});
