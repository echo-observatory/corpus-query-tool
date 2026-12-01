import { createEngine } from "@corpus-query-tool/engine";

// Placeholder: the real GUI reads the query from the URL hash.
const root = document.getElementById("root");
if (root) root.textContent = typeof createEngine === "function" ? "Engine loaded." : "Engine missing.";
