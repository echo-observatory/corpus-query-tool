import { strToU8, zipSync } from "fflate";
import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { buildRelease } from "../index";

function field(name: string, type = "string") {
  return { name, type, description: `The ${name}.` };
}

// A minimal snapshot: claims have a flex field and no dates.
function snapshotFiles(specVersion = "1.0.0"): Record<string, string> {
  const descriptor = {
    name: "test-corpus",
    title: "Test corpus",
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

async function readRelease(out: string): Promise<Record<string, string>> {
  const release: Record<string, string> = {};
  for (const file of ["corpus.json", "actors.csv", "claims.csv", "map.csv"]) {
    release[file] = await readFile(join(out, "data", file), "utf8");
  }
  return release;
}

const EXPECTED = {
  "corpus.json":
    JSON.stringify(
      {
        name: "test-corpus",
        title: "Test corpus",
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
  "map.csv": "id,x,y,radius,cluster\r\nc1,1.5,-2,0.1,0\r\nc2,3,4,0.1,-1\r\n",
};

describe("buildRelease", () => {
  it("builds the release data from a snapshot folder", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await buildRelease({ snapshot: await snapshotFolder(snapshotFiles()), out });
    expect(await readRelease(out)).toEqual(EXPECTED);
  });

  it("builds the release data from a snapshot zip", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await buildRelease({ snapshot: await snapshotZip(snapshotFiles()), out });
    expect(await readRelease(out)).toEqual(EXPECTED);
  });

  it("refuses an unsupported snapshot major version", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    const snapshot = await snapshotFolder(snapshotFiles("2.0.0"));
    await expect(buildRelease({ snapshot, out })).rejects.toThrow('Unsupported snapshot spec_version "2.0.0"');
  });

  it("creates a missing release folder", async () => {
    const out = join(await mkdtemp(join(tmpdir(), "release-")), "new");
    await buildRelease({ snapshot: await snapshotFolder(snapshotFiles()), out });
    expect(await readRelease(out)).toEqual(EXPECTED);
  });

  it("refuses a release folder that is not empty", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await writeFile(join(out, "old.txt"), "old");
    const snapshot = await snapshotFolder(snapshotFiles());
    await expect(buildRelease({ snapshot, out })).rejects.toThrow("is not empty");
    expect(await readdir(out)).toEqual(["old.txt"]);
  });

  it("replaces a release folder that is not empty, with force", async () => {
    const out = await mkdtemp(join(tmpdir(), "release-"));
    await writeFile(join(out, "old.txt"), "old");
    await buildRelease({ snapshot: await snapshotFolder(snapshotFiles()), out, force: true });
    expect(await readdir(out)).toEqual(["data"]);
    expect(await readRelease(out)).toEqual(EXPECTED);
  });

  it("leaves the old release as it was when a build fails", async () => {
    const parent = await mkdtemp(join(tmpdir(), "release-"));
    const out = join(parent, "release");
    await mkdir(out);
    await writeFile(join(out, "old.txt"), "old");
    const snapshot = await snapshotFolder(snapshotFiles("2.0.0"));
    await expect(buildRelease({ snapshot, out, force: true })).rejects.toThrow("Unsupported");
    expect(await readdir(parent)).toEqual(["release"]);
    expect(await readdir(out)).toEqual(["old.txt"]);
  });
});
