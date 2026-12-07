import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { loadRelease, requireEngine } from "../release";

// An engine.js that answers with the hash of its release
const ENGINE_JS = `export async function createEngine(host) {
  return {
    describe: () => [],
    run: async (query) => ({ ok: true, query, result: host.manifest.release_hash }),
  };
}
`;

describe("requireEngine", () => {
  it("loads the engine.js of a release folder", async () => {
    const folder = await mkdtemp(join(tmpdir(), "release-"));
    await writeFile(join(folder, "manifest.json"), JSON.stringify({ release_hash: "abc" }));
    await writeFile(join(folder, "engine.js"), ENGINE_JS);

    const { engine } = await loadRelease(folder, requireEngine(folder));
    const query = { tool: "any", params: {} };
    expect(await engine.run(query)).toEqual({ ok: true, query, result: "abc" });
  });
});
