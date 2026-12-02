import Link from "next/link";
import { SAMPLES } from "@/lib/datatheater/samples";

export default function Home() {
  return (
    <main className="home">
      <header className="home__hero">
        <p className="home__brand">DataTheater</p>
        <h1 className="home__pitch">
          Open a spreadsheet and watch its rows play out on a small stage, with every caption linked to the row it
          came from.
        </h1>
        <div className="home__actions">
          <a className="button button--primary" href="#samples-heading">
            Play a sample
          </a>
          <Link className="button" href="/studio">
            Upload a spreadsheet
          </Link>
        </div>
        <p className="home__note">Files are read inside this browser tab. Their contents are never uploaded.</p>
      </header>

      <section aria-labelledby="samples-heading" className="home__samples">
        <h2 id="samples-heading">Play a sample</h2>
        <ul className="sample-list">
          {SAMPLES.map((s) => (
            <li key={s.id} className="sample-card">
              <h3>{s.title}</h3>
              <p>{s.summary}</p>
              <div className="sample-card__actions">
                <Link className="button button--primary" href={`/studio?sample=${s.id}`}>
                  Play
                </Link>
                <a className="button" href={s.path} download={s.fileName}>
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
