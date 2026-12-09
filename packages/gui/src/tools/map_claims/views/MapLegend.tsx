import { type ReactNode, useState } from "react";
import { PiCaretDown, PiCaretLeft, PiCaretRight, PiCaretUp } from "react-icons/pi";

import { getViewportLevel, parseViewport } from "@corpus-query-tool/engine";

import { NO_CLUSTER_COLOR, OTHER_CLUSTERS_COLOR, UNSELECTED_COLOR } from "../../../lib/app/clusterColors";
import type { MapResponse, Release } from "../../../lib/app/engine";
import { useNarrow } from "../../../lib/app/useNarrow";
import { MAP_STEPS, STEPS, type Step } from "../../../lib/output/steps";
import { Disc } from "../../../views/widgets/Disc";
import {
  BACKGROUND_CLAIM_OPACITY,
  DENSITY_COLORS,
  FRONTIER_COLOR,
  LINK_COLOR,
  ZONE_BORDER_COLOR,
  getZoneColor,
} from "../lib/mapColors";

// Where each step is, between precision and abstraction
const DESCRIPTIONS: Record<Step, string> = {
  claims: "The most precise view: every claim, projected in 2D from its embedding. Close claims have close meanings.",
  zones:
    "A first summary: claims are split into dense zones, smaller as you zoom in. The deeper the dip in density between two zones, the stronger their frontier.",
  graph:
    "More abstract: we drop the shapes of the zones, and only keep their graph. A weak frontier makes a strong link: the two zones could almost be one, with closer meanings. Zooming in gives a more detailed graph.",
  verbatim: "The most abstract: the graph as text, exactly as agents get it, for this part of the map and this zoom.",
};

interface ClaimItemsProps {
  // Colors of clusters
  colors: Map<number, string>;
  // Whether filters leave some claims out
  hasUnselected: boolean;
}

interface LevelItemProps {
  // Level of the zones, from 0 for the whole map
  level: number;
  levelCount: number;
}

/**
 * Describes everything that a step shows, and leads to the steps
 * around it.
 */
export function MapLegend({
  release: { engine, zoneShapes, clusterColors },
  response: { query, selection },
  step,
  onStepChange,
}: {
  release: Release;
  response: MapResponse;
  step: Step;
  onStepChange: (step: Step) => void;
}) {
  // On narrow pages, the map has little room: the legend starts closed.
  const narrow = useNarrow();
  const [isOpen, setIsOpen] = useState(!narrow);

  const hasUnselected = selection.length < engine.map.points.size;
  const level = getViewportLevel(engine.map, parseViewport(query.params.viewport));

  const index = MAP_STEPS.indexOf(step);
  const previous = MAP_STEPS[index - 1];
  const next = MAP_STEPS[index + 1];

  const stepButtons = (
    <>
      {previous && (
        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onStepChange(previous)}>
          <PiCaretLeft /> {STEPS[previous]}
        </button>
      )}
      {next && (
        <button type="button" className="btn btn-sm btn-outline-primary ms-auto" onClick={() => onStepChange(next)}>
          {STEPS[next]} <PiCaretRight />
        </button>
      )}
    </>
  );

  return (
    <div className="map-legend">
      <div className="d-flex align-items-center gap-2">
        <strong className="flex-grow-1">{STEPS[step]}</strong>
        {/* Closed, the legend is one line. */}
        {!isOpen && stepButtons}
        <button
          type="button"
          className="btn btn-sm btn-ghost lh-1 p-1"
          aria-label={isOpen ? "Hide the legend" : "Show the legend"}
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? <PiCaretDown size={16} /> : <PiCaretUp size={16} />}
        </button>
      </div>

      {isOpen && (
        <>
          <p className="text-secondary mb-2">{DESCRIPTIONS[step]}</p>
          {(step === "claims" || step === "zones") && (
            <ClaimItems colors={clusterColors} hasUnselected={hasUnselected} />
          )}
          {step === "zones" && <ZoneItems />}
          {step === "graph" && <GraphItems colors={clusterColors} />}
          {(step === "zones" || step === "graph") && <LevelItem level={level} levelCount={zoneShapes.length} />}
          <div className="d-flex justify-content-between mt-2">{stepButtons}</div>
        </>
      )}
    </div>
  );
}

