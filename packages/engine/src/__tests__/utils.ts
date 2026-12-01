// Helpers for tests.
import type { EngineHost } from "../index";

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

// A host serving the given files, as texts keyed by path.
export function hostOf(files: Record<string, string>): EngineHost {
  return {
    manifest: { format_version: "1", corpus: "test", name: "Test", version: "1", files: [], release_hash: "hash" },
    readFile: async (path) => streamOf(files[path]),
  };
}
