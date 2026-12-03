import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Link from "next/link";
import StagePreview from "@/components/home/StagePreview";
import { buildTheater } from "@/lib/datatheater/build";
import { readSpreadsheet } from "@/lib/datatheater/import";
import { gridToTable } from "@/lib/datatheater/import/table";
import type { DatasetType, TheaterModel } from "@/lib/datatheater/model/types";
import { findSample, SAMPLES } from "@/lib/datatheater/samples";

const KIND: Record<DatasetType, string> = {
  event: "Events",
  relationship: "Connections",
  transaction: "Transfers",
};

/** The supplies sample, read at build time through the same reader and engine as any upload. */
async function previewModel(): Promise<TheaterModel | null> {
  "use cache";
  const sample = findSample("supplies");
  if (!sample) return null;
  const bytes = await readFile(join(process.cwd(), "public", sample.path));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const [first] = await readSpreadsheet(buffer, sample.fileName);
  const result = buildTheater(sample.title, gridToTable(first.grid), sample.mapping);
  return result.ok ? result.model : null;
}

export default async function Home() {
  const preview = await previewModel();
  return (
    <main className="home">
      <header className="home__bar">
        <Link href="/" className="brand">
          <span className="mark" aria-hidden="true">
            D
          </span>
          DataTheater
        </Link>
      </header>

      <section className="home__hero" aria-labelledby="home-title">
        <div className="home__copy">
          <h1 id="home-title" className="home__pitch">
            Open a spreadsheet and watch its rows play out on a small stage.
          </h1>
          <p className="home__lead">Every caption is linked to the row it came from.</p>
          <div className="home__actions">
            <a className="button button--primary" href="#samples-heading">
              Play a sample
            </a>
            <Link className="button" href="/studio">
              Upload a spreadsheet
            </Link>
          </div>
          <p className="home__note">Files are read inside this browser tab. Their contents are never uploaded.</p>
        </div>
        {preview && <StagePreview model={preview} />}
      </section>

      <section aria-labelledby="samples-heading" className="home__samples">
        <h2 id="samples-heading">Play a sample</h2>
        <ul className="sample-list">
          {SAMPLES.map((s) => (
            <li key={s.id} className="sample-card">
              <p className="sample-card__kind">{KIND[s.mapping.type]}</p>
              <h3>{s.title}</h3>
              <p className="sample-card__summary">{s.summary}</p>
              <div className="sample-card__actions">
                <Link className="button" href={`/studio?sample=${s.id}`}>
                  Play
                </Link>
                <a className="text-link" href={s.path} download={s.fileName}>
                  Download {s.fileName}
                </a>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
