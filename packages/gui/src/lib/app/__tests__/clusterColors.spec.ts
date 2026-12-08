import { describe, expect, it } from "vitest";

import type { MapPoint } from "@corpus-query-tool/engine";

import { NO_CLUSTER_COLOR, OTHER_CLUSTERS_COLOR, getClusterColors } from "../clusterColors";

function pointsOf(cluster: number, count: number): MapPoint[] {
  return Array.from({ length: count }, () => ({ x: 0, y: 0, radius: 1, cluster, zones: [] }));
}

describe("getClusterColors", () => {
  it("gives a color to the 15 largest clusters, and one to all others", () => {
    const points = pointsOf(-1, 50);
    // Cluster 0 has 1 claim, cluster 1 has 2 claims...
    for (let cluster = 0; cluster < 17; cluster++) points.push(...pointsOf(cluster, cluster + 1));

    const colors = getClusterColors(points);
    expect(colors.get(-1)).toBe(NO_CLUSTER_COLOR);
    expect(colors.get(0)).toBe(OTHER_CLUSTERS_COLOR);
    expect(colors.get(1)).toBe(OTHER_CLUSTERS_COLOR);

    const ownColors = new Set(colors.values());
    ownColors.delete(NO_CLUSTER_COLOR);
    ownColors.delete(OTHER_CLUSTERS_COLOR);
    expect(ownColors.size).toBe(15);
  });

  it("always gives the same colors", () => {
    const points = [...pointsOf(0, 2), ...pointsOf(1, 1)];
    expect(getClusterColors(points)).toEqual(getClusterColors(points));
  });
});
