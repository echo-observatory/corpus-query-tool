import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

import { MANIFEST_PATH } from "@corpus-query-tool/engine-api";

import { type ReleaseFiles, extractRelease } from "./cache";

// The URL of a folder, with its final slash: release files are in it.
export function folderUrl(url: string): string {
  return url.endsWith("/") ? url : `${url}/`;
}

/**
 * The files of a release published at a public URL, downloaded as streams.
 */
export function publicFiles(url: string): ReleaseFiles {
  return {
    open: async (path) => {
      const response = await fetch(new URL(path, url)).catch((error: Error) => {
        throw new Error(`Cannot download "${path}" from ${url} (${error.message}).`);
      });
      if (!response.ok || !response.body) {
        throw new Error(`Cannot download "${path}" from ${url} (HTTP ${response.status}).`);
      }
      return response.body;
    },
  };
}

// A pin: the release of a public URL, once downloaded
interface Pin {
  url: string;
  release: string;
}

/**
 * The folder of the release pinned to a public URL (Mode B). The first time, or
 * after a reset, it downloads the release into the cache and pins it.
 * Otherwise, it needs no network: it uses the pinned release, even if the URL
 * now serves another one.
 */
export async function getPinnedRelease(publicUrl: string, cache: string, reset = false): Promise<string> {
  const url = folderUrl(publicUrl);
  // One file per URL: servers of several corpora often start at once.
  const pinFile = join(cache, "pins", `${createHash("sha256").update(url).digest("hex")}.json`);

  const pin = await readFile(pinFile, "utf8").then(
    (text) => JSON.parse(text) as Pin,
    () => null,
  );
  if (!reset && pin !== null) {
    const folder = join(cache, "releases", pin.release);
    const cached = await readFile(join(folder, MANIFEST_PATH)).then(
      () => true,
      () => false,
    );
    if (cached) return folder;
  }

  const folder = await extractRelease(publicFiles(url), cache);
  const newPin: Pin = { url, release: basename(folder) };
  // Written then renamed: a pin is never half written.
  await mkdir(dirname(pinFile), { recursive: true });
  await writeFile(`${pinFile}.tmp-${process.pid}`, JSON.stringify(newPin, null, 2) + "\n");
  await rename(`${pinFile}.tmp-${process.pid}`, pinFile);
  return folder;
}
