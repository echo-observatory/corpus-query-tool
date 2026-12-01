import { describe, expect, it } from "vitest";

import { parseCsv } from "../csv";
import { streamOf } from "./utils";

async function parse(text: string, chunkSize?: number): Promise<Record<string, string>[]> {
  const rows: Record<string, string>[] = [];
  const reader = parseCsv(streamOf(text, chunkSize)).getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    rows.push(value);
  }
  return rows;
}

const CSV = 'id,name,text\na,Élodie,"Says ""hello"",\nthen leaves."\nb,Bob,\n';
const ROWS = [
  { id: "a", name: "Élodie", text: 'Says "hello",\nthen leaves.' },
  { id: "b", name: "Bob", text: "" },
];

describe("parseCsv", () => {
  it("returns rows keyed by header, with quoted values", async () => {
    expect(await parse(CSV)).toEqual(ROWS);
  });

  it("returns the same rows when the stream is split byte by byte", async () => {
    expect(await parse(CSV, 1)).toEqual(ROWS);
  });
});
