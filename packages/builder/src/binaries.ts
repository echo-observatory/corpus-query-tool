import { execFile } from "node:child_process";
import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { MANIFEST_PATH, type Manifest } from "@corpus-query-tool/engine-api";

// The configuration of `node --build-sea`
interface SeaConfig {
  main: string;
  output: string;
  disableExperimentalSEAWarning: true;
  assets: Record<string, string>;
}

export interface ModeAOptions {
  // The release folder to embed
  release: string;
  // The main script of the binary, built by "npm run build-server"
  main: string;
  // Where to write the binary. On Windows, it ends with ".exe".
  output: string;
}

export interface ModeBOptions {
  // The sites the binary may download releases from, as URL prefixes. If
  // empty, any site is allowed.
  allowedSites: string[];
  // The main script of the binary, built by "npm run build-server"
  main: string;
  // Where to write the binary. On Windows, it ends with ".exe".
  output: string;
}

// The asset that lists the allowed sites, as the Mode B main script reads it
const ALLOWED_SITES = "allowed-sites.json";

/**
 * The configuration of the Mode A binary: the main script, and the files of
 * the release as assets, keyed by their path. Only the files of the manifest
 * are embedded.
 */
export async function getModeAConfig({ release, main, output }: ModeAOptions): Promise<SeaConfig> {
  const manifest: Manifest = JSON.parse(await readFile(join(release, MANIFEST_PATH), "utf8"));
  const paths = [MANIFEST_PATH, ...manifest.files.map(({ path }) => path)];
  return {
    main,
    output,
    disableExperimentalSEAWarning: true,
    assets: Object.fromEntries(paths.map((path) => [path, join(release, path)])),
  };
}

/**
 * The allowed sites of a Mode B binary, as it compares them to public URLs:
 * normalized, and ending with "/", so that "https://a.io/x/" does not allow
 * "https://a.io/x-other/".
 */
export function getAllowedSites(sites: string[]): string[] {
  return sites.map((site) => {
    if (!URL.canParse(site)) throw new Error(`The allowed site "${site}" is not a URL.`);
    const { href } = new URL(site);
    return href.endsWith("/") ? href : `${href}/`;
  });
}

// Checks the main script first: it is the build step most often forgotten.
export async function checkMain(main: string): Promise<void> {
  await stat(main).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    throw new Error(`There is no main script at "${main}". Build it with "npm run build-server".`);
  });
}

// Builds a binary for the OS this runs on: a copy of this Node, with the main
// script and the assets embedded.
async function buildBinary(config: SeaConfig, folder: string): Promise<void> {
  const file = join(folder, "sea-config.json");
  await writeFile(file, JSON.stringify(config, null, 2));
  await promisify(execFile)(process.execPath, ["--build-sea", file]);

  // macOS only runs signed binaries. An ad-hoc signature is enough to run it
  // on this computer.
  if (process.platform === "darwin") {
    await promisify(execFile)("codesign", ["--sign", "-", config.output]);
  }
}

/**
 * Builds the Mode A binary of a release, for the OS this runs on.
 */
export async function buildModeA(options: ModeAOptions): Promise<void> {
  await checkMain(options.main);
  await buildBinary(await getModeAConfig(options), await mkdtemp(join(tmpdir(), "sea-")));
}

/**
 * Builds the Mode B binary, for the OS this runs on.
 */
export async function buildModeB({ allowedSites, main, output }: ModeBOptions): Promise<void> {
  await checkMain(main);
  const folder = await mkdtemp(join(tmpdir(), "sea-"));
  const assets: Record<string, string> = {};
  if (allowedSites.length > 0) {
    assets[ALLOWED_SITES] = join(folder, ALLOWED_SITES);
    await writeFile(assets[ALLOWED_SITES], JSON.stringify(getAllowedSites(allowedSites)));
  }
  await buildBinary({ main, output, disableExperimentalSEAWarning: true, assets }, folder);
}
