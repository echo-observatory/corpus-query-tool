import { useEffect, useState } from "react";
import { PiCopy } from "react-icons/pi";

// How long the tooltip shows, in ms.
const FEEDBACK_DURATION = 2000;

/**
 * A block of text to copy, with the button or by hand: a click on the text
 * selects it all.
 */
export function CodeSnippet({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), FEEDBACK_DURATION);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  return (
    <div className="d-flex align-items-start bg-white">
      <pre className="flex-grow-1 m-0 p-3 text-break user-select-all" style={{ whiteSpace: "pre-wrap" }}>
        {text}
      </pre>
      <div className="position-relative m-2">
        <button type="button" className="btn btn-sm btn-ghost d-flex p-2" aria-label="Copy to clipboard" onClick={copy}>
          <PiCopy size={16} />
        </button>
        <div role="status">
          {copied && (
            <div className="tooltip bs-tooltip-bottom show position-absolute top-100 end-0">
              <div className="tooltip-arrow position-absolute end-0 me-2" />
              <div className="tooltip-inner text-nowrap">Copied to clipboard</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
