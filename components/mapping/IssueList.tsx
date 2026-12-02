import { formatRef, ROLE_LABELS } from "@/lib/datatheater/model/format";
import type { Issue, RawTable } from "@/lib/datatheater/model/types";
import { ISSUE_DISPLAY_LIMIT } from "@/lib/datatheater/validate/validate";

interface Props {
  table: RawTable;
  issues: Issue[];
  total: number;
  title: string;
  tone: "block" | "review";
}

/** Where each problem is, what was found, and how to fix it. Bounded, with the total count. */
export default function IssueList({ table, issues, total, title, tone }: Props) {
  if (issues.length === 0) return null;
  const shown = issues.slice(0, ISSUE_DISPLAY_LIMIT);
  return (
    <section className={`issues issues--${tone}`} aria-labelledby={`issues-${tone}`}>
      <h3 id={`issues-${tone}`}>{title}</h3>
      <ul>
        {shown.map((issue, i) => {
          const where = [
            issue.ref ? formatRef(issue.ref) : null,
            issue.column !== undefined ? table.columns[issue.column]?.display : issue.role ? ROLE_LABELS[issue.role] : null,
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <li key={i}>
              {where && <span className="issues__where">{where}</span>}
              {issue.found !== undefined && issue.code !== "case_variant" && (
                <span className="issues__found">
                  Found: {issue.found === "" ? "(blank)" : `“${issue.found}”`}
                </span>
              )}
              <span>{issue.message}</span>
              <span className="muted">{issue.fix}</span>
            </li>
          );
        })}
      </ul>
      {total > shown.length && (
        <p className="muted">
          Showing {shown.length} of {total.toLocaleString("en-US")} issues.
        </p>
      )}
    </section>
  );
}
