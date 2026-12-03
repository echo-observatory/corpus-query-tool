import type { EngineHost } from "@corpus-query-tool/engine-api";

// Streams the UTF-8 bytes of a text, in chunks of chunkSize bytes.
export function streamOf(text: string, chunkSize = 1024): ReadableStream<Uint8Array<ArrayBuffer>> {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += chunkSize) {
        controller.enqueue(bytes.slice(i, i + chunkSize));
      }
      controller.close();
    },
  });
}

// The map files of a release with up to 3 claims: claim-1, claim-2 and claim-3.
export const MAP_FILES = {
  "data/map.csv":
    "id,x,y,radius,cluster,zones\n" +
    "claim-1,0,0,1,0,A1 B1\n" +
    "claim-2,1,0,1,-1,A1 B2\n" +
    "claim-3,9,9,1,1,A2 B3\n",
  "data/zones.gdf":
    "nodedef>name VARCHAR,level VARCHAR,x DOUBLE,y DOUBLE,radius DOUBLE,points INTEGER,spacing DOUBLE,spacing_core DOUBLE\n" +
    "A1,A,0,0,5.6,2,1,1\n" +
    "A2,A,100,100,0,1,1,1\n" +
    "B1,B,0,0,0,1,1,1\n" +
    "B2,B,11.1,0,0,1,1,1\n" +
    "B3,B,100,100,0,1,1,1\n" +
    "edgedef>node1 VARCHAR,node2 VARCHAR,type VARCHAR,density INTEGER,share INTEGER\n" +
    "B1,B2,frontier,60,\n" +
    "B1,A1,parent,,100\n" +
    "B2,A1,parent,,100\n" +
    "B3,A2,parent,,100\n",
};

// A host serving the given files, as texts keyed by path.
export function hostOf(files: Record<string, string>): EngineHost {
  return {
    manifest: {
      engine_api_version: "0.0.0",
      corpus: { id: "test", name: "Test", version: "1" },
      files: [],
      release_hash: "hash",
    },
    readFile: async (path) => streamOf(files[path]),
  };
}
