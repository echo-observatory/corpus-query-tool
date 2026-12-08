import type { Manifest } from "./index";

// Where the manifest is, in a release folder. It is not in its own list of
// files.
export const MANIFEST_PATH = "manifest.json";

// A file that only the local server of Mode A and Mode B serves, next to the
// release files: {"local": true}. The GUI then knows that an MCP server runs it.
export const LOCAL_SERVER_PATH = "local.json";

// The sha256 of some bytes, in lowercase hex.
export async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * The hash of a release: the sha256 of the lines "<path> <checksum>\n" of all
 * its files, sorted by path as plain strings.
 */
export async function getReleaseHash(files: Manifest["files"]): Promise<string> {
  const lines = files
    .map(({ path, checksum }) => `${path} ${checksum}\n`)
    .sort()
    .join("");
  return sha256(new TextEncoder().encode(lines));
}
