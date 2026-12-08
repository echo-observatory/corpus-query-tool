import { execFile } from "node:child_process";
import { copyFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { build } from "vite";
import { describe, expect, it } from "vitest";

// What each script says when it runs alone, with no release nor URL
const ERRORS = {
  A: "is not a release folder",
  B: "Give the public URL of one corpus.",
};

describe.each(["A", "B"] as const)("the main script of Mode %s", (mode) => {
  it("loads alone, as a single executable or a bundle runs it", async () => {
    const out = await mkdtemp(join(tmpdir(), "binary-"));
    await build({
      root: join(import.meta.dirname, "../.."),
      logLevel: "warn",
      build: { outDir: out, ssr: `src/mode${mode}.ts` },
    });

    // Alone in an empty folder: any require() of a package would fail before
    // the script runs. With nothing to serve, it then stops.
    const folder = await mkdtemp(join(tmpdir(), "binary-alone-"));
    await copyFile(join(out, `mode${mode}.cjs`), join(folder, "main.cjs"));
    const run = promisify(execFile)(process.execPath, [join(folder, "main.cjs")]);
    await expect(run).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining(ERRORS[mode]),
    });
  }, 60_000);
});
