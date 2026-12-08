import { mkdtemp, readFile } from "node:fs/promises";
import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { getPinnedRelease } from "../download";
import { TEXTS, releaseOf } from "./utils";

describe("getPinnedRelease", () => {
  // A public release under /corpus/, that the tests can change
  let served: Record<string, string>;
  let requests: number;
  let server: Server;
  let url: string;

  beforeAll(async () => {
    server = createServer((request, response) => {
      requests++;
      const text = served[(request.url ?? "").replace(/^\/corpus\//, "")];
      if (text === undefined) response.writeHead(404).end();
      else response.end(text);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/corpus`;
  });

  afterAll(() => {
    server.close();
  });

  beforeEach(async () => {
    served = (await releaseOf(TEXTS)).texts;
    requests = 0;
  });

  it("downloads the release the first time, and pins it", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const { manifest } = await releaseOf(TEXTS);
    const folder = await getPinnedRelease(url, cache);
    expect(folder).toBe(join(cache, "releases", manifest.release_hash));
    expect(await readFile(join(folder, "data/claims.csv"), "utf8")).toBe(TEXTS["data/claims.csv"]);
  });

  it("then uses the pinned release without network, even if the URL serves another one", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const pinned = await getPinnedRelease(url, cache);
    served = (await releaseOf({ ...TEXTS, "data/claims.csv": "id\nc1\n" })).texts;
    requests = 0;
    expect(await getPinnedRelease(`${url}/`, cache)).toBe(pinned);
    expect(requests).toBe(0);
  });

  it("downloads and pins the release that the URL serves, after a reset", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    const pinned = await getPinnedRelease(url, cache);
    const next = await releaseOf({ ...TEXTS, "data/claims.csv": "id\nc1\n" });
    served = next.texts;
    expect(await getPinnedRelease(url, cache, true)).toBe(join(cache, "releases", next.manifest.release_hash));
    expect(await getPinnedRelease(url, cache)).not.toBe(pinned);
  });

  it("says which file it cannot download", async () => {
    const cache = await mkdtemp(join(tmpdir(), "cache-"));
    await expect(getPinnedRelease(`${url}/missing`, cache)).rejects.toThrow(
      `Cannot download "manifest.json" from ${url}/missing/ (HTTP 404).`,
    );
  });
});
