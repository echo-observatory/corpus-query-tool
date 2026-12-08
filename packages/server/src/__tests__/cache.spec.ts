import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { getReleaseHash } from "@corpus-query-tool/engine-api";

import { type ReleaseFiles, extractRelease } from "../cache";

const TEXTS = { "index.html": "<!DOCTYPE html>", "data/claims.csv": "id\n" };

function checksumOf(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

// A release of the given files, with its manifest. Checksums can be changed,
// to give corrupted files.
async function releaseOf(texts: Record<string, string>, checksums: Record<string, string> = {}) {
  const files = Object.entries(texts).map(([path, text]) => ({ path, checksum: checksums[path] ?? checksumOf(text) }));
  const manifest = { files, release_hash: await getReleaseHash(files) };
  return { manifest, texts: { ...texts, "manifest.json": JSON.stringify(manifest) } };
}

// Streams each file in chunks of 2 bytes.
function filesOf(texts: Record<string, string>): ReleaseFiles {
  return {
    open: vi.fn(async (path: string) => {
      const bytes = new TextEncoder().encode(texts[path]);
      return new ReadableStream<Uint8Array>({
        start(controller) {
          for (let i = 0; i < bytes.length; i += 2) controller.enqueue(bytes.slice(i, i + 2));
          controller.close();
        },
      });
    }),
  };
}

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

  it("refuses files out of the release folder", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const { texts } = await releaseOf({ ...TEXTS, "../evil.txt": "Evil" });
    await expect(extractRelease(filesOf(texts), cache)).rejects.toThrow('out of its folder: "../evil.txt"');
  });
});
