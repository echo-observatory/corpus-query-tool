/**
 * The colors of the slices of the pie charts of zones: all colors of claims,
 * in a fixed order. Fixed colors keep the WebGL program small: each node only
 * gives the values of its slices.
 */
export function getSliceColors(clusterColors: Map<number, string>): string[] {
  return [...new Set(clusterColors.values())];
}

// The attribute that holds the value of a slice
export function getSliceValueAttribute(index: number): string {
  return `sliceValue${index}`;
}

/**
 * Gives a zone the values of its pie chart: the number of its selected claims
 * of each color. Clusters that share a color share a slice.
 */
export function getSliceAttributes(
  clusters: Map<number, number>,
  clusterColors: Map<number, string>,
): Record<string, number> {
  const sliceColors = getSliceColors(clusterColors);
  const attributes: Record<string, number> = {};
  for (const [cluster, count] of clusters) {
    const color = clusterColors.get(cluster) ?? clusterColors.get(-1)!;
    const attribute = getSliceValueAttribute(sliceColors.indexOf(color));
    attributes[attribute] = (attributes[attribute] ?? 0) + count;
  }
  return attributes;
}
