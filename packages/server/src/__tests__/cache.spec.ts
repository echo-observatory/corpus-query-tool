import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { extractRelease } from "../cache";
import { TEXTS, checksumOf, filesOf, releaseOf } from "./utils";

describe("extractRelease", () => {
  it("writes the files of the release into the cache, under its hash", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const { manifest, texts } = await releaseOf(TEXTS);
    const folder = await extractRelease(filesOf(texts), cache);
    expect(folder).toBe(join(cache, "releases", manifest.release_hash));
    for (const [path, text] of Object.entries(texts)) {
      expect(await readFile(join(folder, path), "utf8")).toBe(text);
    }
  });

  it("only reads the manifest of a release that is already cached", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const { texts } = await releaseOf(TEXTS);
    await extractRelease(filesOf(texts), cache);
    const files = filesOf(texts);
    await extractRelease(files, cache);
    expect(files.open).toHaveBeenCalledTimes(1);
  });

  it("refuses a corrupted file, and caches nothing", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const { texts } = await releaseOf(TEXTS, { "data/claims.csv": checksumOf("other\n") });
    await expect(extractRelease(filesOf(texts), cache)).rejects.toThrow(
      '"data/claims.csv" of the release is corrupted',
    );
    expect(await readdir(join(cache, "releases"))).toEqual([]);
  });

  it("refuses a manifest whose release hash does not match its files", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const { manifest, texts } = await releaseOf(TEXTS);
    const forged = { ...texts, "manifest.json": JSON.stringify({ ...manifest, release_hash: "../../evil" }) };
    await expect(extractRelease(filesOf(forged), cache)).rejects.toThrow("release hash does not match");
  });

  it("refuses a release that needs a newer engine API", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const { texts } = await releaseOf(TEXTS, {}, "999.0.0");
    await expect(extractRelease(filesOf(texts), cache)).rejects.toThrow("needs a newer version of this program");
  });

  it("refuses files out of the release folder", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const { texts } = await releaseOf({ ...TEXTS, "../evil.txt": "Evil" });
    await expect(extractRelease(filesOf(texts), cache)).rejects.toThrow('out of its folder: "../evil.txt"');
  });
});
