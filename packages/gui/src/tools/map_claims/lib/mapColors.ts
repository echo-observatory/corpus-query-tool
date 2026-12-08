// $primary in index.scss, since other hues are for clusters
const ZONE_COLOR = [91, 78, 115];

// The strength of the color of a zone with a typical spacing (1)
const TYPICAL_STRENGTH = 0.25;
const MAX_STRENGTH = 0.6;
// Pale, to keep the colors of claims readable
const MAX_DENSITY_STRENGTH = 0.35;

export const ZONE_BORDER_COLOR = `rgb(${ZONE_COLOR.join(", ")})`;
// The same for all frontiers: only density makes the map darker.
export const FRONTIER_COLOR = ZONE_BORDER_COLOR;
export const LINK_COLOR = "#9a94a6";
// Claims behind the graph of zones are drawn as in the other steps, but pale,
// so that zones stand out.
export const BACKGROUND_CLAIM_OPACITY = 0.25;

function getShade(strength: number): string {
  const channels = ZONE_COLOR.map((value) => Math.round(255 + (value - 255) * strength));
  return `rgb(${channels.join(", ")})`;
}

// Plateaus of density, from the least dense
export const DENSITY_COLORS = [1, 2, 3, 4, 5, 6].map((rank) => getShade((MAX_DENSITY_STRENGTH * rank) / 6));

/**
 * Gives dense zones a darker color. It is opaque, to hide the ends of links.
 */
export function getZoneColor(spacing: number): string {
  // Spacings are close to each other: the square makes them easier to compare.
  return getShade(Math.min(MAX_STRENGTH, TYPICAL_STRENGTH / spacing ** 2));
}
