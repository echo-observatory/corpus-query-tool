import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startDevServer } from "../dev";
import { echoEngine } from "./utils";

const release = {
  manifest: {
    engine_api_version: "0.0.0",
    corpus: { id: "test", name: "Test", version: "1" },
    files: [],
    release_hash: "hash",
  },
  engine: echoEngine,
  folder: "unused",
};

describe("startDevServer", () => {
  let server: Awaited<ReturnType<typeof startDevServer>>;
  let url: string;

  beforeAll(async () => {
    server = await startDevServer({ release, port: 0, guiUrl: "http://gui/" });
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  async function connect(): Promise<Client> {
    const client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${url}/mcp`)));
    return client;
  }

  it("lists the engine's tools over HTTP", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(["echo"]);
  });

  it("runs queries over HTTP, with links to the GUI", async () => {
    const client = await connect();
    const response = await client.callTool({ name: "echo", arguments: { a: 1 } });
    expect(response).toEqual({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            link: "http://gui/#?tool=echo&a=1",
            query: { tool: "echo", params: { a: 1 } },
            result: { echo: { a: 1 } },
          }),
        },
      ],
    });
  });

  it("rejects when the port is already used", async () => {
    const { port } = server.address() as AddressInfo;
    await expect(startDevServer({ release, port })).rejects.toThrow("EADDRINUSE");
  });

  it("answers 404 outside /mcp", async () => {
    const response = await fetch(`${url}/other`);
    expect(response.status).toBe(404);
  });
});
