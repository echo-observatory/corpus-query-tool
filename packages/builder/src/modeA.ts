import { execFile } from "node:child_process";
import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { MANIFEST_PATH, type Manifest } from "@corpus-query-tool/engine-api";

export interface ModeAOptions {
  // The release folder to embed
  release: string;
  // The main script of the binary, built by "npm run build-server"
  main: string;
  // Where to write the binary. On Windows, it ends with ".exe".
  output: string;
}

/**
 * The configuration of `node --build-sea`: the main script, and the files of
 * the release as assets, keyed by their path. Only the files of the manifest
 * are embedded.
 */
export async function getSeaConfig({ release, main, output }: ModeAOptions): Promise<Record<string, unknown>> {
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
 * Builds the Mode A binary of a release, for the OS this runs on: a copy of
 * this Node, with the main script and the release embedded.
 */
export async function buildModeA(options: ModeAOptions): Promise<void> {
  await stat(options.main).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    throw new Error(`There is no main script at "${options.main}". Build it with "npm run build-server".`);
  });

  const config = join(await mkdtemp(join(tmpdir(), "sea-")), "sea-config.json");
  await writeFile(config, JSON.stringify(await getSeaConfig(options), null, 2));
  await promisify(execFile)(process.execPath, ["--build-sea", config]);

  // macOS only runs signed binaries. An ad-hoc signature is enough to run it
  // on this computer.
  if (process.platform === "darwin") {
    await promisify(execFile)("codesign", ["--sign", "-", options.output]);
  }
}