// Items that go together
function Group({ children }: { children: ReactNode }) {
  return <ul className="list-unstyled mb-0 mt-3">{children}</ul>;
}

function Item({ symbol, label, note }: { symbol: ReactNode; label: string; note?: string }) {
  return (
    <li>
      <span className="symbol" aria-hidden>
        {symbol}
      </span>
      <span>
        {label}
        {note && <span className="d-block text-muted">{note}</span>}
      </span>
    </li>
  );
}

function Line({ color, width }: { color: string; width: number }) {
  return <span style={{ background: color, width: 14, height: width }} />;
}

// The colors of clusters, largest first, without the claims in no cluster
function getClusterColors(colors: Map<number, string>): string[] {
  // Clusters are sorted by size, after the claims in no cluster.
  return [...colors].filter(([cluster]) => cluster !== -1).map(([, color]) => color);
}

// The colors of the 3 largest clusters, to show what claims look like
function getExampleColors(colors: Map<number, string>): string[] {
  return getClusterColors(colors)
    .filter((color) => color !== OTHER_CLUSTERS_COLOR)
    .slice(0, 3);
}

function ClaimItems({ colors, hasUnselected }: ClaimItemsProps) {
  const clusterColors = getClusterColors(colors);
  const examples = getExampleColors(colors);

  return (
    <Group>
      {examples.length > 0 && (
        <Item
          symbol={examples.map((color) => (
            <Disc key={color} color={color} />
          ))}
          label="Claims"
          note="colored by cluster"
        />
      )}
      {clusterColors.includes(OTHER_CLUSTERS_COLOR) && (
        <Item symbol={<Disc color={OTHER_CLUSTERS_COLOR} />} label="Smaller clusters" />
      )}
      <Item symbol={<Disc color={NO_CLUSTER_COLOR} />} label="No cluster" />
      {hasUnselected && (
        <Item symbol={<Disc color="transparent" borderColor={UNSELECTED_COLOR} />} label="Filtered out" />
      )}
    </Group>
  );
}

function ZoneItems() {
  return (
    <Group>
      <Item
        symbol={
          <span className="d-flex">
            {DENSITY_COLORS.map((color) => (
              <span key={color} className="density" style={{ background: color }} />
            ))}
          </span>
        }
        label="Density"
        note="darker where claims are close"
      />
      <Item
        symbol={
          <>
            <Line color={FRONTIER_COLOR} width={1} />
            <Line color={FRONTIER_COLOR} width={5} />
          </>
        }
        label="Frontiers"
        note="thicker when stronger"
      />
    </Group>
  );
}

function GraphItems({ colors }: { colors: Map<number, string> }) {
  return (
    <>
      <Group>
        <Item
          symbol={
            <>
              <Disc color={getZoneColor(1.5)} borderColor={ZONE_BORDER_COLOR} size={8} />
              <Disc color={getZoneColor(0.6)} borderColor={ZONE_BORDER_COLOR} size={16} />
            </>
          }
          label="Zones"
          note="size by spread, shade by density, ring by cluster"
        />
        <Item
          symbol={
            <>
              <Line color={LINK_COLOR} width={2} />
              <Line color={LINK_COLOR} width={7} />
            </>
          }
          label="Links"
          note="thicker when the frontier is weaker"
        />
      </Group>
      <Group>
        <Item symbol={<span className="viewport" />} label="Viewport" note="where agents look" />
        <Item
          symbol={getExampleColors(colors).map((color) => (
            <Disc key={color} color={color} opacity={BACKGROUND_CLAIM_OPACITY} />
          ))}
          label="Claims"
          note="hidden from agents"
        />
      </Group>
    </>
  );
}

function LevelItem({ level, levelCount }: LevelItemProps) {
  return (
    <Group>
      <Item
        symbol={<strong>{`${level + 1}/${levelCount}`}</strong>}
        label="Zoom level"
        note={level + 1 < levelCount ? "zoom in for smaller zones" : "zoom out for larger zones"}
      />
    </Group>
  );
}
