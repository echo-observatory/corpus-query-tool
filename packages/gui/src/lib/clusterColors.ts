import iwanthue from "iwanthue";

import type { MapPoint } from "@corpus-query-tool/engine";

// More colors than this cannot be told apart.
const MAX_COLORS = 15;

export const NO_CLUSTER_COLOR = "#b9b4c3";
// For the clusters beyond MAX_COLORS
export const OTHER_CLUSTERS_COLOR = "#6e6580";
// The outline of claims out of the selection: they are not filled, so that
// they do not look like the claims in no cluster.
export const UNSELECTED_COLOR = "#d4d1db";

/**
 * Gives the largest clusters their own color. The others share one.
 */
export function getClusterColors(points: Iterable<MapPoint>): Map<number, string> {
  const sizes = new Map<number, number>();
  for (const { cluster } of points) {
    sizes.set(cluster, (sizes.get(cluster) ?? 0) + 1);
  }
  sizes.delete(-1);

  const clusters = [...sizes.keys()].sort((a, b) => sizes.get(b)! - sizes.get(a)! || a - b);

  const palette = iwanthue(MAX_COLORS, {
    // The same corpus always has the same colors.
    seed: "clusters",
    // Neither too grey nor too light, to stand out from the background and from
    // the claims in no cluster
    colorSpace: { hmin: 0, hmax: 360, cmin: 40, cmax: 80, lmin: 35, lmax: 70 },
  });

  const colors = new Map<number, string>([[-1, NO_CLUSTER_COLOR]]);
  clusters.forEach((cluster, rank) => {
    colors.set(cluster, palette[rank] ?? OTHER_CLUSTERS_COLOR);
  });
  return colors;
}
