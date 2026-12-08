import { PiFlask } from "react-icons/pi";

const SOURCES_URL = "https://github.com/echo-observatory/corpus-query-tool";

/**
 * Says that this page is only a sample of what the tool builds, above
 * everything else.
 */
export function DemoBanner() {
  return (
    <div className="d-flex align-items-center gap-2 px-3 py-1 bg-primary text-white small">
      <PiFlask />
      <span>
        Sample page, built by{" "}
        <a className="link-light" href={SOURCES_URL}>
          Corpus Query Tool
        </a>{" "}
        from an example corpus
      </span>
    </div>
  );
}
