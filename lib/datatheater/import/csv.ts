import Papa from "papaparse";
import type { RawGrid } from "../model/types";

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportError";
  }
}

/** Decode UTF-8 bytes. The decoder drops a leading byte-order mark. */
export function decodeUtf8(bytes: ArrayBuffer | Uint8Array): string {
  return new TextDecoder("utf-8").decode(bytes);
}

/**
 * Parse CSV text into a grid. Each logical record (a quoted line break does not
 * start a new record) gets a stable reference: the first line is record 1.
 * Blank records are kept here so numbering never shifts; `gridToTable` skips them.
 */
export function parseCsv(text: string, file: string): RawGrid {
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const result = Papa.parse<string[]>(input, { header: false, skipEmptyLines: false });

  const quoteError = result.errors.find((e) => e.type === "Quotes");
  if (quoteError) {
    const record = (quoteError.row ?? 0) + 1;
    throw new ImportError(
      `A quoted value that starts in record ${record} is never closed. Check for a missing closing quote (").`,
    );
  }

  return {
    file,
    rows: result.data.map((fields, index) => ({
      ref: { kind: "csv", file, record: index + 1 },
      cells: fields.map((text) => ({ text })),
    })),
  };
}

export function parseCsvBytes(bytes: ArrayBuffer | Uint8Array, file: string): RawGrid {
  return parseCsv(decodeUtf8(bytes), file);
}
