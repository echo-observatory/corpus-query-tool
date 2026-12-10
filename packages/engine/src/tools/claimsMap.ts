import { countBeyond, isInViewport, parseViewport, viewportParam } from "../viewport";
import { describeZones } from "../zones";
import { defineTool } from "./tool";

export const claimsMap = defineTool({
  name: "claims_map",
  description: `Shows where the claims that match all filters are on the semantic map, where close claims have close meanings.
The map goes from 0 to 100, x to the right and y to the top. Only distances mean something, not the axes.

Returns:
- total: number of selected claims (all claims, without filters).
- total_in_frame: number of selected claims in the viewport.
- beyond: number of claims of the corpus, selected or not, just outside of each side of the viewport. 0 means that the
  map stops there.
- graph: the zones of the map in the viewport and around it, in GDF (a table of nodes, then a table of edges).

Zones are areas of a continuous map, cut around its dense spots. Zooming in shows smaller zones. Columns of nodes:
- x, y: center of the zone. radius: distance from the center that holds half of its claims.
- points: number of claims of the corpus in the zone. in_frame: how many of them are in the viewport.
- spacing: how far apart its claims are. 1 is typical, lower is denser. Use it to compare how dense zones are.
  spacing_core: the same, but only for the densest part of the zone.
- parents: for each lower zoom, the larger zone that holds most of its claims, as zone:number of claims. Zones are not
  strictly nested: when this number is below points, the other claims are in other larger zones. So the points of smaller
  zones do not always add up to those of the larger one.
- selected: number of selected claims in the zone. expected: what it would be if they were spread like the corpus.
- colors: clusters of its selected claims, as cluster:number of claims ("none" for no cluster).

Edges link zones that touch, not related themes. density goes from 0 to 100: above 80, the change from one zone to the
other is gradual, below 40, they are clearly separated. Zones without an edge can still be linked through other zones.
To know what is around a larger zone after zooming in, look at all edges between its smaller zones and those with another
parent.

To know what a zone or a cluster is about, read its claims: claims_list with the zone or cluster filter.

The user sees the same map, but only as colored points: no zones, no cluster numbers, no coordinates. These are for your
tool calls. In your answers, do not write them, unless the user did first. Instead, say where things are on the map (on
the left, at the top right...) and what they are about.`,
  params: () => ({
    viewport: viewportParam.describe(
      'Square part of the map to look at, as "x,y,side": its center and its side. The whole map by default. To zoom on a zone, use its x and y, ' +
        "and 4 times its radius as the side.",
    ),
  }),
  execute: (corpus, selection, params) => {
    const viewport = parseViewport(params.viewport);
    return {
      total: selection.length,
      total_in_frame: selection.filter(({ id }) => isInViewport(corpus.map.points.get(id)!, viewport)).length,
      beyond: countBeyond(corpus.map.points.values(), viewport),
      graph: describeZones(corpus, selection, viewport),
    };
  },
});
