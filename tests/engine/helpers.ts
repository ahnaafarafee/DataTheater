import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildTheater } from "@/lib/datatheater/build";
import { parseCsv, parseCsvBytes } from "@/lib/datatheater/import/csv";
import { gridToTable } from "@/lib/datatheater/import/table";
import type { Mapping, TheaterModel } from "@/lib/datatheater/model/types";

export function sampleBytes(name: string): Uint8Array {
  return readFileSync(join(process.cwd(), "public", "samples", name));
}

export function tableFromText(text: string, file = "test.csv") {
  return gridToTable(parseCsv(text, file));
}

export function modelFromText(text: string, mapping: Mapping, file = "test.csv"): TheaterModel {
  const result = buildTheater("Test", tableFromText(text, file), mapping);
  if (!result.ok) throw new Error(`Build failed: ${result.issues.map((i) => i.code).join(", ")}`);
  return result.model;
}

export function modelFromSample(name: string, mapping: Mapping): TheaterModel {
  const result = buildTheater("Test", gridToTable(parseCsvBytes(sampleBytes(name), name)), mapping);
  if (!result.ok) throw new Error(`Build failed: ${result.issues.map((i) => i.code).join(", ")}`);
  return result.model;
}
