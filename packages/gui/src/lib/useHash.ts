import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

// The URL hash, kept up to date when it changes.
export function useHash(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash);
}
