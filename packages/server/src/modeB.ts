// The main script of Mode B, which serves a corpus published at a public URL,
// in two forms. Not an entry point of the package: Vite bundles it alone.
// - The binary, a Node single executable.
// - An MCP bundle (.mcpb), run by the Node of the AI app.
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { getAsset, getAssetKeys, isSea } from "node:sea";
import { parseArgs } from "node:util";

import { getCacheFolder } from "./cache";
import { folderUrl, getPinnedRelease } from "./download";
import { startServer } from "./index";
import { loadRelease, requireEngine } from "./release";

const USAGE = "Usage: mode-b <public URL> [--reset]";

// The file that lists the sites Mode B may download releases from: URL
// prefixes, each ending with "/", as the builder writes them. An asset of the
// binary, or a file next to this script in the bundle. Without it, any site is
// allowed.
const ALLOWED_SITES = "allowed-sites.json";

function getAllowedSites(): string[] | null {
  if (isSea()) {
    return getAssetKeys().includes(ALLOWED_SITES) ? JSON.parse(getAsset(ALLOWED_SITES, "utf8")) : null;
  }
  const file = join(__dirname, ALLOWED_SITES);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    // Explicit: the AI app may run this script in a host process of its own.
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      // Forgets the release pinned to the URL, and downloads the one it serves.
      reset: { type: "boolean", default: false },
    },
  });
  if (positionals.length !== 1) throw new Error("Give the public URL of one corpus.");
  if (!URL.canParse(positionals[0])) throw new Error(`"${positionals[0]}" is not a URL.`);
  const url = folderUrl(new URL(positionals[0]).href);

  // Mode B runs code that it downloads (engine.js): only from known sites.
  const sites = getAllowedSites();
  if (sites !== null && !sites.some((site) => url.startsWith(site))) {
    throw new Error(`This server only serves corpora published under: ${sites.join(", ")}. Not ${url}.`);
  }

  const cache = getCacheFolder();
  const folder = await getPinnedRelease(url, cache, values.reset);
  const release = await loadRelease(folder, requireEngine(folder));
  // The folder of a release in the cache is named after its hash.
  const pin = async () => basename(await getPinnedRelease(url, cache, true));
  await startServer({ release, publicUrl: url, pin });
}

// stdout is the MCP channel: messages go to stderr.
main().catch((error: Error) => {
  // eslint-disable-next-line no-console
  console.error(`${error.message}\n${USAGE}`);
  process.exitCode = 1;
});
