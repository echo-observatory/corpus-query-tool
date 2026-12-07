import { execFile } from "node:child_process";
import { copyFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { build } from "vite";
import { describe, expect, it } from "vitest";

describe("mode-a.cjs", () => {
  it("loads alone, as a single executable runs it", async () => {
    const out = await mkdtemp(join(tmpdir(), "mode-a-"));
    await build({
      root: join(import.meta.dirname, "../.."),
      logLevel: "warn",
      build: { outDir: out, emptyOutDir: false },
    });

    // Alone in an empty folder: any require() of a package would fail before
    // the script runs. Out of a single executable, it then stops.
    const folder = await mkdtemp(join(tmpdir(), "mode-a-alone-"));
    await copyFile(join(out, "mode-a.cjs"), join(folder, "mode-a.cjs"));
    const run = promisify(execFile)(process.execPath, [join(folder, "mode-a.cjs")]);
    await expect(run).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("This script only runs as the Mode A binary."),
    });
  }, 60_000);
});
