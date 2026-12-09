import { useSyncExternalStore } from "react";

// Below the "md" breakpoint of Bootstrap, such as the embedded browsers of AI
// apps: too narrow for two panels side by side.
const NARROW = "(max-width: 767.98px)";

function subscribe(onChange: () => void): () => void {
  const list = window.matchMedia(NARROW);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

// Whether the page is narrow, kept up to date when it is resized.
export function useNarrow(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(NARROW).matches);
}
