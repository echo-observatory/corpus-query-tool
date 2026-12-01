import { CsvParseStream } from "@std/csv/parse-stream";

/**
 * Parses a CSV byte stream (UTF-8, with a header row) into rows keyed by the
 * header names.
 */
export function parseCsv(stream: ReadableStream<Uint8Array<ArrayBuffer>>): ReadableStream<Record<string, string>> {
  return stream.pipeThrough(new TextDecoderStream()).pipeThrough(new CsvParseStream({ skipFirstRow: true }));
}
