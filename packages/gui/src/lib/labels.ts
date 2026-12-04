import { truncate } from "lodash-es";

// The monospace font of the UI (see index.scss)
export const LABEL_FONT = '"IBM Plex Mono", monospace';

/**
 * Loads the font of labels. Sigma draws each letter once, and does not wait for
 * the font: it must be ready before the map. Without it, the fallback is fine.
 */
export async function loadLabelFont(): Promise<void> {
  await document.fonts.load(`16px ${LABEL_FONT}`).catch(() => null);
}

// About half of the width of the screen, which is the width of the map
const MAX_LENGTH = 60;

/**
 * Cuts the text of a claim between two words: labels are on one line.
 */
export function getClaimLabel(text: string): string {
  return truncate(text, { length: MAX_LENGTH, separator: " " });
}
