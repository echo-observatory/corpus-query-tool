import { createHash } from "node:crypto";
import { mkdir, open, readFile, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, normalize } from "node:path";

import { MANIFEST_PATH, type Manifest, getReleaseHash } from "@corpus-query-tool/engine-api";

// The files of a release, from where they come: embedded in a binary, or
// downloaded. Each one is read as a stream, as it comes.
export interface ReleaseFiles {
  open(path: string): Promise<ReadableStream<Uint8Array>>;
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

// Writes a stream into a file, and returns its sha256.
async function writeStream(stream: ReadableStream<Uint8Array>, file: string): Promise<string> {
  const hash = createHash("sha256");
  await mkdir(dirname(file), { recursive: true });
  const handle = await open(file, "w");
  try {
    for await (const chunk of stream) {
      hash.update(chunk);
      await handle.write(chunk);
    }
  } finally {
    await handle.close();
  }
  return hash.digest("hex");
}

// Reads the manifest of a release, and checks its hash: it names the folder
// of the release in the cache.
async function readManifest(files: ReleaseFiles): Promise<Manifest> {
  const manifest = (await new Response(await files.open(MANIFEST_PATH)).json()) as Manifest;
  if ((await getReleaseHash(manifest.files)) !== manifest.release_hash) {
    throw new Error("The manifest of the release is corrupted: its release hash does not match its files.");
  }
  for (const { path } of manifest.files) {
    if (isAbsolute(path) || normalize(path).startsWith("..")) {
      throw new Error(`The release has a file out of its folder: "${path}".`);
    }
  }
  return manifest;
}

/**
 * Writes the files of a release into the cache, once: a release never changes,
 * so it is kept under its hash. Each file is checked against the manifest as it
 * is written. Returns the folder of the release.
 */
export async function extractRelease(files: ReleaseFiles, cache: string): Promise<string> {
  const manifest = await readManifest(files);
  const folder = join(cache, "releases", manifest.release_hash);
  if (await hasManifest(folder)) return folder;

  // Written in a temporary folder, then renamed: a release in the cache is
  // always complete and checked.
  const temp = `${folder}.tmp-${process.pid}`;
  await rm(temp, { recursive: true, force: true });
  try {
    for (const { path, checksum } of manifest.files) {
      if ((await writeStream(await files.open(path), join(temp, path))) !== checksum) {
        throw new Error(`The file "${path}" of the release is corrupted: its checksum does not match the manifest.`);
      }
    }
    // Last: a folder with a manifest is a complete release.
    await writeStream(await files.open(MANIFEST_PATH), join(temp, MANIFEST_PATH));
  } catch (error) {
    await rm(temp, { recursive: true, force: true });
    throw error;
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
