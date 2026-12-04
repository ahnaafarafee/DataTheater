import Papa from "papaparse";
import type { RawGrid, TextEncoding } from "../model/types";

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportError";
  }
}

/**
 * Decode CSV bytes. Valid UTF-8 is read as UTF-8 (a leading byte-order mark is dropped). Anything else
 * is read as Windows-1252, the usual encoding of older Excel exports, and says so, so the app can tell
 * the user. The same bytes always decode the same way.
 */
export function decodeCsvBytes(bytes: ArrayBuffer | Uint8Array): { text: string; encoding: "utf-8" | TextEncoding } {
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), encoding: "utf-8" };
  } catch {
    return { text: new TextDecoder("windows-1252").decode(bytes), encoding: "windows-1252" };
  }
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
  const { text, encoding } = decodeCsvBytes(bytes);
  const grid = parseCsv(text, file);
  return encoding === "utf-8" ? grid : { ...grid, encoding };
}
