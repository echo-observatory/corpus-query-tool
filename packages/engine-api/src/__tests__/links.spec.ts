import { describe, expect, it } from "vitest";

import { decodeLink, encodeLink } from "../links";

describe("encodeLink", () => {
  it("writes the tool first, then params in order, as strings", () => {
    const hash = encodeLink({ query: { tool: "search_claims", params: { offset: 0, limit: 20 } } });
    expect(hash).toBe("#?tool=search_claims&offset=0&limit=20");
  });

  it("writes lists as repeated keys", () => {
    const hash = encodeLink({ query: { tool: "search_claims", params: { actor: ["actor-1", "actor-2"] } } });
    expect(hash).toBe("#?tool=search_claims&actor=actor-1&actor=actor-2");
  });

  it("writes the release last", () => {
    const hash = encodeLink({ query: { tool: "describe_corpus", params: {} }, release: "abc" });
    expect(hash).toBe("#?tool=describe_corpus&release=abc");
  });

  it("escapes special characters", () => {
    const hash = encodeLink({ query: { tool: "search_claims", params: { text: "a&b=c #d" } } });
    expect(hash).toBe("#?tool=search_claims&text=a%26b%3Dc+%23d");
  });
});

describe("decodeLink", () => {
  it("reads a single key as a string, and a repeated key as a list", () => {
    const link = decodeLink("#?tool=search_claims&text=harbour&actor=actor-1&actor=actor-2&limit=20");
    expect(link).toEqual({
      query: {
        tool: "search_claims",
        params: { text: "harbour", actor: ["actor-1", "actor-2"], limit: "20" },
      },
    });
  });

  it("reads the release apart from the params", () => {
    expect(decodeLink("#?tool=describe_corpus&release=abc")).toEqual({
      query: { tool: "describe_corpus", params: {} },
      release: "abc",
    });
  });

  it("returns null without a tool", () => {
    expect(decodeLink("")).toBeNull();
    expect(decodeLink("#?offset=0")).toBeNull();
  });

  it("reads back what encodeLink writes", () => {
    const link = {
      query: { tool: "search_claims", params: { text: "a&b=c #d é", actor: ["x", "y"], offset: "0" } },
      release: "abc",
    };
    expect(decodeLink(encodeLink(link))).toEqual(link);
  });
});
