// Contract types: Mode B loads old releases, so they only change additively.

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

export type EngineResult =
  | { ok: true; query: Query; result: unknown }
  | { ok: false; query: Query; error: string };

export interface EngineHost {
  manifest: Manifest;
  readFile(path: string): Promise<Uint8Array>;
}

export interface Engine {
  describe(): ToolDefinition[];
  run(query: Query): Promise<EngineResult>;
}

export async function createEngine(_host: EngineHost): Promise<Engine> {
  return {
    describe: () => [],
    run: async (query) => ({ ok: false, query, error: `Unknown tool "${query.tool}".` }),
  };
}
