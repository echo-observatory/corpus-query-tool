import { createHash } from "node:crypto";
import { vi } from "vitest";

import { type Engine, getReleaseHash } from "@corpus-query-tool/engine-api";

import type { ReleaseFiles } from "../cache";

// An engine with one tool, that echoes its params, or fails on "fail". Like real
// engines, its responses also have a selection, which is not for agents.
export const echoEngine: Engine = {
  describe: () => [
    {
      name: "echo",
      description: "Echoes its params.",
      inputSchema: { type: "object", properties: { fail: { type: "boolean" } } },
    },
  ],
  run: async (query) => {
    if (query.params.fail) return { ok: false, query, error: "Failed." };
    const response = { ok: true as const, query, selection: ["claim-1"], result: { echo: query.params } };
    return response;
  },
};

// Releases, as files

export const TEXTS = { "index.html": "<!DOCTYPE html>", "data/claims.csv": "id\n" };

export function checksumOf(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

// A release of the given files, with its manifest. Checksums can be changed,
// to give corrupted files.
export async function releaseOf(
  texts: Record<string, string>,
  checksums: Record<string, string> = {},
  engineApiVersion = "0.0.0",
) {
  const files = Object.entries(texts).map(([path, text]) => ({ path, checksum: checksums[path] ?? checksumOf(text) }));
  const manifest = { engine_api_version: engineApiVersion, files, release_hash: await getReleaseHash(files) };
  return { manifest, texts: { ...texts, "manifest.json": JSON.stringify(manifest) } };
}

// Streams each file in chunks of 2 bytes.
export function filesOf(texts: Record<string, string>): ReleaseFiles {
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
