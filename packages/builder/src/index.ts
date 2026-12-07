import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { fieldsOf, readDescriptor } from "./descriptor";
import { writeManifest } from "./manifest";
import { writeMap } from "./map";
import { openSnapshot } from "./snapshot";
import { columnsOf, convertTable, describeColumns } from "./tables";

export interface BuildOptions {
  // Corpus snapshot, as a zip or a folder.
  snapshot: string;
  // Output folder for the release.
  out: string;
  // Replaces the output folder if it is not empty.
  force?: boolean;
  // The version of the corpus, if the snapshot has none.
  corpusVersion?: string;
}

// Standard fields of the snapshot format 1.x, and their release names (see
// specs/release.md). Provenance fields map to null: agents never see them.
const CLAIM_FIELDS = {
  id: "id",
  actor_id: "actor",
  text: "text",
  start_date: "from",
  end_date: "to",
  inferred_at: null,
  inference_tool: null,
  inference_version: null,
};
const ACTOR_FIELDS = {
  id: "id",
  canonical_name: "name",
  kind: "kind",
};

/**
 * Refuses an output folder with old files, unless forced: a release is never
 * modified once built.
 */
async function checkOutput(out: string, force: boolean): Promise<void> {
  const entries = await readdir(out).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  if (entries.length > 0 && !force) {
    throw new Error(`The release folder "${out}" is not empty. Use --force to replace it.`);
  }
}

// Writes the release files into the given folder.
// TODO: engine.js and GUI files
async function writeRelease(path: string, folder: string, corpusVersion?: string): Promise<void> {
  const snapshot = await openSnapshot(path);
  const descriptor = await readDescriptor(snapshot);

  const version = descriptor.version ?? corpusVersion;
  if (version === undefined) {
    throw new Error("The snapshot has no version: give one with --corpus-version.");
  }

  const claimFields = fieldsOf(descriptor, "inferred_claims");
  const actorFields = fieldsOf(descriptor, "inferred_actors");
  const claimColumns = columnsOf(claimFields, CLAIM_FIELDS);
  const actorColumns = columnsOf(actorFields, ACTOR_FIELDS);

  const corpus = {
    name: descriptor.name,
    title: descriptor.title ?? descriptor.name,
    method: descriptor.snapshot.claim_inference?.description ?? null,
    fields: {
      claims: describeColumns(claimFields, claimColumns),
      actors: describeColumns(actorFields, actorColumns),
    },
  };

  const data = join(folder, "data");
  await mkdir(data);
  await writeFile(join(data, "corpus.json"), JSON.stringify(corpus, null, 2) + "\n");
  await convertTable(snapshot, "data/inferred_actors.csv", join(data, "actors.csv"), actorColumns);
  await convertTable(snapshot, "data/inferred_claims.csv", join(data, "claims.csv"), claimColumns);
  await writeMap(snapshot, data);

  // Last: it lists all the other files.
  await writeManifest(folder, { id: descriptor.name, name: corpus.title, version });
}

/**
 * Builds the release in a temporary folder next to the output folder, then
 * renames it: a failed build leaves the old release as it was, and programs
 * watching the output folder never see a partial release.
 */
export async function buildRelease({ snapshot: path, out, force = false, corpusVersion }: BuildOptions): Promise<void> {
  await checkOutput(out, force);

  // Not mkdtemp: it gives the folder mode 700, which the release would keep.
  const temp = `${out}.tmp`;
  await rm(temp, { recursive: true, force: true });
  await mkdir(temp, { recursive: true });
  try {
    await writeRelease(path, temp, corpusVersion);
  } catch (error) {
    await rm(temp, { recursive: true });
    throw error;
  }

  await rm(out, { recursive: true, force: true });
  await rename(temp, out);
}
