import { formatRef, ROLE_LABELS } from "@/lib/datatheater/model/format";
import type { Mapping, RawTable, Role } from "@/lib/datatheater/model/types";

interface Props {
  table: RawTable;
  mapping?: Mapping | null;
  rows?: number;
}

/** The first records of the table, with the role each column currently plays. */
export default function TablePreview({ table, mapping, rows = 8 }: Props) {
  const roleOf = new Map<number, Role[]>();
  for (const [role, column] of Object.entries(mapping?.roles ?? {})) {
    if (column !== undefined) roleOf.set(column, [...(roleOf.get(column) ?? []), role as Role]);
  }
  const records = table.records.slice(0, rows);
  return (
    <div className="preview" tabIndex={0} role="region" aria-label="Table preview">
      <table className="preview__table">
        <thead>
          <tr>
            <th scope="col" className="preview__ref">
              Source
            </th>
            {table.columns.map((c) => (
              <th scope="col" key={c.index}>
                <span className="preview__header">{c.display}</span>
                {roleOf.get(c.index)?.map((r) => (
                  <span key={r} className="role-badge">
                    {ROLE_LABELS[r]}
                  </span>
                ))}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.id}>
              <th scope="row" className="preview__ref">
                {formatRef(r.ref)}
              </th>
              {r.cells.map((cell, i) => (
                <td key={i} className={roleOf.has(i) ? "is-mapped" : undefined}>
                  {cell.text}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted preview__count">
        Showing {records.length} of {table.records.length.toLocaleString("en-US")} data records.
      </p>
    </div>
  );
}
