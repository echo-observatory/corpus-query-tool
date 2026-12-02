import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import type { Engine } from "@corpus-query-tool/engine-api";

import { createMcpServer } from "../mcp";

// An engine with one tool, that echoes its params, or fails on "fail".
const engine: Engine = {
  describe: () => [
    {
      name: "echo",
      description: "Echoes its params.",
      inputSchema: { type: "object", properties: { fail: { type: "boolean" } } },
    },
  ],
  run: async (query) =>
    query.params.fail ? { ok: false, query, error: "Failed." } : { ok: true, query, result: { echo: query.params } },
};

async function connect(): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createMcpServer(engine).connect(serverTransport);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientTransport);
  return client;
}

describe("createMcpServer", () => {
  it("lists the engine's tools", async () => {
    const client = await connect();
    expect(await client.listTools()).toEqual({
      tools: [
        {
          name: "echo",
          description: "Echoes its params.",
          inputSchema: { type: "object", properties: { fail: { type: "boolean" } } },
        },
      ],
    });
  });

  it("returns the canonical query and the result", async () => {
    const client = await connect();
    const response = await client.callTool({ name: "echo", arguments: { a: 1 } });
    expect(response).toEqual({
      content: [
        {
          type: "text",
          text: JSON.stringify({ query: { tool: "echo", params: { a: 1 } }, result: { echo: { a: 1 } } }),
        },
      ],
    });
  });

  it("returns engine errors as tool errors", async () => {
    const client = await connect();
    const response = await client.callTool({ name: "echo", arguments: { fail: true } });
    expect(response).toEqual({ isError: true, content: [{ type: "text", text: "Failed." }] });
  });
});
