import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, normalize } from "node:path";

import { MANIFEST_PATH, type Manifest } from "@corpus-query-tool/engine-api";

// The files of a release, as a binary embeds them
export interface ReleaseFiles {
  paths: string[];
  read(path: string): Uint8Array;
}

/**
 * Where releases are cached, as each OS expects it.
 */
export function getCacheFolder(): string {
  const home = homedir();
  if (process.platform === "win32") {
    return join(process.env.LOCALAPPDATA ?? join(home, "AppData", "Local"), "corpus-query-tool");
  }
  if (process.platform === "darwin") return join(home, "Library", "Caches", "corpus-query-tool");
  return join(process.env.XDG_CACHE_HOME ?? join(home, ".cache"), "corpus-query-tool");
}

async function hasManifest(folder: string): Promise<boolean> {
  return readFile(join(folder, MANIFEST_PATH)).then(
    () => true,
    () => false,
  );
}

/**
 * Writes the files of a release into the cache, once: a release never changes,
 * so it is kept under its hash. Returns its folder.
 */
export async function extractRelease(files: ReleaseFiles, cache: string): Promise<string> {
  const manifest: Manifest = JSON.parse(new TextDecoder().decode(files.read(MANIFEST_PATH)));
  const folder = join(cache, "releases", manifest.release_hash);
  if (await hasManifest(folder)) return folder;

  // Written in a temporary folder, then renamed: a release in the cache is
  // always complete.
  const temp = `${folder}.tmp-${process.pid}`;
  await rm(temp, { recursive: true, force: true });
  for (const path of files.paths) {
    if (isAbsolute(path) || normalize(path).startsWith("..")) {
      throw new Error(`The release has a file out of its folder: "${path}".`);
    }
    await mkdir(dirname(join(temp, path)), { recursive: true });
    await writeFile(join(temp, path), files.read(path));
  }

  try {
    await rename(temp, folder);
  } catch (error) {
    // Another process cached it meanwhile.
    await rm(temp, { recursive: true, force: true });
    if (!(await hasManifest(folder))) throw error;
  }
  return folder;
}
