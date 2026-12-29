import { describe, expect, it } from "vitest";

import { checkFields, listFields, parseValue } from "../fields";
import { CORPUS_DESCRIPTION, field } from "./utils";

const ARTICULATION = field("articulation", "inferred_claims.articulation", "analysis", {
  constraints: { enum: ["explicit", "connected"] },
});

function fieldsOf(claims: object[], actors: object[] = []) {
  return listFields({
    claims: [...CORPUS_DESCRIPTION.fields.claims, ...claims] as never,
    actors: [...CORPUS_DESCRIPTION.fields.actors, ...actors] as never,
  });
}

describe("listFields", () => {
  it("lists the fields beyond the standard columns, with their params and uses", () => {
    const fields = fieldsOf(
      [ARTICULATION, field("context", "inferred_claims.context"), { ...field("score", "s"), type: "number" }],
      [{ ...field("active", "inferred_actors.active"), type: "boolean" }],
    );
    expect(fields.map(({ table, name, param, use, values }) => ({ table, name, param, use, values }))).toEqual([
      {
        table: "claims",
        name: "articulation",
        param: "articulation",
        use: "filter",
        values: ["explicit", "connected"],
      },
      { table: "claims", name: "context", param: "context", use: "search", values: [] },
      { table: "claims", name: "score", param: "score", use: "result", values: [] },
      { table: "actors", name: "kind", param: "actor_kind", use: "filter", values: ["person", "organisation"] },
      { table: "actors", name: "active", param: "actor_active", use: "filter", values: ["false", "true"] },
    ]);
  });
});

describe("checkFields", () => {
  it("accepts fields with names of their own", () => {
    expect(checkFields(fieldsOf([ARTICULATION]))).toBeNull();
  });

  it("refuses a field named after a param of the tools", () => {
    expect(checkFields(fieldsOf([field("sort", "inferred_claims.sort")]))).toBe(
      'The field "inferred_claims.sort" would be the param "sort", which the tools already have. ' +
        "Rename it in the snapshot.",
    );
    expect(checkFields(fieldsOf([field("cluster", "inferred_claims.cluster")]))).toMatch(/param "cluster"/);
  });

  it("refuses two fields with the same param", () => {
    const fields = fieldsOf(
      [field("actor_role", "inferred_claims.actor_role")],
      [field("role", "inferred_actors.role")],
    );
    expect(checkFields(fields)).toBe(
      'The fields "inferred_claims.actor_role" and "inferred_actors.role" would both be the param "actor_role". ' +
        "Rename one of them in the snapshot.",
    );
  });

  it("refuses a filter with the value that stands for none", () => {
    const stance = field("stance", "inferred_claims.stance", "analysis", { constraints: { enum: ["for", "none"] } });
    expect(checkFields(fieldsOf([stance]))).toMatch(/^The field "inferred_claims.stance" has the value "none"/);
  });
});

describe("parseValue", () => {
  it("reads values by type, and empty cells as null", () => {
    expect(parseValue("string", "")).toBeNull();
    expect(parseValue("string", undefined)).toBeNull();
    expect(parseValue("string", "1")).toBe("1");
    expect(parseValue("integer", "3")).toBe(3);
    expect(parseValue("number", "0.5")).toBe(0.5);
    expect(parseValue("boolean", "True")).toBe(true);
    expect(parseValue("boolean", "0")).toBe(false);
    expect(parseValue("array", '["a"]')).toEqual(["a"]);
    expect(parseValue("date", "2020-01-01")).toBe("2020-01-01");
  });
});
