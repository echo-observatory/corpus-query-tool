import { strFromU8, unzipSync } from "fflate";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { buildModeABundle, buildModeBBundle } from "../bundles";

// A main script and a release with two files, in a new folder
async function prepare(): Promise<{ folder: string; main: string; release: string }> {
  const folder = await mkdtemp(join(tmpdir(), "bundle-"));
  const main = join(folder, "main.cjs");
  await writeFile(main, "// main");
  const release = join(folder, "release");
  await mkdir(join(release, "data"), { recursive: true });
  const manifest = {
    corpus: { id: "my-corpus", name: "My corpus", version: "1" },
    files: [{ path: "engine.js" }, { path: "data/claims.csv" }],
  };
  await writeFile(join(release, "manifest.json"), JSON.stringify(manifest));
  await writeFile(join(release, "engine.js"), "// engine");
  await writeFile(join(release, "data/claims.csv"), "id");
  await writeFile(join(release, "left-out.txt"), "not in the manifest");
  return { folder, main, release };
}

async function unzip(file: string): Promise<Record<string, string>> {
  const files = unzipSync(await readFile(file));
  return Object.fromEntries(Object.entries(files).map(([path, data]) => [path, strFromU8(data)]));
}

describe("buildModeABundle", () => {
  it("bundles the main script and the files of the release manifest", async () => {
    const { folder, main, release } = await prepare();
    const output = join(folder, "my-corpus.mcpb");
    await buildModeABundle({ release, main, output });

    const files = await unzip(output);
    expect(Object.keys(files).sort()).toEqual([
      "manifest.json",
      "server/main.cjs",
      "server/release/data/claims.csv",
      "server/release/engine.js",
      "server/release/manifest.json",
    ]);
    expect(JSON.parse(files["manifest.json"])).toMatchObject({
      name: "my-corpus",
      display_name: "My corpus",
      server: {
        type: "node",
        entry_point: "server/main.cjs",
        mcp_config: { command: "node", args: ["${__dirname}/server/main.cjs"] },
      },
    });
  });
});

describe("buildModeBBundle", () => {
  it("bundles the main script and the allowed sites, and asks for the URL", async () => {
    const { folder, main } = await prepare();
    const output = join(folder, "corpus-query-tool.mcpb");
    await buildModeBBundle({ allowedSites: ["https://example.org"], main, output });

    const files = await unzip(output);
    expect(Object.keys(files).sort()).toEqual(["manifest.json", "server/allowed-sites.json", "server/main.cjs"]);
    expect(JSON.parse(files["server/allowed-sites.json"])).toEqual(["https://example.org/"]);
    expect(JSON.parse(files["manifest.json"])).toMatchObject({
      name: "corpus-query-tool",
      server: { mcp_config: { args: ["${__dirname}/server/main.cjs", "${user_config.url}"] } },
      user_config: { url: { type: "string", required: true } },
    });
  });

  it("allows any site without allowed sites", async () => {
    const { folder, main } = await prepare();
    const output = join(folder, "corpus-query-tool.mcpb");
    await buildModeBBundle({ allowedSites: [], main, output });
    expect(Object.keys(await unzip(output))).not.toContain("server/allowed-sites.json");
  });
});
