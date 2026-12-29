import { describe, expect, it } from "vitest";

import type { CorpusField } from "@corpus-query-tool/engine";

import { formatValue, getClaimFields, getFieldLabel, getValueLabel } from "../fields";

function field(name: string, use: CorpusField["use"], table: CorpusField["table"] = "claims"): CorpusField {
  const param = table === "claims" ? name : `actor_${name}`;
  return { table, name, param, type: "string", use, values: [], description: "", source: "" };
}

describe("getFieldLabel and getValueLabel", () => {
  it("label fields after their params, and claims without a value", () => {
    expect(getFieldLabel("actor_kind")).toBe("Actor kind");
    expect(getValueLabel("actor_kind", "person")).toBe("person");
    expect(getValueLabel("articulation", "none")).toBe("No articulation");
  });
});

describe("getClaimFields", () => {
  it("sorts the fields of claims into a short version, categories and texts", () => {
    const fields = [
      field("text_short", "search"),
      field("articulation", "filter"),
      field("context", "search"),
      field("score", "result"),
      field("kind", "filter", "actors"),
    ];
    const { short, categories, texts } = getClaimFields(fields);
    expect(short?.name).toBe("text_short");
    expect(categories.map(({ name }) => name)).toEqual(["articulation"]);
    expect(texts.map(({ name }) => name)).toEqual(["context"]);
  });
});

describe("formatValue", () => {
  it("writes values as texts, and nothing for null", () => {
    expect(formatValue(null)).toBeNull();
    expect(formatValue(false)).toBe("false");
    expect(formatValue(["a"])).toBe('["a"]');
  });
});
