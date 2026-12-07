import { copyFile, mkdtemp } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { describe, expect, it } from "vitest";

import type { Engine, Query } from "@corpus-query-tool/engine-api";

import { createEngine } from "../index";
import { MAP_FILES, hostOf } from "./utils";

const FILES = {
  ...MAP_FILES,
  "data/actors.csv": "id,name,kind\nactor-1,Alice,person\n",
  "data/claims.csv": "id,actor,text,from,to\nclaim-1,actor-1,Text.,,\n",
};

describe("engine.js", () => {
  it("loads alone with require(), as Mode B loads it, and gives the same results", async () => {
    const out = await mkdtemp(join(tmpdir(), "engine-"));
    await build({
      root: join(import.meta.dirname, "../.."),
      logLevel: "warn",
      build: { outDir: out, emptyOutDir: false },
    });

    // Alone in an empty folder: any import of a package would fail.
    const folder = await mkdtemp(join(tmpdir(), "engine-alone-"));
    await copyFile(join(out, "engine.js"), join(folder, "engine.js"));
    const bundle = createRequire(import.meta.url)(join(folder, "engine.js")) as {
      createEngine: (host: ReturnType<typeof hostOf>) => Promise<Engine>;
    };

    const query: Query = { tool: "search_claims", params: { text: "text" } };
    const bundled = await bundle.createEngine(hostOf(FILES));
    const engine = await createEngine(hostOf(FILES));
    expect(await bundled.run(query)).toEqual(await engine.runAny(query));
    expect(bundled.describe()).toEqual(engine.describe());
  }, 60_000);
});
