import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { type MockInstance, afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { checkPublicUrl } from "../public";
import { echoEngine } from "./utils";

function releaseOf(hash: string) {
  const manifest = {
    engine_api_version: "0.0.0",
    corpus: { id: "test", name: "Test", version: "1" },
    files: [],
    release_hash: hash,
  };
  return { manifest, engine: echoEngine, folder: "unused" };
}

describe("checkPublicUrl", () => {
  // A public GUI of the release "hash", under /corpus/
  let server: Server;
  let origin: string;
  let stderr: MockInstance;

  beforeAll(async () => {
    server = createServer((request, response) => {
      if (request.url !== "/corpus/manifest.json") {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify(releaseOf("hash").manifest));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    // The reasons go to stderr.
    stderr = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterAll(() => {
    server.close();
    vi.restoreAllMocks();
  });

  it("gives the public GUI when it serves the same release, with or without a final slash", async () => {
    for (const url of [`${origin}/corpus/`, `${origin}/corpus`]) {
      expect(await checkPublicUrl(url, releaseOf("hash"))).toEqual({
        gui: { url: `${origin}/corpus/`, release: "hash" },
      });
    }
  });

  it("gives the other release when it serves another one, and says why", async () => {
    expect(await checkPublicUrl(`${origin}/corpus/`, releaseOf("other"))).toEqual({ otherRelease: "hash" });
    expect(stderr).toHaveBeenLastCalledWith(expect.stringContaining("serves another release"));
  });

  it("gives nothing when its manifest cannot be read, and says why", async () => {
    expect(await checkPublicUrl(`${origin}/missing/`, releaseOf("hash"))).toEqual({});
    expect(stderr).toHaveBeenLastCalledWith(expect.stringContaining("HTTP 404"));
  });
});
