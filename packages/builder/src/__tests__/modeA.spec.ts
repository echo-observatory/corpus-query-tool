import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { buildModeA, getSeaConfig } from "../modeA";

describe("getSeaConfig", () => {
  it("embeds the manifest and the files it lists, keyed by their path", async () => {
    const release = await mkdtemp(join(tmpdir(), "release-"));
    const manifest = { files: [{ path: "engine.js" }, { path: "data/claims.csv" }] };
    await writeFile(join(release, "manifest.json"), JSON.stringify(manifest));

    expect(await getSeaConfig({ release, main: "/main.cjs", output: "/mode-a" })).toEqual({
      main: "/main.cjs",
      output: "/mode-a",
      disableExperimentalSEAWarning: true,
      assets: {
        "manifest.json": join(release, "manifest.json"),
        "engine.js": join(release, "engine.js"),
        "data/claims.csv": join(release, "data/claims.csv"),
      },
    });
  });
});

describe("buildModeA", () => {
  it("says how to build a missing main script", async () => {
    const options = { release: "unused", main: join(tmpdir(), "missing.cjs"), output: "unused" };
    await expect(buildModeA(options)).rejects.toThrow("npm run build-server");
  });
});
