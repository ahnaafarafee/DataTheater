import { formatRef, ROLE_LABELS } from "@/lib/datatheater/model/format";
import type { Mapping, RawTable, Role } from "@/lib/datatheater/model/types";

interface Props {
  table: RawTable;
  mapping?: Mapping | null;
  rows?: number;
}

/** Characters above which a preview cell may wrap. */
const LONG_CELL = 24;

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
              {r.cells.map((cell, i) => {
                // Short values (dates, names, amounts) stay on one line; only long text wraps.
                const className = [roleOf.has(i) ? "is-mapped" : "", cell.text.length > LONG_CELL ? "is-long" : ""].filter(Boolean).join(" ");
                return (
                  <td key={i} className={className || undefined}>
                    {cell.text}
                  </td>
                );
              })}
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
