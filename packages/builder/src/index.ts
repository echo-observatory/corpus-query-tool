import { copyFile, cp, mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { fieldsOf, readDescriptor } from "./descriptor";
import { writeManifest } from "./manifest";
import { writeMap } from "./map";
import { openSnapshot } from "./snapshot";
import { columnsOf, convertTable, describeColumns } from "./tables";

export {
  type ModeAOptions,
  type ModeBOptions,
  buildModeA,
  buildModeB,
  getAllowedSites,
  getModeAConfig,
} from "./binaries";
export { type ModeABundleOptions, type ModeBBundleOptions, buildModeABundle, buildModeBBundle } from "./bundles";

export interface BuildOptions {
  // Corpus snapshot, as a zip or a folder.
  snapshot: string;
  // Output folder for the release.
  out: string;
  // The engine bundle, engine.js, built by "npm run build-engine".
  engine: string;
  // The folder of the GUI files, built by "npm run build-gui".
  gui: string;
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

// Copies the engine bundle into the release.
async function copyEngine(engine: string, folder: string): Promise<void> {
  await copyFile(engine, join(folder, "engine.js")).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    throw new Error(`There is no engine bundle at "${engine}". Build it with "npm run build-engine".`);
  });
}

// Copies the GUI files into the release: it is then a static website.
async function copyGui(gui: string, folder: string): Promise<void> {
  await stat(join(gui, "index.html")).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    throw new Error(`There is no GUI build in "${gui}". Build it with "npm run build-gui".`);
  });
  await cp(gui, folder, { recursive: true });
}

// Writes the release files into the given folder.
async function writeRelease(
  { snapshot: path, engine, gui, corpusVersion }: BuildOptions,
  folder: string,
): Promise<void> {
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
    description: descriptor.description ?? null,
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
  await copyEngine(engine, folder);
  await copyGui(gui, folder);

  // Last: it lists all the other files.
  await writeManifest(folder, { id: descriptor.name, name: corpus.title, version });
}

/**
 * Builds the release in a temporary folder next to the output folder, then
 * renames it: a failed build leaves the old release as it was, and programs
 * watching the output folder never see a partial release.
 */
export async function buildRelease(options: BuildOptions): Promise<void> {
  const { out, force = false } = options;
  await checkOutput(out, force);

  // Not mkdtemp: it gives the folder mode 700, which the release would keep.
  const temp = `${out}.tmp`;
  await rm(temp, { recursive: true, force: true });
  await mkdir(temp, { recursive: true });
  try {
    await writeRelease(options, temp);
  } catch (error) {
    await rm(temp, { recursive: true });
    throw error;
  }

  await rm(out, { recursive: true, force: true });
  await rename(temp, out);
}
