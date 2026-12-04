import Link from "next/link";
import { ROLE_LABELS } from "@/lib/datatheater/model/format";
import type { DatasetType, Role } from "@/lib/datatheater/model/types";
import { OPTIONAL_ROLES, REQUIRED_ROLES } from "@/lib/datatheater/validate/validate";
import type { ShelfFile, Shelves } from "./shelves";

/** The three structures DataTheater reads, with the names the mapping screen uses. */
const STRUCTURES: { type: DatasetType; name: string; what: string }[] = [
  { type: "event", name: "Events", what: "Who did what, and when." },
  { type: "relationship", name: "Relationships", what: "Who is connected to whom, with or without dates." },
  { type: "transaction", name: "Transactions", what: "Who sent how much to whom, and when." },
];

/** Home: each supported structure with the columns it reads and every bundled file of that kind. */
export default function Structures({ shelves }: { shelves: Shelves }) {
  return (
    <ol className="structures">
      {STRUCTURES.map(({ type, name, what }) => (
        <li key={type} className="structure">
          <div className="structure__about">
            <Mark type={type} />
            <h3 id={`structure-${type}`} className="structure__name">
              {name}
            </h3>
            <p className="structure__what">{what}</p>
            <dl className="structure__roles">
              <div>
                <dt>Required columns</dt>
                <dd>
                  <Roles roles={REQUIRED_ROLES[type]} />
                </dd>
              </div>
              <div>
                <dt>Optional columns</dt>
                <dd>
                  <Roles roles={OPTIONAL_ROLES[type]} optional />
                </dd>
              </div>
            </dl>
          </div>
          <ul className="files" aria-labelledby={`structure-${type}`}>
            {shelves[type].map((file) => (
              <FileRow key={file.id} file={file} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function Roles({ roles, optional = false }: { roles: Role[]; optional?: boolean }) {
  return (
    <ul className="roles">
      {roles.map((role) => (
        <li key={role} className={`role${optional ? " role--optional" : ""}`}>
          {ROLE_LABELS[role]}
        </li>
      ))}
    </ul>
  );
}

export function FileRow({ file }: { file: ShelfFile }) {
  const titleId = `file-${file.id}`;
  return (
    <li className="file">
      <div className="file__text">
        <h4 id={titleId} className="file__title">
          {file.title}
        </h4>
        <p className="file__facts">{file.facts}</p>
        <ul className="file__headers" aria-label="Columns">
          {file.headers.map((header, i) => (
            <li key={i}>{header}</li>
          ))}
        </ul>
        {file.note && <p className="file__note">{file.note}</p>}
        {file.source && file.licence && (
          <p className="file__source">
            Source: <a href={file.source.url}>{file.source.name}</a> · Licence:{" "}
            <a href={file.licence.url}>{file.licence.name}</a>
          </p>
        )}
      </div>
      <div className="file__actions">
        <Link className="button" href={file.href} aria-describedby={titleId}>
          {file.opens === "theater" ? "Play" : "Map and play"}
        </Link>
        <a className="file__download" href={file.path} download={file.fileName} aria-label={`Download ${file.fileName}`}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M8 2.5v7.5M4.75 6.75 8 10l3.25-3.25M3 13.5h10" />
          </svg>
          {file.fileName}
        </a>
      </div>
    </li>
  );
}

/** A small figure in the stage's own shape and colors. */
function Person({ x, color }: { x: number; color: string }) {
  return (
    <g transform={`translate(${x} 16) scale(0.55)`}>
      <ellipse className="mark__shadow" cy={46} rx={30} ry={8} />
      <path d="M -24 44 Q -24 8 0 8 Q 24 8 24 44 Z" fill={color} />
      <circle cy={-10} r={15} fill={color} />
    </g>
  );
}

/** How each structure looks on stage, drawn with the stage's marks. */
function Mark({ type }: { type: DatasetType }) {
  return (
    <svg className="structure__mark" viewBox="0 0 120 48" width="120" height="48" aria-hidden="true">
      {type === "event" && (
        <>
          <Person x={20} color="#3f9fd0" />
          <line className="mark__connector" x1={40} y1={27} x2={74} y2={27} />
          <rect className="mark__area" x={78} y={13} width={38} height={28} rx={6} />
        </>
      )}
      {type === "relationship" && (
        <>
          <Person x={18} color="#e07856" />
          <line className="mark__line" x1={36} y1={27} x2={84} y2={27} />
          <Person x={102} color="#5fae80" />
        </>
      )}
      {type === "transaction" && (
        <>
          <Person x={18} color="#e3b23c" />
          <line className="mark__trail" x1={36} y1={27} x2={78} y2={27} />
          <path className="mark__arrow" d="M 77 22 L 86 27 L 77 32 Z" />
          <rect className="token__box" x={47} y={20} width={16} height={14} rx={3} />
          <line className="token__tape" x1={47} y1={27} x2={63} y2={27} />
          <Person x={102} color="#4f74b8" />
        </>
      )}
    </svg>
  );
}
