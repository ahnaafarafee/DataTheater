import { formatNumber, formatRef, ROLE_LABELS } from "@/lib/datatheater/model/format";
import type { Issue, RawTable } from "@/lib/datatheater/model/types";
import { groupIssues, type IssueGroup } from "@/lib/datatheater/validate/groups";

interface Props {
  table: RawTable;
  issues: Issue[];
  total: number;
  title: string;
  tone: "block" | "review";
}

const quote = (found: string) => (found === "" ? "(blank)" : `“${found}”`);

/** "Record 3 · Date" for one record, "Date · 1,013 records" for many. */
function whereOf(table: RawTable, group: IssueGroup): string {
  const column = group.column !== undefined ? table.columns[group.column]?.display : group.role ? ROLE_LABELS[group.role] : null;
  const records = group.recordIds.length;
  if (records > 1) return [column, `${formatNumber(records)} records`].filter(Boolean).join(" · ");
  const ref = group.examples[0]?.ref;
  return [ref ? formatRef(ref) : null, column].filter(Boolean).join(" · ");
}

/**
 * Where each kind of problem is, what was found, and how to fix it. Issues of one kind in one column
 * are one entry with its record count and the first few examples, so every kind shows at once.
 */
export default function IssueList({ table, issues, total, title, tone }: Props) {
  if (issues.length === 0) return null;
  const groups = groupIssues(issues);
  return (
    <section className={`issues issues--${tone}`} aria-labelledby={`issues-${tone}`}>
      <h3 id={`issues-${tone}`}>{title}</h3>
      {total > groups.length && (
        <p className="issues__count">
          {formatNumber(total)} issues of {formatNumber(groups.length)} {groups.length === 1 ? "kind" : "kinds"}.
        </p>
      )}
      <ul>
        {groups.map((group, i) => {
          const where = whereOf(table, group);
          const found = group.code === "case_variant" ? [] : group.examples.filter((e) => e.found !== undefined);
          const many = group.recordIds.length > 1;
          return (
            <li key={i}>
              {where && <span className="issues__where">{where}</span>}
              {found.length > 0 && (
                <span className="issues__found">
                  Found:{" "}
                  {many
                    ? found.map((e) => `${quote(e.found!)}${e.ref ? ` (${formatRef(e.ref)})` : ""}`).join(", ") +
                      (group.recordIds.length > found.length ? ", …" : "")
                    : quote(found[0].found!)}
                </span>
              )}
              <span>{group.message}</span>
              <span className="muted">{group.fix}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
