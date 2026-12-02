import { BsCheckCircle } from "react-icons/bs";

import { createEngine } from "@corpus-query-tool/engine";

// TODO: read the query from the URL hash, and show its result
export function Root() {
  return (
    <main className="container py-3">
      <p>
        <BsCheckCircle className="me-2" />
        {typeof createEngine === "function" ? "Engine loaded." : "Engine missing."}
      </p>
    </main>
  );
}
