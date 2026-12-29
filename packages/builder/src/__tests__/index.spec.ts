import { strToU8, zipSync } from "fflate";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { getReleaseHash } from "@corpus-query-tool/engine-api";
import { version as engineApiVersion } from "@corpus-query-tool/engine-api/package.json";

import { type BuildOptions, buildRelease } from "../index";

// A public field, as a bundle of specification 2.1 labels it.
function field(name: string, type = "string", extra: Record<string, unknown> = {}) {
  return { name, type, description: `The ${name}.`, sharing: "public", ...extra };
}

// The descriptor of a minimal snapshot, which a test may change: claims have
// a flex field and no dates, and the map is its first revision.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TestDescriptor = Record<string, any>;

function claimFields(descriptor: TestDescriptor): TestDescriptor[] {
  return descriptor.resources[0].schema.fields;
}

const MAP_REVISION = {
  revision: 1,
  at: "2026-01-02T00:00:00Z",
  tool: { name: "docs-to-map", version: "2.0.0" },
  description: "How the map is made.",
  reads: ["inferred_claims.id", "inferred_claims.text"],
  writes: ["claim_map", "reports/map/"],
};

function snapshotFiles(
  edit: (descriptor: TestDescriptor) => void = () => {},
  tables: Record<string, string> = {},
): Record<string, string> {
  const descriptor: TestDescriptor = {
    name: "test-corpus",
    created: "2026-01-01T00:00:00Z",
    title: "Test corpus",
    description: "A corpus to test.",
    version: "1.2.0",
    snapshot: {
      spec_version: "2.1.0",
      statement_inference: { description: "How statements are made." },
      claim_inference: { description: "How claims are made." },
      corpus_attributes: [
        { name: "topic_anchor", value: "The anchor.", description: "The topic anchor.", sharing: "public" },
        { name: "origin", value: { tool: "x" }, description: "The origin.", sharing: "public", purpose: "method" },
      ],
      revisions: [MAP_REVISION],
    },
    resources: [
      {
        name: "inferred_claims",
        schema: {
          fields: [field("id"), field("actor_id"), field("text"), field("inferred_at"), field("score", "number")],
        },
      },
      {
        name: "inferred_actors",
        schema: {
          fields: [
            field("id"),
            field("canonical_name"),
            field("kind", "string", { constraints: { enum: ["person", "organisation"] } }),
          ],
        },
      },
      {
        name: "claim_map",
        sharing: "public",
        schema: {
          fields: ["claim_id", "x", "y", "radius", "cluster"].map((name) => ({
            name,
            type: "string",
            description: `The ${name}.`,
          })),
        },
      },
    ],
  };
  edit(descriptor);
  return {
    "datapackage.json": JSON.stringify(descriptor),
    "data/inferred_actors.csv": "id,canonical_name,kind\na1,Alice,person\na2,Acme,\n",
    "data/inferred_claims.csv":
      'id,actor_id,text,inferred_at,score\nc1,a1,"Hello, world",2026-01-01T00:00:00Z,0.5\nc2,a2,"Say ""hi""",2026-01-01T00:00:00Z,\n',
    "data/claim_map.csv": "claim_id,x,y,radius,cluster\nc1,1.5,-2,0.1,0\nc2,3,4,0.1,-1\n",
    "data/source_documents.csv": "id,text\nd1,Secret\n",
    ...tables,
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

function releaseField(name: string, source: string, purpose = "analysis", type = "string", more = {}) {
  return { name, source, type, description: `The ${source.split(".")[1]}.`, purpose, ...more };
}

const EXPECTED_CORPUS = {
  name: "test-corpus",
  title: "Test corpus",
  description: "A corpus to test.",
  methods: { statements: "How statements are made.", claims: "How claims are made.", map: "How the map is made." },
  attributes: [{ name: "topic_anchor", value: "The anchor.", description: "The topic anchor.", purpose: "analysis" }],
  all_fields: false,
  fields: {
    claims: [
      releaseField("id", "inferred_claims.id", "method"),
      releaseField("actor", "inferred_claims.actor_id", "method"),
      releaseField("text", "inferred_claims.text"),
      releaseField("score", "inferred_claims.score", "analysis", "number"),
    ],
    actors: [
      releaseField("id", "inferred_actors.id", "method"),
      releaseField("name", "inferred_actors.canonical_name"),
      releaseField("kind", "inferred_actors.kind", "analysis", "string", {
        constraints: { enum: ["person", "organisation"] },
      }),
    ],
    map: [
      releaseField("id", "claim_map.claim_id", "method"),
      releaseField("x", "claim_map.x"),
      releaseField("y", "claim_map.y"),
      releaseField("radius", "claim_map.radius", "method"),
      releaseField("cluster", "claim_map.cluster"),
    ],
  },
};

const EXPECTED = {
  "corpus.json": JSON.stringify(EXPECTED_CORPUS, null, 2) + "\n",
  "actors.csv": "id,name,kind\r\na1,Alice,person\r\na2,Acme,\r\n",
  "claims.csv": 'id,actor,text,from,to,score\r\nc1,a1,"Hello, world",,,0.5\r\nc2,a2,"Say ""hi""",,,\r\n',
  "map.csv": "id,x,y,radius,cluster,zones\r\nc1,1.5,-2,0.1,0,A1 B1 C1 D1 E1\r\nc2,3,4,0.1,-1,A2 B2 C2 D2 E2\r\n",
  "zones.gdf": ZONES_GDF,
  "zone_shapes.json": JSON.stringify(ZONE_SHAPES) + "\n",
};

function prefixKeys(texts: Record<string, string>, prefix: string): Record<string, string> {
  return Object.fromEntries(Object.entries(texts).map(([key, text]) => [prefix + key, text]));
}

// What a build logs, and its release.
async function build(
  files: Record<string, string>,
  options: Partial<BuildOptions> = {},
): Promise<{ logs: string[]; release: Record<string, string> }> {
  const out = await mkdtemp(join(tmpdir(), "release-"));
  const logs: string[] = [];
  const snapshot = await snapshotFolder(files);
  await buildRelease({ snapshot, out, engine: ENGINE, gui: GUI, log: (message) => logs.push(message), ...options });
  return { logs, release: await readRelease(out) };
}

async function buildError(files: Record<string, string>): Promise<Promise<void>> {
  const out = await mkdtemp(join(tmpdir(), "release-"));
  return buildRelease({ snapshot: await snapshotFolder(files), out, engine: ENGINE, gui: GUI, log: () => {} });
}

function header(csv: string): string {
  return csv.split("\r\n")[0];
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

  it("refuses a 1.x snapshot, and says to make it again", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(snapshotFiles((d) => (d.snapshot.spec_version = "1.0.0")));
    await expect(buildRelease({ snapshot, out, engine: ENGINE, gui: GUI })).rejects.toThrow(
      /Unsupported snapshot spec_version "1.0.0".*obs-corpus-assembler, then docs-to-map/,
    );
  });

  it("refuses an unsupported snapshot major version", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(snapshotFiles((d) => (d.snapshot.spec_version = "3.0.0")));
    await expect(buildRelease({ snapshot, out, engine: ENGINE, gui: GUI })).rejects.toThrow(
      'Unsupported snapshot spec_version "3.0.0"',
    );
  });

  it("reads a 2.0 snapshot", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(snapshotFiles((d) => (d.snapshot.spec_version = "2.0.0")));
    await buildRelease({ snapshot, out, engine: ENGINE, gui: GUI });
    expect(await readRelease(out)).toEqual(EXPECTED);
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
    const snapshot = await snapshotFolder(snapshotFiles((d) => delete d.version));
    await buildRelease({ snapshot, out, engine: ENGINE, gui: GUI, force: true, corpusVersion: "7" });
    const manifest = JSON.parse(await readFile(join(out, "manifest.json"), "utf8"));
    expect(manifest.corpus.version).toBe("7");
  });

  it("names the version after the snapshot's creation and last revision, without other versions", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(snapshotFiles((d) => delete d.version));
    await buildRelease({ snapshot, out, engine: ENGINE, gui: GUI });
    const manifest = JSON.parse(await readFile(join(out, "manifest.json"), "utf8"));
    expect(manifest.corpus.version).toBe("20260101T000000Z_r1");
  });

  it("names the version after the snapshot's creation alone, without revisions", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(
      snapshotFiles((d) => {
        delete d.version;
        d.snapshot.revisions = [];
      }),
    );
    await buildRelease({ snapshot, out, engine: ENGINE, gui: GUI });
    const manifest = JSON.parse(await readFile(join(out, "manifest.json"), "utf8"));
    expect(manifest.corpus.version).toBe("20260101T000000Z");
  });

  it("leaves the old release as it was when a build fails", async () => {
    const parent = await mkdtemp(join(tmpdir(), "release-"));
    const out = join(parent, "release");
    await mkdir(out);
    await writeFile(join(out, "old.txt"), "old");
    const snapshot = await snapshotFolder(snapshotFiles((d) => (d.snapshot.spec_version = "1.0.0")));
    await expect(buildRelease({ snapshot, out, engine: ENGINE, gui: GUI, force: true })).rejects.toThrow("Unsupported");
    expect(await readdir(parent)).toEqual(["release"]);
    expect(await readdir(out)).toEqual(["old.txt"]);
  });
});

