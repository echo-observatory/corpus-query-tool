import { CsvParseStream } from "@std/csv/parse-stream";
import { CsvStringifyStream } from "@std/csv/stringify-stream";
import { createWriteStream } from "node:fs";
import { Writable } from "node:stream";

import type { Field } from "./descriptor";
import type { Snapshot, SnapshotFile } from "./snapshot";

// Snapshot column name -> release column name.
export type Columns = Record<string, string>;

/**
 * Lists the release columns of a table: its standard fields first, renamed,
 * in a fixed order, then its flex fields, unchanged. Standard fields mapped
 * to null are dropped.
 */
export function columnsOf(fields: Field[], standard: Record<string, string | null>): Columns {
  const columns: Columns = {};
  for (const [from, to] of Object.entries(standard)) {
    if (to) columns[from] = to;
  }
  for (const field of fields) {
    if (!(field.name in standard)) columns[field.name] = field.name;
  }
  return columns;
}

/**
 * Describes the release columns, with the types and descriptions of the
 * snapshot. Columns the snapshot does not declare are left out.
 */
export function describeColumns(fields: Field[], columns: Columns): Field[] {
  const described: Field[] = [];
  for (const [from, to] of Object.entries(columns)) {
    const field = fields.find((f) => f.name === from);
    if (field) described.push({ name: to, type: field.type, description: field.description });
  }
  return described;
}

/**
 * Reads the rows of a snapshot table, keyed by column name.
 */
export function readTable(snapshot: Snapshot, source: SnapshotFile): ReadableStream<Record<string, string>> {
  return snapshot
    .readFile(source)
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(new CsvParseStream({ skipFirstRow: true }));
}

/**
 * Copies a snapshot table to a release CSV file, keeping and renaming the
 * given columns. Values are copied as they are.
 */
export async function convertTable(
  snapshot: Snapshot,
  source: SnapshotFile,
  target: string,
  columns: Columns,
): Promise<void> {
  const entries = Object.entries(columns);
  await readTable(snapshot, source)
    .pipeThrough(
      new TransformStream<Record<string, string>, Record<string, string>>({
        transform(row, controller) {
          // A missing column, like undeclared dates, gives empty values.
          controller.enqueue(Object.fromEntries(entries.map(([from, to]) => [to, row[from] ?? ""])));
        },
      }),
    )
    .pipeThrough(new CsvStringifyStream({ columns: Object.values(columns) }))
    .pipeThrough(new TextEncoderStream())
    .pipeTo(Writable.toWeb(createWriteStream(target)));
}
