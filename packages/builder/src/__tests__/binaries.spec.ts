import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { buildModeA, buildModeB, getAllowedSites, getModeAConfig } from "../binaries";

describe("getModeAConfig", () => {
  it("embeds the manifest and the files it lists, keyed by their path", async () => {
    const release = await mkdtemp(join(tmpdir(), "release-"));
    const manifest = { files: [{ path: "engine.js" }, { path: "data/claims.csv" }] };
    await writeFile(join(release, "manifest.json"), JSON.stringify(manifest));

    expect(await getModeAConfig({ release, main: "/main.cjs", output: "/mode-a" })).toEqual({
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

describe("getAllowedSites", () => {
  it("normalizes the sites, and ends them with a slash", () => {
    expect(getAllowedSites(["https://Example.org", "https://example.org/corpus", "https://a.io/b/"])).toEqual([
      "https://example.org/",
      "https://example.org/corpus/",
      "https://a.io/b/",
    ]);
  });

  it("refuses a site that is not a URL", () => {
    expect(() => getAllowedSites(["example.org"])).toThrow('The allowed site "example.org" is not a URL.');
  });
});

describe("buildModeA and buildModeB", () => {
  it("say how to build a missing main script", async () => {
    const main = join(tmpdir(), "missing.cjs");
    await expect(buildModeA({ release: "unused", main, output: "unused" })).rejects.toThrow("npm run build-server");
    await expect(buildModeB({ allowedSites: [], main, output: "unused" })).rejects.toThrow("npm run build-server");
  });
});
