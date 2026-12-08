import { strToU8, zipSync } from "fflate";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { getReleaseHash } from "@corpus-query-tool/engine-api";
import { version as engineApiVersion } from "@corpus-query-tool/engine-api/package.json";

import { buildRelease } from "../index";

function field(name: string, type = "string") {
  return { name, type, description: `The ${name}.` };
}

// A minimal snapshot: claims have a flex field and no dates.
// A null version leaves it out of the descriptor.
function snapshotFiles(specVersion = "1.0.0", version: string | null = "1.2.0"): Record<string, string> {
  const descriptor = {
    name: "test-corpus",
    title: "Test corpus",
    description: "A corpus to test.",
    ...(version !== null && { version }),
    snapshot: {
      spec_version: specVersion,
      claim_inference: { description: "How claims are made." },
    },
    resources: [
      {
        name: "inferred_claims",
        schema: {
          fields: [field("id"), field("actor_id"), field("text"), field("inferred_at"), field("score", "number")],
        },
      },
      { name: "inferred_actors", schema: { fields: [field("id"), field("canonical_name"), field("kind")] } },
      {
        name: "claim_map",
        schema: { fields: [field("claim_id"), field("x"), field("y"), field("radius"), field("cluster")] },
      },
    ],
  };
  return {
    "datapackage.json": JSON.stringify(descriptor),
    "data/inferred_actors.csv": "id,canonical_name,kind\na1,Alice,person\na2,Acme,\n",
    "data/inferred_claims.csv":
      'id,actor_id,text,inferred_at,score\nc1,a1,"Hello, world",2026-01-01T00:00:00Z,0.5\nc2,a2,"Say ""hi""",2026-01-01T00:00:00Z,\n',
    "data/claim_map.csv": "claim_id,x,y,radius,cluster\nc1,1.5,-2,0.1,0\nc2,3,4,0.1,-1\n",
    "data/source_documents.csv": "id,text\nd1,Secret\n",
  };
}

async function snapshotFolder(files: Record<string, string>): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "snapshot-"));
  await mkdir(join(folder, "data"));
  for (const [path, text] of Object.entries(files)) await writeFile(join(folder, path), text);
  return folder;
}

async function snapshotZip(files: Record<string, string>): Promise<string> {
  const path = join(await mkdtemp(join(tmpdir(), "snapshot-")), "snapshot.zip");
  const entries = Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)]));
  await writeFile(path, zipSync(entries));
  return path;
}

// The release only copies the engine bundle: any file does.
const ENGINE_JS = "export const createEngine = null;\n";
const ENGINE = join(await mkdtemp(join(tmpdir(), "engine-")), "engine.js");
await writeFile(ENGINE, ENGINE_JS);

// The release only copies the GUI files: any files do.
const GUI_FILES = { "index.html": "<!DOCTYPE html>\n", "assets/app.js": "export {};\n" };
const GUI = await mkdtemp(join(tmpdir(), "gui-"));
await mkdir(join(GUI, "assets"));
for (const [path, text] of Object.entries(GUI_FILES)) await writeFile(join(GUI, path), text);

async function readRelease(out: string): Promise<Record<string, string>> {
  const release: Record<string, string> = {};
  for (const file of ["corpus.json", "actors.csv", "claims.csv", "map.csv", "zones.gdf", "zone_shapes.json"]) {
    release[file] = await readFile(join(out, "data", file), "utf8");
  }
  return release;
}

// Each claim is alone in its zone, at all levels.
const ZONES_GDF = `nodedef>name VARCHAR,level VARCHAR,x DOUBLE,y DOUBLE,radius DOUBLE,points INTEGER,spacing DOUBLE,spacing_core DOUBLE
A1,A,37.5,0,0,1,1,1
A2,A,62.5,100,0,1,1,1
B1,B,37.5,0,0,1,1,1
B2,B,62.5,100,0,1,1,1
C1,C,37.5,0,0,1,1,1
C2,C,62.5,100,0,1,1,1
D1,D,37.5,0,0,1,1,1
D2,D,62.5,100,0,1,1,1
E1,E,37.5,0,0,1,1,1
E2,E,62.5,100,0,1,1,1
edgedef>node1 VARCHAR,node2 VARCHAR,type VARCHAR,density INTEGER,share INTEGER
B1,A1,parent,,100
C1,B1,parent,,100
D1,C1,parent,,100
E1,D1,parent,,100
B2,A2,parent,,100
C2,B2,parent,,100
D2,C2,parent,,100
E2,D2,parent,,100
`;

// Two lone points: no frontiers, and a density of 1. The blur is smaller at each level.
const ZONE_SHAPES = [5.3, 3.748, 2.65, 1.874, 1.325].map((bandwidth) => ({ bandwidth, maxDensity: 1, frontiers: [] }));

const EXPECTED = {
  "corpus.json":
    JSON.stringify(
      {
        name: "test-corpus",
        title: "Test corpus",
        description: "A corpus to test.",
        method: "How claims are made.",
        fields: {
          claims: [
            { name: "id", type: "string", description: "The id." },
            { name: "actor", type: "string", description: "The actor_id." },
            { name: "text", type: "string", description: "The text." },
            { name: "score", type: "number", description: "The score." },
          ],
          actors: [
            { name: "id", type: "string", description: "The id." },
            { name: "name", type: "string", description: "The canonical_name." },
            { name: "kind", type: "string", description: "The kind." },
          ],
        },
      },
      null,
      2,
    ) + "\n",
  "actors.csv": "id,name,kind\r\na1,Alice,person\r\na2,Acme,\r\n",
  "claims.csv": 'id,actor,text,from,to,score\r\nc1,a1,"Hello, world",,,0.5\r\nc2,a2,"Say ""hi""",,,\r\n',
  "map.csv": "id,x,y,radius,cluster,zones\r\nc1,1.5,-2,0.1,0,A1 B1 C1 D1 E1\r\nc2,3,4,0.1,-1,A2 B2 C2 D2 E2\r\n",
  "zones.gdf": ZONES_GDF,
  "zone_shapes.json": JSON.stringify(ZONE_SHAPES) + "\n",
};

