import { MANIFEST_PATH, type Manifest, type PublicGui } from "@corpus-query-tool/engine-api";

import { folderUrl } from "./download";
import type { LoadedRelease } from "./index";

// Waits no longer at start: the AI app waits for the server.
const TIMEOUT = 3000;

/**
 * Checks that a public URL serves the same release, from its manifest. Results
 * then get public links. Otherwise, it says why on stderr, and returns nothing:
 * results only get local links.
 */
export async function checkPublicUrl(publicUrl: string, release: LoadedRelease): Promise<PublicGui | undefined> {
  const url = folderUrl(publicUrl);
  const hash = release.manifest.release_hash;

  let manifest: Manifest;
  try {
    const response = await fetch(new URL(MANIFEST_PATH, url), { signal: AbortSignal.timeout(TIMEOUT) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    manifest = (await response.json()) as Manifest;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`No public links: cannot read the manifest of ${url} (${(error as Error).message}).`);
    return undefined;
  }

  if (manifest.release_hash !== hash) {
    // eslint-disable-next-line no-console
    console.error(`No public links: ${url} serves another release (${manifest.release_hash}, not ${hash}).`);
    return undefined;
  }
  return { url, release: hash };
}