describe("buildRelease, sharing labels", () => {
  it("refuses a snapshot whose needed field is not public, and names it", async () => {
    const files = snapshotFiles((d) => (claimFields(d)[2].sharing = "restricted"));
    await expect(buildError(files)).rejects.toThrow('"inferred_claims.text" is not labelled public');
  });

  it("takes an unlabelled field as restricted", async () => {
    const files = snapshotFiles((d) => delete d.resources[1].schema.fields[1].sharing);
    await expect(buildError(files)).rejects.toThrow('"inferred_actors.canonical_name" is not labelled public');
  });

  it("takes the label of claim_map's fields from the resource", async () => {
    const files = snapshotFiles((d) => delete d.resources[2].sharing);
    await expect(buildError(files)).rejects.toThrow('"claim_map.claim_id" is not labelled public');
  });

  it("prefers a field's own label to its resource's", async () => {
    const files = snapshotFiles((d) => (d.resources[2].schema.fields[4].sharing = "restricted"));
    await expect(buildError(files)).rejects.toThrow('"claim_map.cluster" is not labelled public');
  });

  it("ignores the label of a standard resource", async () => {
    const files = snapshotFiles((d) => {
      d.resources[1].sharing = "public";
      delete d.resources[1].schema.fields[1].sharing;
    });
    await expect(buildError(files)).rejects.toThrow('"inferred_actors.canonical_name" is not labelled public');
  });

  it("leaves out another field that is not public, and says so", async () => {
    const { logs, release } = await build(snapshotFiles((d) => (claimFields(d)[4].sharing = "restricted")));
    expect(header(release["claims.csv"])).toBe("id,actor,text,from,to");
    expect(JSON.parse(release["corpus.json"]).fields.claims.map(({ name }: { name: string }) => name)).toEqual([
      "id",
      "actor",
      "text",
    ]);
    expect(logs).toContain("Fields left out, as they are not labelled public: inferred_claims.score.");
  });

  it("empties a column the engine reads when its field is not public", async () => {
    const { logs, release } = await build(
      snapshotFiles((d) => (d.resources[1].schema.fields[2].sharing = "restricted")),
    );
    expect(release["actors.csv"]).toBe("id,name,kind\r\na1,Alice,\r\na2,Acme,\r\n");
    expect(logs).toContain("Fields left out, as they are not labelled public: inferred_actors.kind.");
  });

  it("leaves out corpus attributes that are not public", async () => {
    const files = snapshotFiles((d) => (d.snapshot.corpus_attributes[0].sharing = "restricted"));
    const { logs, release } = await build(files);
    expect(JSON.parse(release["corpus.json"]).attributes).toEqual([]);
    expect(logs).toContain("Corpus attributes left out, as they are not labelled public: topic_anchor.");
  });
});

