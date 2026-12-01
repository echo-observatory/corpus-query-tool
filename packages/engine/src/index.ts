import { loadCorpus } from "./corpus";

// Frozen API: servers keep loading engines built years earlier through these
// types. Only add to them; never rename, remove or change a field.

export interface Manifest {
  format_version: string;
  corpus: string;
  name: string;
  version: string;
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

export interface Engine {
  describe(): ToolDefinition[];
  run(query: Query): Promise<EngineResult>;
}

export async function createEngine(host: EngineHost): Promise<Engine> {
  // TODO: Pass the corpus to the tools
  await loadCorpus(host);

  return {
    describe: () => [],
    run: async (query) => ({ ok: false, query, error: `Unknown tool "${query.tool}".` }),
  };
}
