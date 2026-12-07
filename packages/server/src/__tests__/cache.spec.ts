import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { type ReleaseFiles, extractRelease } from "../cache";

function filesOf(texts: Record<string, string>): ReleaseFiles {
  return {
    paths: Object.keys(texts),
    read: vi.fn((path: string) => new TextEncoder().encode(texts[path])),
  };
}

const TEXTS = {
  "manifest.json": JSON.stringify({ release_hash: "abc" }),
  "index.html": "<!DOCTYPE html>",
  "data/claims.csv": "id\n",
};

describe("extractRelease", () => {
  it("writes the files of the release into the cache, under its hash", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const folder = await extractRelease(filesOf(TEXTS), cache);
    expect(folder).toBe(join(cache, "releases", "abc"));
    for (const [path, text] of Object.entries(TEXTS)) {
      expect(await readFile(join(folder, path), "utf8")).toBe(text);
    }
  });

  it("only reads the manifest of a release that is already cached", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    await extractRelease(filesOf(TEXTS), cache);
    const files = filesOf(TEXTS);
    expect(await extractRelease(files, cache)).toBe(join(cache, "releases", "abc"));
    expect(files.read).toHaveBeenCalledTimes(1);
  });

  it("refuses files out of the release folder", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const files = filesOf({ ...TEXTS, "../evil.txt": "Evil" });
    await expect(extractRelease(files, cache)).rejects.toThrow('out of its folder: "../evil.txt"');
  });
});