describe("buildRelease, purposes", () => {
  it("leaves out the fields there for the method, and says so", async () => {
    const files = snapshotFiles((d) => claimFields(d).push(field("trace", "string", { purpose: "method" })));
    const { logs } = await build(files);
    expect(logs).toContain(
      "Fields left out, as they retrace the method (--all-fields keeps them): inferred_claims.inferred_at, " +
        "inferred_claims.trace.",
    );
    expect(logs).toContain("Corpus attributes left out, as they retrace the method: origin.");
  });

  it("keeps a flex field marked for analysis", async () => {
    const files = snapshotFiles((d) => (claimFields(d)[4].purpose = "analysis"));
    const { release } = await build(files);
    expect(header(release["claims.csv"])).toBe("id,actor,text,from,to,score");
  });

  it("keeps the standard purpose of a standard field", async () => {
    const files = snapshotFiles((d) => (claimFields(d)[3].purpose = "analysis"));
    const { release } = await build(files);
    expect(header(release["claims.csv"])).toBe("id,actor,text,from,to,score");
  });

  it("keeps all fields and attributes when asked", async () => {
    const files = snapshotFiles((d) => claimFields(d).push(field("trace", "string", { purpose: "method" })));
    const { logs, release } = await build(files, { allFields: true });
    expect(logs).toEqual([]);
    expect(header(release["claims.csv"])).toBe("id,actor,text,from,to,inferred_at,score,trace");
    const corpus = JSON.parse(release["corpus.json"]);
    expect(corpus.all_fields).toBe(true);
    expect(corpus.attributes.map(({ name }: { name: string }) => name)).toEqual(["topic_anchor", "origin"]);
  });

  it("still leaves out fields that are not public when it keeps all fields", async () => {
    const files = snapshotFiles((d) => (claimFields(d)[3].sharing = "restricted"));
    const { release } = await build(files, { allFields: true });
    expect(header(release["claims.csv"])).toBe("id,actor,text,from,to,score");
  });

  it("refuses a field named after a release column", async () => {
    const files = snapshotFiles((d) => claimFields(d).push(field("from")));
    await expect(buildError(files)).rejects.toThrow('"inferred_claims.from" has the name of a release column');
  });
});

