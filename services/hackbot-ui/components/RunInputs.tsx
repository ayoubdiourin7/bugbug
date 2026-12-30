import Link from "next/link";
import { Fragment } from "react";

import { isPlainObject, titleize } from "@/lib/findings-format";
import { FindingValue, INLINE_STRING_MAX } from "./FindingsView";
import { Key, KeyValues, linkClass, LogBlock, Value } from "./ui";

function InputValue({ name, value }: { name: string; value: unknown }) {
  if (name === "parent_run_id" && typeof value === "string") {
    return (
      <Link className={linkClass} href={`/runs/${encodeURIComponent(value)}`}>
        {value}
      </Link>
    );
  }
  // Task names are identifiers, so they are shown as they are.
  if (name === "failure_tasks" && isPlainObject(value)) {
    return (
      <ul>
        {Object.entries(value).map(([task, taskId]) => (
          <li key={task}>
            {task}: {String(taskId)}
          </li>
        ))}
      </ul>
    );
  }
  // A setting that is off isn't a problem, so it gets no colored badge.
  if (typeof value === "boolean") return <span>{value ? "yes" : "no"}</span>;
  // The agent gets this exact text, so it isn't rendered as Markdown.
  if (
    typeof value === "string" &&
    (value.includes("\n") || value.length > INLINE_STRING_MAX)
  ) {
    return <LogBlock>{value}</LogBlock>;
  }
  return <FindingValue value={value} fieldKey={name} />;
}

// What a run was started with. The API stores every input its agent accepts,
// so the ones that weren't set are null and left out.
export function RunInputs({ inputs }: { inputs: Record<string, unknown> }) {
  const entries = Object.entries(inputs).filter(
    ([, value]) => value !== null && value !== undefined
  );
  if (entries.length === 0) return <span className="text-muted">—</span>;
  return (
    <KeyValues nested>
      {entries.map(([name, value]) => (
        <Fragment key={name}>
          <Key>{titleize(name)}</Key>
          <Value>
            <InputValue name={name} value={value} />
          </Value>
        </Fragment>
      ))}
    </KeyValues>
  );
}
