import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { buildTheater } from "@/lib/datatheater/build";
import { readSpreadsheet } from "@/lib/datatheater/import";
import { gridToTable } from "@/lib/datatheater/import/table";
import { countOf } from "@/lib/datatheater/model/format";
import type { DatasetType, RawTable, TheaterModel } from "@/lib/datatheater/model/types";
import { profileTable } from "@/lib/datatheater/profile/candidates";
import { LARGER_SAMPLES, PUBLIC_DATASETS, SAMPLES, type PublicDataset } from "@/lib/datatheater/samples";

/** One bundled file as Home lists it. */
export interface ShelfFile {
  id: string;
  title: string;
  note?: string;
  fileName: string;
  /** Path under /public, for the download link. */
  path: string;
  /** A small sample opens the theater at once. A larger file opens on the mapping screen, like an upload. */
  opens: "theater" | "mapping";
  href: string;
  /** "3 records · 2 names · 3 dates", counted by the engine from the file. */
  facts: string;
  /** Column headers as written in the file. */
  headers: string[];
  /** Where a public dataset came from, and its licence. */
  source?: PublicDataset["source"];
  licence?: PublicDataset["licence"];
}

export type Shelves = Record<DatasetType, ShelfFile[]>;

async function readTable(path: string, fileName: string): Promise<RawTable> {
  const bytes = await readFile(join(process.cwd(), "public", path));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const [first] = await readSpreadsheet(buffer, fileName);
  return gridToTable(first.grid);
}

function factsLine(table: RawTable, model: TheaterModel | null): string {
  const parts = [countOf(table.records.length, "record", "records")];
  if (model) {
    parts.push(countOf(model.entities.length, "name", "names"));
    const moments = model.moments.length;
    const years = model.moments[0]?.time.precision === "year";
    parts.push(moments === 0 ? "no dates" : countOf(moments, years ? "year" : "date", years ? "years" : "dates"));
  }
  return parts.join(" · ");
}

/**
 * Every bundled file, read at build time through the same reader, profiler, and engine as an upload.
 * A larger file has no mapping, so it is listed under the structure the profiler suggests for it, which is
 * also what its mapping screen suggests. A small sample is listed under its preset mapping's structure.
 * In each structure the larger files come first.
 */
export async function loadShelves(): Promise<Shelves> {
  "use cache";
  cacheLife("max");
  const shelves: Shelves = { event: [], relationship: [], transaction: [] };

  for (const file of LARGER_SAMPLES) {
    const table = await readTable(file.path, file.fileName);
    const suggested = profileTable(table).candidates[0]?.mapping;
    // A file the profiler cannot read would not show what an upload gets, so it is not listed.
    if (!suggested) continue;
    const built = buildTheater(file.title, table, suggested);
    shelves[suggested.type].push({
      id: file.id,
      title: file.title,
      note: file.note,
      fileName: file.fileName,
      path: file.path,
      opens: "mapping",
      href: `/studio?file=${file.id}`,
      facts: factsLine(table, built.ok ? built.model : null),
      headers: table.columns.map((c) => c.display),
    });
  }

  for (const sample of SAMPLES) {
    const table = await readTable(sample.path, sample.fileName);
    const built = buildTheater(sample.title, table, sample.mapping);
    shelves[sample.mapping.type].push({
      id: sample.id,
      title: sample.title,
      fileName: sample.fileName,
      path: sample.path,
      opens: "theater",
      href: `/studio?sample=${sample.id}`,
      facts: factsLine(table, built.ok ? built.model : null),
      headers: table.columns.map((c) => c.display),
    });
  }
  return shelves;
}

/**
 * The public datasets, read at build time through the same reader as an upload. They are listed together,
 * not under a structure, so the line counts only what any table has: records and columns.
 */
export async function loadPublicDatasets(): Promise<ShelfFile[]> {
  "use cache";
  cacheLife("max");
  const files: ShelfFile[] = [];
  for (const file of PUBLIC_DATASETS) {
    const table = await readTable(file.path, file.fileName);
    files.push({
      id: file.id,
      title: file.title,
      note: file.note,
      fileName: file.fileName,
      path: file.path,
      opens: "mapping",
      href: `/studio?file=${file.id}`,
      facts: [
        countOf(table.records.length, "record", "records"),
        countOf(table.columns.length, "column", "columns"),
      ].join(" · "),
      headers: table.columns.map((c) => c.display),
      source: file.source,
      licence: file.licence,
    });
  }
  return files;
}
