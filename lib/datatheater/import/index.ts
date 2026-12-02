import { ImportError, parseCsvBytes } from "./csv";
import { MAX_BYTES } from "./limits";
import type { SheetGrid } from "./xlsx";

export { ImportError } from "./csv";
export type { SheetGrid } from "./xlsx";

function isZip(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

function isOleCompound(bytes: Uint8Array): boolean {
  const magic = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  return bytes.length >= 8 && magic.every((b, i) => bytes[i] === b);
}

function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Reject files above the product size default before reading them. */
export function checkFileSize(size: number): string | null {
  if (size <= MAX_BYTES) return null;
  return `This file is ${formatMegabytes(size)}. DataTheater currently opens files up to ${formatMegabytes(MAX_BYTES)} (a product default).`;
}

/**
 * Read a CSV or XLSX file into one grid per worksheet (a CSV has one, with no sheet name).
 * The format comes from the bytes; the file name is only kept for evidence labels.
 */
export async function readSpreadsheet(buffer: ArrayBuffer, file: string): Promise<SheetGrid[]> {
  const bytes = new Uint8Array(buffer);
  if (isZip(bytes)) {
    const { readWorkbook } = await import("./xlsx");
    const sheets = await readWorkbook(bytes, file);
    if (sheets.length === 0) throw new ImportError("This workbook has no worksheets.");
    return sheets;
  }
  if (isOleCompound(bytes)) {
    throw new ImportError("This looks like an older .xls workbook. Save it as .xlsx or .csv and try again.");
  }
  if (bytes.subarray(0, 4096).includes(0)) {
    throw new ImportError("This file is not a CSV text file or an .xlsx workbook.");
  }
  return [{ name: "", grid: parseCsvBytes(bytes, file) }];
}
