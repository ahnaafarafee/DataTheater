import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { loadPublicDatasets, loadShelves } from "@/components/home/shelves";
import StagePreview from "@/components/home/StagePreview";
import Structures, { FileRow } from "@/components/home/Structures";
import { buildTheater } from "@/lib/datatheater/build";
import { readSpreadsheet } from "@/lib/datatheater/import";
import { gridToTable } from "@/lib/datatheater/import/table";
import type { TheaterModel } from "@/lib/datatheater/model/types";
import { findSample } from "@/lib/datatheater/samples";

/** The supplies sample, read at build time through the same reader and engine as any upload. */
async function previewModel(): Promise<TheaterModel | null> {
  "use cache";
  // The bundled files only change with a deploy.
  cacheLife("max");
  const sample = findSample("supplies");
  if (!sample) return null;
  const bytes = await readFile(join(process.cwd(), "public", sample.path));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const [first] = await readSpreadsheet(buffer, sample.fileName);
  const result = buildTheater(sample.title, gridToTable(first.grid), sample.mapping);
  return result.ok ? result.model : null;
}

export default async function Home() {
  const [preview, shelves, datasets] = await Promise.all([previewModel(), loadShelves(), loadPublicDatasets()]);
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
        <div className="home__samples-head">
          <h2 id="samples-heading">Three kinds of table</h2>
          <p className="home__samples-lead">
            DataTheater reads events, relationships, and transactions. Other kinds of table, such as population by
            country and year, aren’t supported yet. Small samples play at once; larger files open on the mapping
            screen first, as your own file would.
          </p>
        </div>
        <Structures shelves={shelves} />
      </section>

      <section aria-labelledby="datasets-heading" className="home__samples">
        <div className="home__samples-head">
          <h2 id="datasets-heading">Try these datasets</h2>
          <p className="home__samples-lead">
            Real spreadsheets from public sources, not made for DataTheater. Each opens on the mapping screen with
            DataTheater’s own suggestion, exactly as your upload would, and you decide what the columns mean.
          </p>
        </div>
        <ul className="files" aria-labelledby="datasets-heading">
          {datasets.map((file) => (
            <FileRow key={file.id} file={file} />
          ))}
        </ul>
      </section>
    </main>
  );
}
