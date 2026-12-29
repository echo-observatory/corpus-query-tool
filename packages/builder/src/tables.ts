import { CsvParseStream } from "@std/csv/parse-stream";
import { CsvStringifyStream } from "@std/csv/stringify-stream";
import { createWriteStream } from "node:fs";
import { Writable } from "node:stream";

import type { Field, Purpose, Resource } from "./descriptor";
import { purposeOf, sharingOf } from "./labels";
import type { Snapshot, SnapshotFile } from "./snapshot";

// Release column name -> snapshot field, or null for a column without values.
export type Columns = Record<string, string | null>;

// A release column, described for agents with the words of the snapshot.
export interface ReleaseField {
  name: string;
  // The snapshot field it comes from, as "resource.field": producers'
  // descriptions name fields that way
  source: string;
  type: string;
  description: string;
  purpose: Purpose;
  // Those that tell the engine how to use the field, as the snapshot
  // declares them
  constraints?: { enum?: unknown[]; required?: boolean; minimum?: number; maximum?: number };
}

// The constraints that the release keeps.
const CONSTRAINTS = ["enum", "required", "minimum", "maximum"];

function constraintsOf({ constraints = {} }: Field): ReleaseField["constraints"] {
  const kept = Object.fromEntries(Object.entries(constraints).filter(([name]) => CONSTRAINTS.includes(name)));
  return Object.keys(kept).length > 0 ? kept : undefined;
}

export interface TableSpec {
  // The release columns the engine reads, in order, and the standard fields
  // they come from. They are always written: empty when the field is not
  // declared, or may not be published.
  standard: Record<string, string>;
  // The snapshot fields the release can't do without
  needed: string[];
}

export interface ColumnSelection {
  columns: Columns;
  fields: ReleaseField[];
  // Fields left out because they are not public, and because they are there
  // for the method, as "resource.field"
  notPublic: string[];
  method: string[];
}

/**
 * Selects the release columns of a table: its standard columns first, in a
 * fixed order, then its other fields, under their own names. A release is
 * public: a field that is not public is left out, and a needed one refuses
 * the snapshot. Fields there for the method are left out too, unless all
 * fields are kept.
 */
export function selectColumns(resource: Resource, spec: TableSpec, allFields: boolean): ColumnSelection {
  const declared = resource.schema.fields;
  const selection: ColumnSelection = { columns: {}, fields: [], notPublic: [], method: [] };

  for (const name of spec.needed) {
    const field = declared.find((f) => f.name === name);
    if (!field) throw new Error(`The snapshot's "${resource.name}" resource has no "${name}" field.`);
    if (sharingOf(resource, field) !== "public") {
      throw new Error(
        `The field "${resource.name}.${name}" is not labelled public: a release is public, and it needs this field.`,
      );
    }
  }

  const standardFields = Object.values(spec.standard);
  const keep = (from: string, to: string) => {
    const field = declared.find((f) => f.name === from);
    if (!field) return null;
    const source = `${resource.name}.${from}`;
    if (sharingOf(resource, field) !== "public") {
      selection.notPublic.push(source);
      return null;
    }
    const purpose = purposeOf(resource, field);
    if (purpose === "method" && !allFields && !spec.needed.includes(from)) {
      selection.method.push(source);
      return null;
    }
    const constraints = constraintsOf(field);
    selection.fields.push({
      name: to,
      source,
      type: field.type,
      description: field.description,
      purpose,
      ...(constraints && { constraints }),
    });
    return from;
  };

  for (const [to, from] of Object.entries(spec.standard)) {
    selection.columns[to] = keep(from, to);
  }
  for (const field of declared) {
    if (standardFields.includes(field.name)) continue;
    if (field.name in spec.standard) {
      throw new Error(
        `The field "${resource.name}.${field.name}" has the name of a release column, which another field fills.`,
      );
    }
    const from = keep(field.name, field.name);
    if (from !== null) selection.columns[field.name] = from;
  }
  return selection;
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
 * given columns. Values are copied as they are. Returns the ids of the rows.
 */
export async function convertTable(
  snapshot: Snapshot,
  source: SnapshotFile,
  target: string,
  columns: Columns,
): Promise<string[]> {
  const entries = Object.entries(columns);
  const ids: string[] = [];
  await readTable(snapshot, source)
    .pipeThrough(
      new TransformStream<Record<string, string>, Record<string, string>>({
        transform(row, controller) {
          ids.push(row.id);
          controller.enqueue(
            Object.fromEntries(entries.map(([to, from]) => [to, from === null ? "" : (row[from] ?? "")])),
          );
        },
      }),
    )
    .pipeThrough(new CsvStringifyStream({ columns: Object.keys(columns) }))
    .pipeThrough(new TextEncoderStream())
    .pipeTo(Writable.toWeb(createWriteStream(target)));
  return ids;
}
