import type { Claim } from "@corpus-query-tool/engine";

import { formatDates } from "./dates";

/**
 * One claim, as lists show it: its actor, its dates and its id, then its text.
 */
export function ClaimItem({ claim: { id, actor, text, from, to }, className }: { claim: Claim; className?: string }) {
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
      {text}
    </li>
  );
}
