import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { fieldsOf, readDescriptor } from "./descriptor";
import { openSnapshot } from "./snapshot";
import { columnsOf, convertTable, describeColumns } from "./tables";

export interface BuildOptions {
  // Corpus snapshot, as a zip or a folder.
  snapshot: string;
  // Output folder for the release.
  out: string;
  // Replaces the output folder if it is not empty.
  force?: boolean;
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
// claim_map is not a standard table: only its known columns are kept.
const MAP_COLUMNS = {
  claim_id: "id",
  x: "x",
  y: "y",
  radius: "radius",
  cluster: "cluster",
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
// TODO: engine.js, GUI files and manifest
async function writeRelease(path: string, folder: string): Promise<void> {
  const snapshot = await openSnapshot(path);
  const descriptor = await readDescriptor(snapshot);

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
  await convertTable(snapshot, "data/claim_map.csv", join(data, "map.csv"), MAP_COLUMNS);
}

/**
 * Builds the release in a temporary folder next to the output folder, then
 * renames it: a failed build leaves the old release as it was, and programs
 * watching the output folder never see a partial release.
 */
export async function buildRelease({ snapshot: path, out, force = false }: BuildOptions): Promise<void> {
  await checkOutput(out, force);

  // Not mkdtemp: it gives the folder mode 700, which the release would keep.
  const temp = `${out}.tmp`;
  await rm(temp, { recursive: true, force: true });
  await mkdir(temp, { recursive: true });
  try {
    await writeRelease(path, temp);
  } catch (error) {
    await rm(temp, { recursive: true });
    throw error;
  }

  await rm(out, { recursive: true, force: true });
  await rename(temp, out);
}