function prefixKeys(texts: Record<string, string>, prefix: string): Record<string, string> {
  return Object.fromEntries(Object.entries(texts).map(([key, text]) => [prefix + key, text]));
}

describe("buildRelease", () => {
  it("builds the release data from a snapshot folder", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await buildRelease({ snapshot: await snapshotFolder(snapshotFiles()), out, engine: ENGINE, gui: GUI });
    expect(await readRelease(out)).toEqual(EXPECTED);
  });

  it("builds the release data from a snapshot zip", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await buildRelease({ snapshot: await snapshotZip(snapshotFiles()), out, engine: ENGINE, gui: GUI });
    expect(await readRelease(out)).toEqual(EXPECTED);
  });

  it("refuses an unsupported snapshot major version", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(snapshotFiles("2.0.0"));
    await expect(buildRelease({ snapshot, out, engine: ENGINE, gui: GUI })).rejects.toThrow(
      'Unsupported snapshot spec_version "2.0.0"',
    );
  });

  it("creates a missing release folder", async () => {
    const out = join(await mkdtemp(join(tmpdir(), "release-")), "new");
    await buildRelease({ snapshot: await snapshotFolder(snapshotFiles()), out, engine: ENGINE, gui: GUI });
    expect(await readRelease(out)).toEqual(EXPECTED);
  });

  it("refuses a release folder that is not empty", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await writeFile(join(out, "old.txt"), "old");
    const snapshot = await snapshotFolder(snapshotFiles());
    await expect(buildRelease({ snapshot, out, engine: ENGINE, gui: GUI })).rejects.toThrow("is not empty");
    expect(await readdir(out)).toEqual(["old.txt"]);
  });

  it("replaces a release folder that is not empty, with force", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await writeFile(join(out, "old.txt"), "old");
    await buildRelease({ snapshot: await snapshotFolder(snapshotFiles()), out, engine: ENGINE, gui: GUI, force: true });
    expect((await readdir(out)).sort()).toEqual(["assets", "data", "engine.js", "index.html", "manifest.json"]);
    expect(await readRelease(out)).toEqual(EXPECTED);
  });

  it("copies the engine bundle", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await buildRelease({ snapshot: await snapshotFolder(snapshotFiles()), out, engine: ENGINE, gui: GUI });
    expect(await readFile(join(out, "engine.js"), "utf8")).toBe(ENGINE_JS);
  });

  it("copies the GUI files", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await buildRelease({ snapshot: await snapshotFolder(snapshotFiles()), out, engine: ENGINE, gui: GUI });
    for (const [path, text] of Object.entries(GUI_FILES)) {
      expect(await readFile(join(out, path), "utf8")).toBe(text);
    }
  });

  it("says how to build a missing GUI", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(snapshotFiles());
    const gui = await mkdtemp(join(tmpdir(), "empty-gui-"));
    await expect(buildRelease({ snapshot, out, engine: ENGINE, gui })).rejects.toThrow("npm run build-gui");
  });

  it("says how to build a missing engine bundle", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(snapshotFiles());
    const engine = join(tmpdir(), "missing-engine.js");
    await expect(buildRelease({ snapshot, out, engine, gui: GUI })).rejects.toThrow("npm run build-engine");
  });

  it("writes the manifest of all files", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await buildRelease({ snapshot: await snapshotFolder(snapshotFiles()), out, engine: ENGINE, gui: GUI });
    const manifest = JSON.parse(await readFile(join(out, "manifest.json"), "utf8"));

    const texts = { ...prefixKeys(EXPECTED, "data/"), "engine.js": ENGINE_JS, ...GUI_FILES };
    const files = Object.entries(texts)
      .map(([path, text]) => ({ path, checksum: createHash("sha256").update(text).digest("hex") }))
      .sort((a, b) => (a.path < b.path ? -1 : 1));
    expect(manifest).toEqual({
      engine_api_version: engineApiVersion,
      corpus: { id: "test-corpus", name: "Test corpus", version: "1.2.0" },
      files,
      release_hash: await getReleaseHash(files),
    });
  });

  it("takes the corpus version from the options when the snapshot has none", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(snapshotFiles("1.0.0", null));
    await buildRelease({ snapshot, out, engine: ENGINE, gui: GUI, force: true, corpusVersion: "7" });
    const manifest = JSON.parse(await readFile(join(out, "manifest.json"), "utf8"));
    expect(manifest.corpus.version).toBe("7");
  });

  it("refuses a snapshot without a version, when the options have none", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(snapshotFiles("1.0.0", null));
    await expect(buildRelease({ snapshot, out, engine: ENGINE, gui: GUI })).rejects.toThrow("--corpus-version");
  });

  it("leaves the old release as it was when a build fails", async () => {
    const parent = await mkdtemp(join(tmpdir(), "release-"));
    const out = join(parent, "release");
    await mkdir(out);
    await writeFile(join(out, "old.txt"), "old");
    const snapshot = await snapshotFolder(snapshotFiles("2.0.0"));
    await expect(buildRelease({ snapshot, out, engine: ENGINE, gui: GUI, force: true })).rejects.toThrow("Unsupported");
    expect(await readdir(parent)).toEqual(["release"]);
    expect(await readdir(out)).toEqual(["old.txt"]);
  });
});
