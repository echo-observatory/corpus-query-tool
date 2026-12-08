/**
 * Stable API: servers load engines built years earlier through these types.
 * This package MUST strictly follow semver: adding is a minor version,
 * removing, renaming or changing anything is a major version.
 */

export { decodeLink, encodeLink, type Link } from "./links";
export { formatForAgents, type PublicGui } from "./text";
export { LOCAL_SERVER_PATH, MANIFEST_PATH, getReleaseHash, sha256 } from "./manifest";

export interface Manifest {
  // The version of this package the release was built with.
  engine_api_version: string;
  corpus: { id: string; name: string; version: string };
  files: { path: string; checksum: string }[];
  release_hash: string;
}

export type ParamValue = string | number | boolean;

export interface Query {
  tool: string;
  params: Record<string, ParamValue | ParamValue[]>;
}

export interface ToolDefinition {
  name: string;
  description: string;
  // JSON Schema of the parameters, as MCP expects it.
  inputSchema: Record<string, unknown>;
}

export type EngineResult = { ok: true; query: Query; result: unknown } | { ok: false; query: Query; error: string };

export interface EngineHost {
  manifest: Manifest;
  readFile(path: string): Promise<ReadableStream<Uint8Array<ArrayBuffer>>>;
}

/**
 * Any engine, from any release: the stable type that servers use to run
 * releases built years apart. Tool names and params are only known at
 * runtime, so queries and results are loosely typed. For the typed engine of
 * one release, see ReleaseEngine in the engine package.
 */
export interface Engine {
  describe(): ToolDefinition[];
  run(query: Query): Promise<EngineResult>;
}
