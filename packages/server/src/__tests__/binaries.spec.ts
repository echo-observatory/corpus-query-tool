import { execFile } from "node:child_process";
import { copyFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { build } from "vite";
import { describe, expect, it } from "vitest";

describe.each(["A", "B"])("the main script of Mode %s", (mode) => {
  it("loads alone, as a single executable runs it", async () => {
    const out = await mkdtemp(join(tmpdir(), "binary-"));
    await build({
      root: join(import.meta.dirname, "../.."),
      logLevel: "warn",
      build: { outDir: out, ssr: `src/mode${mode}.ts` },
    });

    // Alone in an empty folder: any require() of a package would fail before
    // the script runs. Out of a single executable, it then stops.
    const folder = await mkdtemp(join(tmpdir(), "binary-alone-"));
    await copyFile(join(out, `mode${mode}.cjs`), join(folder, "main.cjs"));
    const run = promisify(execFile)(process.execPath, [join(folder, "main.cjs")]);
    await expect(run).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining(`This script only runs as the Mode ${mode} binary.`),
    });
  }, 60_000);
});
