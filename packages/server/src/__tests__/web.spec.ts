import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type WebServer, startWebServer } from "../web";
import { echoEngine } from "./utils";

describe("startWebServer", () => {
  let web: WebServer;

  beforeAll(async () => {
    // A file next to the release, that must not be served
    const parent = await mkdtemp(join(tmpdir(), "web-"));
    await writeFile(join(parent, "secret.txt"), "Secret");
    const folder = join(parent, "release");
    await mkdir(join(folder, "data"), { recursive: true });
    await writeFile(join(folder, "index.html"), "<!DOCTYPE html>");
    await writeFile(join(folder, "data", "claims.csv"), "id\n");

    const manifest = {
      engine_api_version: "0.0.0",
      corpus: { id: "test", name: "Test", version: "1" },
      files: [],
      release_hash: "hash",
    };
    web = await startWebServer({ manifest, engine: echoEngine, folder });
  });

  afterAll(() => {
    web.server.close();
  });

  it("gives the URL of the GUI, under the release hash", () => {
    expect(web.guiUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/hash\/$/);
  });

  it("tells the GUI that it runs locally", async () => {
    expect(await (await fetch(`${web.guiUrl}local.json`)).json()).toEqual({ local: true });
  });

  it("serves the GUI and the release files, with their types", async () => {
    const page = await fetch(web.guiUrl);
    expect(page.headers.get("content-type")).toBe("text/html;charset=utf-8");
    expect(await page.text()).toBe("<!DOCTYPE html>");

    const data = await fetch(`${web.guiUrl}data/claims.csv`);
    expect(data.headers.get("content-type")).toBe("text/csv");
    expect(await data.text()).toBe("id\n");
  });

  it("redirects to the GUI from the release hash without a slash", async () => {
    const response = await fetch(web.guiUrl.slice(0, -1), { redirect: "manual" });
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("/hash/");
  });

  it("serves nothing outside of the release and its hash", async () => {
    const origin = new URL(web.guiUrl).origin;
    for (const path of [
      "/",
      "/other/index.html",
      "/hash/missing.csv",
      "/hash/data%2f..%2f..%2fsecret.txt",
      "/hash/%E0%A4%A",
    ]) {
      expect((await fetch(origin + path)).status, path).toBe(404);
    }
  });
});
