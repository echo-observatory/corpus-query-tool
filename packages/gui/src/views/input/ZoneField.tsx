import { useState } from "react";
import { PiX } from "react-icons/pi";

/**
 * The zones of a query, that only agents set: each can be removed. They are
 * sent with the form as one "zone" field each.
 */
export function ZoneField({ zones, onChange }: { zones: string[]; onChange: () => void }) {
  const [kept, setKept] = useState(zones);

  return (
    <div className="d-flex flex-wrap gap-1">
      {kept.length === 0 && <span className="text-secondary">Any zone</span>}
      {kept.map((zone) => (
        <span key={zone} className="badge text-bg-light border d-flex align-items-center gap-1 font-monospace">
          {zone}
          <input type="hidden" name="zone" value={zone} />
          <button
            type="button"
            className="btn btn-sm btn-ghost lh-1 p-0"
            aria-label={`Remove the zone ${zone}`}
            onClick={() => {
              setKept(kept.filter((value) => value !== zone));
              onChange();
            }}
          >
            <PiX size={12} />
          </button>
        </span>
      ))}
    </div>
  );
}
