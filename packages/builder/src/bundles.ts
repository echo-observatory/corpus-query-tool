import { zipSync } from "fflate";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { MANIFEST_PATH, type Manifest } from "@corpus-query-tool/engine-api";
import { version } from "@corpus-query-tool/server/package.json";

import { checkMain, getAllowedSites } from "./binaries";

// MCP bundles (.mcpb): zips that AI apps such as Claude Desktop install in one
// click. Their main script runs on the Node of the app, so one bundle runs on
// every OS. Spec: https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md

export interface ModeABundleOptions {
  // The release folder to put in the bundle
  release: string;
  // The main script, built by "npm run build-server"
  main: string;
  // Where to write the bundle, ending with ".mcpb"
  output: string;
}

export interface ModeBBundleOptions {
  // The sites Mode B may download releases from, as URL prefixes. If empty,
  // any site is allowed.
  allowedSites: string[];
  // The main script, built by "npm run build-server"
  main: string;
  // Where to write the bundle, ending with ".mcpb"
  output: string;
}

// The main script in the bundle. The Mode A and Mode B main scripts look for
// their files next to it.
const MAIN = "server/main.cjs";
const RELEASE = "server/release";
const ALLOWED_SITES = "server/allowed-sites.json";

// The files of a bundle, keyed by their path in it
type BundleFiles = Record<string, Uint8Array>;

function jsonOf(value: unknown): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(value, null, 2));
}

// What the manifests of both bundles share. The version is the one of the
// server package, which holds the main scripts. Node 22.12 is the first to
// require() an ES module (engine.js) without a flag.
function getBundleManifest(name: string, args: string[]) {
  return {
    manifest_version: "0.3",
    name,
    version,
    author: { name: "ECHO Lab", url: "https://echolab-dtu.github.io/" },
    repository: { type: "git", url: "https://github.com/echo-observatory/corpus-query-tool" },
    server: {
      type: "node",
      entry_point: MAIN,
      mcp_config: { command: "node", args: [`\${__dirname}/${MAIN}`, ...args] },
    },
    compatibility: { platforms: ["darwin", "win32", "linux"], runtimes: { node: ">=22.12.0" } },
  };
}

/**
 * The files of the Mode A bundle of a release: the manifest, the main script,
 * and the release. Only the files of the release manifest are put in.
 */
export async function getModeABundle({ release, main }: Omit<ModeABundleOptions, "output">): Promise<BundleFiles> {
  const manifest: Manifest = JSON.parse(await readFile(join(release, MANIFEST_PATH), "utf8"));
  const { id, name } = manifest.corpus;
  const files: BundleFiles = {
    "manifest.json": jsonOf({
      ...getBundleManifest(id, []),
      display_name: name,
      description: `Explore the corpus "${name}": its claims, its actors and its map.`,
    }),
    [MAIN]: await readFile(main),
  };
  for (const path of [MANIFEST_PATH, ...manifest.files.map(({ path }) => path)]) {
    files[`${RELEASE}/${path}`] = await readFile(join(release, path));
  }
  return files;
}

/**
 * The files of the Mode B bundle: the manifest, which asks the user for the
 * URL of a corpus, the main script, and the allowed sites if any.
 */
export async function getModeBBundle({ allowedSites, main }: Omit<ModeBBundleOptions, "output">): Promise<BundleFiles> {
  const files: BundleFiles = {
    "manifest.json": jsonOf({
      ...getBundleManifest("corpus-query-tool", ["${user_config.url}"]),
      display_name: "Corpus Query Tool",
      description: "Explore a corpus of claims published online, from the URL of its page.",
      user_config: {
        url: {
          type: "string",
          title: "Corpus URL",
          description: "The URL of the corpus page, as the page shows it.",
          required: true,
        },
      },
    }),
    [MAIN]: await readFile(main),
  };
  if (allowedSites.length > 0) files[ALLOWED_SITES] = jsonOf(getAllowedSites(allowedSites));
  return files;
}

/**
 * Builds the Mode A bundle of a release.
 */
export async function buildModeABundle({ output, ...options }: ModeABundleOptions): Promise<void> {
  await checkMain(options.main);
  await writeFile(output, zipSync(await getModeABundle(options)));
}

/**
 * Builds the Mode B bundle.
 */
export async function buildModeBBundle({ output, ...options }: ModeBBundleOptions): Promise<void> {
  await checkMain(options.main);
  await writeFile(output, zipSync(await getModeBBundle(options)));
}
