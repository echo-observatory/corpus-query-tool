import { copyFile, cp, mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { checkFields, listFields } from "@corpus-query-tool/engine";

import { type Descriptor, readDescriptor, resourceOf } from "./descriptor";
import { attributePurposeOf, attributeSharingOf } from "./labels";
import { writeManifest } from "./manifest";
import { writeMap } from "./map";
import { mapRevisionOf, staleMapBy } from "./revisions";
import { openSnapshot } from "./snapshot";
import { type ColumnSelection, type TableSpec, convertTable, selectColumns } from "./tables";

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
  // The version of the corpus, if the snapshot has none. Without either, it
  // is the snapshot's creation and last revision.
  corpusVersion?: string;
  // Keeps the fields there to retrace the method, which are left out by
  // default: they are noise to an analyst.
  allFields?: boolean;
  // Says what is left out of the release.
  log?: (message: string) => void;
}

// The release columns that the engine reads, and the snapshot fields they
// come from. Other fields keep their names.
const CLAIMS: TableSpec = {
  standard: { id: "id", actor: "actor_id", text: "text", from: "start_date", to: "end_date" },
  needed: ["id", "actor_id", "text"],
};
const ACTORS: TableSpec = {
  standard: { id: "id", name: "canonical_name", kind: "kind" },
  needed: ["id", "canonical_name"],
};
// Only these fields of claim_map are kept (see writeMap).
const MAP: TableSpec = {
  standard: { id: "claim_id", x: "x", y: "y", radius: "radius", cluster: "cluster" },
  needed: ["claim_id", "x", "y", "radius", "cluster"],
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

// Refuses a map that a later revision of what it was computed from made
// stale.
function checkMap(descriptor: Descriptor): void {
  const stale = staleMapBy(descriptor);
  if (stale === undefined) return;
  const map = mapRevisionOf(descriptor)!;
  throw new Error(
    `The claim map is stale: revision ${stale.revision} (${stale.tool.name}) changed what revision ` +
      `${map.revision} (${map.tool.name}) made it from, and no revision since made it again. ` +
      "Run docs-to-map again on this snapshot.",
  );
}

// The snapshot's identity: its creation and its last revision, as in the
// file names of bundles (specification 2.1, section 3.1).
function snapshotVersion(descriptor: Descriptor): string {
  const created = descriptor.created.replace(/[-:]/g, "");
  const revisions = descriptor.snapshot.revisions ?? [];
  return revisions.length === 0 ? created : `${created}_r${revisions.at(-1)!.revision}`;
}

// The corpus attributes that the release carries, filtered as fields are.
function selectAttributes(descriptor: Descriptor, allFields: boolean, log: (message: string) => void) {
  const notPublic: string[] = [];
  const method: string[] = [];
  const attributes = [];
  for (const attribute of descriptor.snapshot.corpus_attributes ?? []) {
    const purpose = attributePurposeOf(attribute);
    if (attributeSharingOf(attribute) !== "public") notPublic.push(attribute.name);
    else if (purpose === "method" && !allFields) method.push(attribute.name);
    else attributes.push({ name: attribute.name, value: attribute.value, description: attribute.description, purpose });
  }
  if (notPublic.length > 0)
    log(`Corpus attributes left out, as they are not labelled public: ${notPublic.join(", ")}.`);
  if (method.length > 0) log(`Corpus attributes left out, as they retrace the method: ${method.join(", ")}.`);
  return attributes;
}

// Says which fields of the tables are left out.
function logLeftOut(selections: ColumnSelection[], log: (message: string) => void): void {
  const notPublic = selections.flatMap((selection) => selection.notPublic);
  const method = selections.flatMap((selection) => selection.method);
  if (notPublic.length > 0) log(`Fields left out, as they are not labelled public: ${notPublic.join(", ")}.`);
  if (method.length > 0)
    log(`Fields left out, as they retrace the method (--all-fields keeps them): ${method.join(", ")}.`);
}

// Refuses claims that are not on the map: the engine needs every claim there.
function checkCoverage(claims: string[], mapped: string[]): void {
  const onMap = new Set(mapped);
  const missing = claims.filter((id) => !onMap.has(id));
  if (missing.length === 0) return;
  throw new Error(
    `${missing.length} claims are not on the claim map, such as "${missing[0]}". Run docs-to-map again on this snapshot.`,
  );
}

// Writes the release files into the given folder.
async function writeRelease(
  { snapshot: path, engine, gui, corpusVersion, allFields = false, log = () => {} }: BuildOptions,
  folder: string,
): Promise<void> {
  const snapshot = await openSnapshot(path);
  const descriptor = await readDescriptor(snapshot);
  checkMap(descriptor);

  const version = descriptor.version ?? corpusVersion ?? snapshotVersion(descriptor);

  const claims = selectColumns(resourceOf(descriptor, "inferred_claims"), CLAIMS, allFields);
  const actors = selectColumns(resourceOf(descriptor, "inferred_actors"), ACTORS, allFields);
  const map = selectColumns(resourceOf(descriptor, "claim_map"), MAP, allFields);
  logLeftOut([claims, actors], log);
  // The tools name filters after fields: the engine would refuse names that
  // clash, so the builder does first.
  const clash = checkFields(listFields({ claims: claims.fields, actors: actors.fields }));
  if (clash) throw new Error(clash);

  const corpus = {
    name: descriptor.name,
    title: descriptor.title ?? descriptor.name,
    description: descriptor.description ?? null,
    // How the corpus was made, in prose: the descriptor's prose is public
    methods: {
      statements: descriptor.snapshot.statement_inference?.description ?? null,
      claims: descriptor.snapshot.claim_inference?.description ?? null,
      map: mapRevisionOf(descriptor)?.description ?? null,
    },
    attributes: selectAttributes(descriptor, allFields, log),
    all_fields: allFields,
    fields: {
      claims: claims.fields,
      actors: actors.fields,
      map: map.fields.filter(({ name }) => name in MAP.standard),
    },
  };

  const data = join(folder, "data");
  await mkdir(data);
  await writeFile(join(data, "corpus.json"), JSON.stringify(corpus, null, 2) + "\n");
  await convertTable(snapshot, "data/inferred_actors.csv", join(data, "actors.csv"), actors.columns);
  const claimIds = await convertTable(snapshot, "data/inferred_claims.csv", join(data, "claims.csv"), claims.columns);
  checkCoverage(claimIds, await writeMap(snapshot, data));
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