describe("buildRelease, fields for the tools", () => {
  it("keeps the constraints that say how to use a field, and only those", async () => {
    const constraints = { enum: ["a", "b"], required: true, minimum: 0, maximum: 1, pattern: "^[ab]$" };
    const files = snapshotFiles((d) => claimFields(d).push(field("grade", "string", { constraints })));
    const { release } = await build(files);
    const grade = JSON.parse(release["corpus.json"]).fields.claims.find(
      ({ name }: { name: string }) => name === "grade",
    );
    expect(grade.constraints).toEqual({ enum: ["a", "b"], required: true, minimum: 0, maximum: 1 });
  });

  it("refuses a field named after a param of the tools", async () => {
    const files = snapshotFiles((d) => claimFields(d).push(field("limit")));
    await expect(buildError(files)).rejects.toThrow(
      'The field "inferred_claims.limit" would be the param "limit", which the tools already have.',
    );
  });

  it("refuses a field of claims named like the filter of a field of actors", async () => {
    const files = snapshotFiles((d) => {
      claimFields(d).push(field("actor_role"));
      d.resources[1].schema.fields.push(field("role"));
    });
    await expect(buildError(files)).rejects.toThrow('would both be the param "actor_role"');
  });

  it("refuses a field with categories that has the value of claims without one", async () => {
    const files = snapshotFiles((d) =>
      claimFields(d).push(field("stance", "string", { constraints: { enum: ["for", "none"] } })),
    );
    await expect(buildError(files)).rejects.toThrow('"inferred_claims.stance" has the value "none"');
  });

  it("ignores the names of fields that it leaves out", async () => {
    const files = snapshotFiles((d) => claimFields(d).push(field("limit", "string", { purpose: "method" })));
    const { release } = await build(files);
    expect(header(release["claims.csv"])).toBe("id,actor,text,from,to,score");
  });
});

describe("buildRelease, the claim map", () => {
  const correction = {
    revision: 2,
    at: "2026-01-03T00:00:00Z",
    tool: { name: "manual" },
    description: "A correction.",
    reads: [],
    writes: ["inferred_claims.text"],
  };
  const newMap = { ...MAP_REVISION, revision: 3, at: "2026-01-04T00:00:00Z", tool: { name: "other-mapper" } };

  it("refuses a stale map", async () => {
    const files = snapshotFiles((d) => d.snapshot.revisions.push(correction));
    await expect(buildError(files)).rejects.toThrow(
      "The claim map is stale: revision 2 (manual) changed what revision 1 (docs-to-map) made it from",
    );
  });

  it("refuses a map that a change of the whole resource made stale", async () => {
    const files = snapshotFiles((d) => d.snapshot.revisions.push({ ...correction, writes: ["inferred_claims"] }));
    await expect(buildError(files)).rejects.toThrow("The claim map is stale");
  });

  it("reads a map made again, by any tool, after the change", async () => {
    const files = snapshotFiles((d) => d.snapshot.revisions.push(correction, newMap));
    const { release } = await build(files);
    expect(JSON.parse(release["corpus.json"]).methods.map).toBe("How the map is made.");
  });

  it("judges the last map, not an earlier one", async () => {
    const files = snapshotFiles((d) => d.snapshot.revisions.push(correction, { ...newMap, writes: ["claim_map"] }));
    await expect(build(files)).resolves.toBeDefined();
  });

  it("refuses the last map when a later change made it stale", async () => {
    const files = snapshotFiles((d) => d.snapshot.revisions.push(newMap, { ...correction, revision: 4 }));
    await expect(buildError(files)).rejects.toThrow("revision 4 (manual) changed what revision 3 (other-mapper)");
  });

  it("reads a map that a later change does not concern", async () => {
    const files = snapshotFiles((d) => d.snapshot.revisions.push({ ...correction, writes: ["inferred_actors"] }));
    await expect(build(files)).resolves.toBeDefined();
  });

  it("reads a map that the snapshot was created with", async () => {
    const files = snapshotFiles((d) => (d.snapshot.revisions = []));
    const { release } = await build(files);
    expect(JSON.parse(release["corpus.json"]).methods.map).toBeNull();
  });

  it("refuses claims that are not on the map", async () => {
    const files = snapshotFiles(() => {}, { "data/claim_map.csv": "claim_id,x,y,radius,cluster\nc1,1.5,-2,0.1,0\n" });
    await expect(buildError(files)).rejects.toThrow('1 claims are not on the claim map, such as "c2"');
  });
});
