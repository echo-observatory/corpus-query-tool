import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

import { MANIFEST_PATH, type Manifest, getReleaseHash } from "@corpus-query-tool/engine-api";
import { version as engineApiVersion } from "@corpus-query-tool/engine-api/package.json";

// The sha256 of a file, read as a stream: data files can be large.
async function checksumOf(file: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

/**
 * Writes the manifest of the release in the folder: it lists all the files
 * that are already there, with their checksums.
 */
export async function writeManifest(folder: string, corpus: Manifest["corpus"]): Promise<void> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files: Manifest["files"] = [];
  for (const entry of entries.filter((entry) => entry.isFile())) {
    const file = join(entry.parentPath, entry.name);
    // Paths are the same on all systems.
    files.push({ path: relative(folder, file).split(sep).join("/"), checksum: await checksumOf(file) });
  }
  files.sort((a, b) => (a.path < b.path ? -1 : 1));

  const manifest: Manifest = {
    engine_api_version: engineApiVersion,
    corpus,
    files,
    release_hash: await getReleaseHash(files),
  };
  await writeFile(join(folder, MANIFEST_PATH), JSON.stringify(manifest, null, 2) + "\n");
}
