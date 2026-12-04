/**
 * Writes the dates of a claim, as they are in the corpus. Any of them can be
 * missing.
 */
export function formatDates(from: string | null, to: string | null): string {
  if (!from && !to) return "no date";
  if (from === to) return from!;
  return `${from ?? "?"} to ${to ?? "?"}`;
}
