import { describe, expect, it } from "vitest";

import { getReleaseHash, sha256 } from "../manifest";

describe("sha256", () => {
  it("gives lowercase hex", async () => {
    expect(await sha256(new TextEncoder().encode("Hello"))).toBe(
      "185f8db32271fe25f561a6fc938b2e264306ec304eda518007d1764826381969",
    );
  });
});

describe("getReleaseHash", () => {
  it("hashes the lines of the files, sorted by path", async () => {
    const files = [
      { path: "b.txt", checksum: "2" },
      { path: "a.txt", checksum: "1" },
    ];
    // printf 'a.txt 1\nb.txt 2\n' | sha256sum
    expect(await getReleaseHash(files)).toBe("aa7c53e1924b3ed403aa6fad8ae0015cb2dc3d88611217d8f5c54e6e91ebe30d");
  });
});
