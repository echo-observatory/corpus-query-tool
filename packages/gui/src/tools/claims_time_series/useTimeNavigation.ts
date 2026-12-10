import { scaleUtc } from "d3-scale";
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";

import { DAY, type Domain, moveDomain, parseDate, toDomain, toRange, zoomDomain } from "./lib/time";

// A shorter drag is a click, in pixels.
const MIN_DRAG = 5;
// How much one step of the wheel zooms
const ZOOM_SPEED = 0.002;
// How long the wheel must stop before its dates apply, in milliseconds
const WHEEL_DELAY = 300;
// How far the buttons move the dates, in pixels: about two steps of the wheel
const MOVE_PIXELS = 100;
// Some browsers give wheel steps in lines.
const LINE_HEIGHT = 16;

function getWheelPixels(delta: number, { deltaMode }: WheelEvent): number {
  return deltaMode === WheelEvent.DOM_DELTA_LINE ? delta * LINE_HEIGHT : delta;
}

// What the user is doing with the dates. One thing at a time.
type Gesture =
  | { kind: "idle" }
  // Dragging from the top band, between two points, in pixels
  | { kind: "brush"; fromX: number; toX: number }
  // Dragging elsewhere, from a point, in pixels, with the dates then and now
  | { kind: "pan"; fromX: number; startDomain: Domain; domain: Domain }
  // Using the wheel, until it stops, with the dates so far. Zoomed if it did
  // not only move them.
  | { kind: "wheel"; zoomed: boolean; domain: Domain };

const IDLE: Gesture = { kind: "idle" };

/**
 * Lets users pick the dates of a time chart: by dragging from its top band,
 * by dragging elsewhere to move them, with the wheel to zoom, or with buttons
 * that move them a little. Each gesture asks for a preview of its dates on
 * the way, then applies them as a new range.
 *
 * The chart shows the dates of the counts it has: the engine extends ranges
 * to whole bins. Gestures follow the pointer on their own dates meanwhile.
 */
