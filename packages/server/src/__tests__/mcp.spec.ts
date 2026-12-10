import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import { version } from "@corpus-query-tool/server/package.json";

import { type CorpusUpdate, createMcpServer } from "../mcp";
import { echoEngine } from "./utils";

async function connect(guiUrl?: string, update?: CorpusUpdate): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createMcpServer(echoEngine, guiUrl, undefined, update).connect(serverTransport);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientTransport);
  return client;
}

describe("createMcpServer", () => {
  it("gives the version of the server package", async () => {
    expect((await connect()).getServerVersion()).toEqual({ name: "corpus-query-tool", version });
  });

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

  it("returns the canonical query and the result, without the selection", async () => {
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

  it("asks agents to give links to the user, only when results have links", async () => {
    expect((await connect("http://gui/")).getInstructions()).toContain("links");
    expect((await connect()).getInstructions()).toBeUndefined();

    const { tools } = await (await connect("http://gui/")).listTools();
    expect(tools[0].description).toMatch(/^Echoes its params\.\n\n.*link/);
  });

  it("returns engine errors as tool errors", async () => {
    const client = await connect();
    const response = await client.callTool({ name: "echo", arguments: { fail: true } });
    expect(response).toEqual({ isError: true, content: [{ type: "text", text: "Failed." }] });
  });

  it("exposes the update tool only with an update", async () => {
    const names = async (client: Client) => (await client.listTools()).tools.map(({ name }) => name);
    expect(await names(await connect())).toEqual(["echo"]);
    const update = { release: "a", pin: async () => "a" };
    expect(await names(await connect(undefined, update))).toEqual(["echo", "update_corpus"]);
  });

  it("asks agents to offer the update, only when the public URL serves another release", async () => {
    const pin = async () => "a";
    expect((await connect(undefined, { release: "a", pin })).getInstructions()).toBeUndefined();
    expect((await connect(undefined, { release: "a", otherRelease: "b", pin })).getInstructions()).toContain(
      "update_corpus",
    );
    expect((await connect("http://gui/", { release: "a", otherRelease: "b", pin })).getInstructions()).toMatch(
      /links.*\n\n.*update_corpus/s,
    );
  });

  it("pins the release that the public URL serves, and says whether to restart", async () => {
    const call = async (update: CorpusUpdate) =>
      (await connect(undefined, update)).callTool({ name: "update_corpus", arguments: {} });

    const same = await call({ release: "a", pin: async () => "a" });
    expect(same).toEqual({ content: [{ type: "text", text: "The corpus is up to date." }] });

    const other = await call({ release: "a", pin: async () => "b" });
    expect(other.isError).toBeUndefined();
    expect(other.content).toEqual([{ type: "text", text: expect.stringMatching(/\(b\).*restart/) }]);

    const failed = await call({
      release: "a",
      pin: async () => {
        throw new Error("Cannot download.");
      },
    });
    expect(failed).toEqual({ isError: true, content: [{ type: "text", text: "Cannot download." }] });
  });
});
