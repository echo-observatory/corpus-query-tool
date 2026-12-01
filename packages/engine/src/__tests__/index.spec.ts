import { describe, expect, it } from "vitest";

import { createEngine } from "../index";
import { hostOf } from "./utils";

describe("createEngine", () => {
  it("fails on a broken release", async () => {
    const files = {
      "data/actors.csv": "id,name,kind\n",
      "data/claims.csv": "id,actor,text,from,to\nclaim-1,nobody,Text.,,\n",
    };
    await expect(createEngine(hostOf(files))).rejects.toThrow('Claim "claim-1" has an unknown actor "nobody".');
  });
});
