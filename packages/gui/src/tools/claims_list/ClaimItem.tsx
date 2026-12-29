import type { Claim, CorpusField } from "@corpus-query-tool/engine";

import { formatValue, getClaimFields, getFieldLabel } from "../../lib/output/fields";
import { formatDates } from "./dates";

/**
 * One claim, as lists show it: its actor, its dates and its id, then its
 * short version, its text, the values of its categories, and its other texts,
 * from the corpus's own fields.
 */
export function ClaimItem({
  claim: { id, actor, text, from, to, fields: values },
  fields,
  className,
}: {
  claim: Claim;
  // The corpus's own fields
  fields: CorpusField[];
  className?: string;
}) {
  const { short, categories, texts } = getClaimFields(fields);
  const shortText = short && formatValue(values[short.name] ?? null);
  const badges = categories.flatMap(({ name, param }) => {
    const value = formatValue(values[name] ?? null);
    return value === null ? [] : [{ param, value }];
  });
  const lines = texts.flatMap(({ name, param }) => {
    const value = formatValue(values[name] ?? null);
    return value === null ? [] : [{ param, value }];
  });

  return (
    <li className={`p-3 border-bottom ${className ?? ""}`}>
      <div className="d-flex gap-3 small text-secondary mb-1">
        <span className="flex-grow-1">
          <strong className="text-body">{actor.name}</strong>
          {actor.kind && `, ${actor.kind}`}
        </span>
        <span className="text-nowrap">{formatDates(from, to)}</span>
        <span className="text-nowrap font-monospace">{id}</span>
      </div>
      {shortText && <div className="fw-semibold">{shortText}</div>}
      {text}
      {badges.length > 0 && (
        <div className="d-flex flex-wrap gap-1 mt-2">
          {badges.map(({ param, value }) => (
            <span key={param} className="badge text-bg-light border fw-normal" title={getFieldLabel(param)}>
              {getFieldLabel(param)}: {value}
            </span>
          ))}
        </div>
      )}
      {lines.map(({ param, value }) => (
        <div key={param} className="small text-secondary mt-1">
          <span className="fw-semibold">{getFieldLabel(param)}:</span> {value}
        </div>
      ))}
    </li>
  );
}