export function useTimeNavigation({
  ref,
  range,
  shownRange,
  limits,
  left,
  right,
  bandHeight,
  onRangeChange,
  onPreview,
  onPreviewEnd,
}: {
  // The element that gets the wheel
  ref: RefObject<HTMLElement | null>;
  // The first and last dates of the range, as YYYY-MM-DD
  range: [string, string];
  // The dates of the counts shown: those of a preview, or the range
  shownRange: [string, string];
  // The first and last dates of the corpus: gestures stay within them.
  limits: [string, string];
  // Where the plot starts and ends, in pixels
  left: number;
  right: number;
  bandHeight: number;
  // Zoomed if the length of the range changes, not only its dates
  onRangeChange: (first: string, last: string, zoomed: boolean) => void;
  // Called with the dates of a gesture on the way, and when they are no more
  onPreview: (first: string, last: string, zoomed: boolean) => void;
  onPreviewEnd: () => void;
}) {
  const [gesture, setGesture] = useState<Gesture>(IDLE);
  const wheelTimer = useRef<number | undefined>(undefined);

  const rangeDomain = toDomain(range);
  // The range is extended to whole bins: it can go a little beyond the corpus.
  const limitDomain: Domain = [
    Math.min(parseDate(limits[0]), rangeDomain[0]),
    Math.max(parseDate(limits[1]) + DAY, rangeDomain[1]),
  ];

  // The dates of the gesture on the way, if any
  const domain = gesture.kind === "pan" || gesture.kind === "wheel" ? gesture.domain : rangeDomain;
  const x = scaleUtc()
    .domain(toDomain(shownRange).map((time) => new Date(time)))
    .range([left, right]);

  const canMoveLeft = range[0] > limits[0];
  const canMoveRight = range[1] < limits[1];
  const canPan = canMoveLeft || canMoveRight;

  function preview(newDomain: Domain, zoomed: boolean) {
    const [first, last] = toRange(newDomain);
    onPreview(first, last, zoomed);
  }

  // Ends the gesture, and applies its dates if they change the range.
  function apply(newDomain: Domain, zoomed: boolean) {
    setGesture(IDLE);
    const [first, last] = toRange(newDomain);
    if (first === range[0] && last === range[1]) {
      onPreviewEnd();
      return;
    }
    onRangeChange(first, last, zoomed);
  }

  // A new gesture first applies the wheel on the way, if any.
  function settle() {
    if (gesture.kind !== "wheel") return;
    window.clearTimeout(wheelTimer.current);
    apply(gesture.domain, gesture.zoomed);
  }

  useEffect(() => () => window.clearTimeout(wheelTimer.current), []);

  function getPointerX(clientX: number): number {
    const pointerX = clientX - ref.current!.getBoundingClientRect().left;
    return Math.max(left, Math.min(right, pointerX));
  }

  // Zooms around the pointer. Scrolling sideways, or with Shift, moves the
  // dates instead.
  function wheel(event: WheelEvent) {
    // Keeps the page from scrolling
    event.preventDefault();
    if (gesture.kind === "brush" || gesture.kind === "pan") return;

    const sideways = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY);
    let newDomain: Domain | null;
    if (sideways) {
      // With Shift, some browsers give the steps in deltaY.
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const time = (getWheelPixels(delta, event) * (domain[1] - domain[0])) / (right - left);
      newDomain = moveDomain(domain, time, limitDomain);
    } else {
      const center = x.invert(getPointerX(event.clientX)).getTime();
      const factor = Math.exp(getWheelPixels(event.deltaY, event) * ZOOM_SPEED);
      newDomain = zoomDomain(domain, center, factor, limitDomain);
    }
    if (newDomain === null) return;

    const zoomed = !sideways || (gesture.kind === "wheel" && gesture.zoomed);
    const appliedDomain = newDomain;
    preview(newDomain, zoomed);
    setGesture({ kind: "wheel", zoomed, domain: newDomain });
    window.clearTimeout(wheelTimer.current);
    wheelTimer.current = window.setTimeout(() => apply(appliedDomain, zoomed), WHEEL_DELAY);
  }

  // React only adds passive wheel listeners, which cannot keep the page from
  // scrolling: this one is added once, and calls the handler of the last render.
  const wheelRef = useRef(wheel);
  useEffect(() => {
    wheelRef.current = wheel;
  });
  useEffect(() => {
    const element = ref.current!;
    const listener = (event: WheelEvent) => wheelRef.current(event);
    element.addEventListener("wheel", listener, { passive: false });
    return () => element.removeEventListener("wheel", listener);
  }, [ref]);

  // Moves as far as a few steps of the wheel: far enough to see, not so far
  // as to lose track. Waits for any other gesture to end: they could change
  // the range.
  function moveBy(direction: -1 | 1) {
    if (gesture.kind !== "idle") return;
    const time = (direction * MOVE_PIXELS * (rangeDomain[1] - rangeDomain[0])) / (right - left);
    apply(moveDomain(rangeDomain, time, limitDomain), false);
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;
    // Keeps the drag from selecting texts
    event.preventDefault();
    // Keeps getting the pointer when it leaves the chart
    event.currentTarget.setPointerCapture(event.pointerId);
    settle();

    const pointerX = getPointerX(event.clientX);
    const pointerY = event.clientY - event.currentTarget.getBoundingClientRect().top;
    if (pointerY < bandHeight) {
      setGesture({ kind: "brush", fromX: pointerX, toX: pointerX });
    } else if (canPan) {
      setGesture({ kind: "pan", fromX: pointerX, startDomain: domain, domain });
    }
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const pointerX = getPointerX(event.clientX);

    if (gesture.kind === "brush") {
      setGesture({ ...gesture, toX: pointerX });
    }

    if (gesture.kind === "pan") {
      if (Math.abs(gesture.fromX - pointerX) < MIN_DRAG) return;
      // Time per pixel, with the dates when the drag started
      const [start, end] = gesture.startDomain;
      const time = ((gesture.fromX - pointerX) * (end - start)) / (right - left);
      const newDomain = moveDomain(gesture.startDomain, time, limitDomain);
      preview(newDomain, false);
      setGesture({ ...gesture, domain: newDomain });
    }
  }

  function onPointerUp() {
    if (gesture.kind === "brush") {
      const start = Math.min(gesture.fromX, gesture.toX);
      const end = Math.max(gesture.fromX, gesture.toX);
      if (end - start < MIN_DRAG) {
        setGesture(IDLE);
        return;
      }
      apply([x.invert(start).getTime(), x.invert(end).getTime()], true);
    }

    if (gesture.kind === "pan") apply(gesture.domain, false);
  }

  // The browser took the pointer, as for a touch that turns into a scroll.
  function onPointerCancel() {
    if (gesture.kind !== "brush" && gesture.kind !== "pan") return;
    setGesture(IDLE);
    onPreviewEnd();
  }

  let cursor: string | undefined;
  if (gesture.kind === "pan") cursor = "grabbing";
  else if (canPan) cursor = "grab";

  let brush: [number, number] | null = null;
  if (gesture.kind === "brush") brush = [Math.min(gesture.fromX, gesture.toX), Math.max(gesture.fromX, gesture.toX)];

  return {
    // The time scale of the dates shown
    x,
    // The part picked by dragging from the top band, in pixels
    brush,
    // Whether a gesture is on the way: hovering and buttons wait.
    busy: gesture.kind !== "idle",
    cursor,
    canMoveLeft,
    canMoveRight,
    moveBy,
    pointerHandlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  };
}
