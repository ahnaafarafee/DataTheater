import { ROLE_LABELS } from "@/lib/datatheater/model/format";
import type { EvidenceRow } from "@/lib/datatheater/model/evidence";

/** One original record, every column, values rendered as text. */
export default function RecordTable({ row }: { row: EvidenceRow }) {
  return (
    <table className="record-table">
      <caption>
        <strong>{row.refLabel}</strong>
        <span className="record-table__file">
          {" "}
          · {row.file}
          {row.sheet ? ` · ${row.sheet}` : ""}
        </span>
      </caption>
      <thead>
        <tr>
          <th scope="col">Column</th>
          <th scope="col">Value in file</th>
          <th scope="col">Used as</th>
        </tr>
      </thead>
      <tbody>
        {row.cells.map((cell) => (
          <tr key={cell.column.index} className={cell.role ? undefined : "is-unmapped"}>
            <th scope="row">{cell.column.display}</th>
            <td>
              {cell.text === "" ? <span className="muted">(blank)</span> : cell.text}
              {cell.formula && <span className="muted"> (saved result of a formula)</span>}
            </td>
            <td>{cell.role ? ROLE_LABELS[cell.role] : <span className="muted">Not mapped</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
