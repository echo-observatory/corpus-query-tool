import { unzipSync } from "fflate";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";

// The only snapshot files the builder may read: a snapshot also holds
// restricted files. This is an allow-list (see the README, Inputs).
const SNAPSHOT_FILES = [
  "datapackage.json",
  "data/inferred_claims.csv",
  "data/inferred_actors.csv",
  "data/claim_map.csv",
] as const;

export type SnapshotFile = (typeof SNAPSHOT_FILES)[number];

export interface Snapshot {
  readFile(path: SnapshotFile): ReadableStream<Uint8Array>;
}

/**
 * Opens a corpus snapshot, as a zip or a folder.
 */
export async function openSnapshot(path: string): Promise<Snapshot> {
  if ((await stat(path)).isDirectory()) {
    return {
      readFile: (file) => Readable.toWeb(createReadStream(join(path, file))) as ReadableStream<Uint8Array>,
    };
  }

  const allowed: readonly string[] = SNAPSHOT_FILES;
  const files = unzipSync(await readFile(path), {
    filter: (file) => allowed.includes(file.name),
  });
  return {
    readFile: (file) => {
      const bytes = files[file];
      if (!bytes) throw new Error(`The snapshot has no "${file}" file.`);
      return new Blob([bytes]).stream();
    },
  };
}
