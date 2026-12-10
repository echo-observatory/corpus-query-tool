import { easeCubicInOut } from "d3-ease";
import { scaleUtc } from "d3-scale";
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";

import { type Domain, formatDate, moveDomain, parseDate, zoomDomain } from "./lib/time";

// A shorter drag is a click, in pixels.
const MIN_DRAG = 5;
// How much one step of the wheel zooms
const ZOOM_SPEED = 0.002;
// How long the wheel must stop before its dates apply, in milliseconds
const WHEEL_DELAY = 300;
// How long moving by a whole range takes, in milliseconds
const MOVE_DURATION = 400;

// What the user is doing with the dates. One thing at a time.
type Gesture =
  | { kind: "idle" }
  // Dragging from the top band, between two points, in pixels
  | { kind: "brush"; fromX: number; toX: number }
  // Dragging elsewhere, from a point, in pixels, and the dates shown then
  | { kind: "pan"; fromX: number; domain: Domain }
  // Using the wheel, until it stops
  | { kind: "wheel" }
  // Moving with a button, until its animation ends
  | { kind: "move" };

const IDLE: Gesture = { kind: "idle" };

// Dates shown before they apply, and the range they replace
interface Preview {
  range: string;
  domain: Domain;
}

/**
 * Lets users pick the dates of a time chart: by dragging from its top band,
 * by dragging elsewhere to move them, with the wheel to zoom, or with buttons
 * that move them by their own length. Each gesture shows its dates at once,
 * then applies them as a new range.
 */
export function useTimeNavigation({
  ref,
  range,
  limits,
  left,
  right,
  bandHeight,
  onRangeChange,
}: {
  // The element that gets the wheel
  ref: RefObject<HTMLElement | null>;
  // The first and last dates of the range, as YYYY-MM-DD
  range: [string, string];
  // The first and last dates of the corpus: gestures stay within them.
  limits: [string, string];
  // Where the plot starts and ends, in pixels
  left: number;
  right: number;
  bandHeight: number;
  onRangeChange: (first: string, last: string) => void;
}) {
  const [gesture, setGesture] = useState<Gesture>(IDLE);
  const [preview, setPreview] = useState<Preview | null>(null);
  const wheelTimer = useRef<number | undefined>(undefined);
  const animation = useRef<number | undefined>(undefined);

  const rangeKey = range.join(",");
  const rangeDomain: Domain = [parseDate(range[0]), parseDate(range[1])];
  const limitDomain: Domain = [parseDate(limits[0]), parseDate(limits[1])];

  // Once the new range comes, the preview of the previous one is over.
  const domain = preview !== null && preview.range === rangeKey ? preview.domain : rangeDomain;
  const x = scaleUtc()
    .domain(domain.map((time) => new Date(time)))
    .range([left, right]);

  const canMoveLeft = range[0] > limits[0];
  const canMoveRight = range[1] < limits[1];
  const canPan = canMoveLeft || canMoveRight;

  function show(newDomain: Domain) {
    setPreview({ range: rangeKey, domain: newDomain });
  }

  // Ends the gesture, and applies its dates if they change the range.
  function apply(newDomain: Domain) {
    setGesture(IDLE);
    const first = formatDate(newDomain[0]);
    const last = formatDate(newDomain[1]);
    if (first === range[0] && last === range[1]) {
      setPreview(null);
      return;
    }
    onRangeChange(first, last);
  }

  // A new gesture first applies a wheel or a move on the way, as shown.
  function settle() {
    if (gesture.kind !== "wheel" && gesture.kind !== "move") return;
    window.clearTimeout(wheelTimer.current);
    window.cancelAnimationFrame(animation.current ?? 0);
    apply(domain);
  }

  useEffect(
    () => () => {
      window.clearTimeout(wheelTimer.current);
      window.cancelAnimationFrame(animation.current ?? 0);
    },
    [],
  );

  function getPointerX(clientX: number): number {
    const pointerX = clientX - ref.current!.getBoundingClientRect().left;
    return Math.max(left, Math.min(right, pointerX));
  }

  function zoom(event: WheelEvent) {
    // Keeps the page from scrolling
    event.preventDefault();
    if (gesture.kind === "brush" || gesture.kind === "pan") return;
    if (gesture.kind === "move") settle();

    const center = x.invert(getPointerX(event.clientX)).getTime();
    const newDomain = zoomDomain(domain, center, Math.exp(event.deltaY * ZOOM_SPEED), limitDomain);
    if (newDomain === null) return;

    show(newDomain);
    setGesture({ kind: "wheel" });
    window.clearTimeout(wheelTimer.current);
    wheelTimer.current = window.setTimeout(() => apply(newDomain), WHEEL_DELAY);
  }

  // React only adds passive wheel listeners, which cannot keep the page from
  // scrolling: this one is added once, and calls the zoom of the last render.
  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  });
  useEffect(() => {
    const element = ref.current!;
    const listener = (event: WheelEvent) => zoomRef.current(event);
    element.addEventListener("wheel", listener, { passive: false });
    return () => element.removeEventListener("wheel", listener);
  }, [ref]);

  function moveBy(direction: -1 | 1) {
    const [start, end] = rangeDomain;
    const [targetStart, targetEnd] = moveDomain(rangeDomain, direction * (end - start), limitDomain);
    const startTime = performance.now();
    setGesture({ kind: "move" });

    function step(now: number) {
      const progress = Math.min(1, (now - startTime) / MOVE_DURATION);
      const eased = easeCubicInOut(progress);
      show([start + (targetStart - start) * eased, end + (targetEnd - end) * eased]);

      if (progress < 1) {
        animation.current = window.requestAnimationFrame(step);
      } else {
        apply([targetStart, targetEnd]);
      }
    }
    animation.current = window.requestAnimationFrame(step);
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
      setGesture({ kind: "pan", fromX: pointerX, domain });
    }
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const pointerX = getPointerX(event.clientX);

    if (gesture.kind === "brush") {
      setGesture({ ...gesture, toX: pointerX });
    }

    if (gesture.kind === "pan") {
      if (Math.abs(gesture.fromX - pointerX) < MIN_DRAG) return;
      // Time per pixel, with the dates shown when the drag started
      const [start, end] = gesture.domain;
      const time = ((gesture.fromX - pointerX) * (end - start)) / (right - left);
      show(moveDomain(gesture.domain, time, limitDomain));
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
      apply([x.invert(start).getTime(), x.invert(end).getTime()]);
    }

    if (gesture.kind === "pan") apply(domain);
  }

  // The browser took the pointer, as for a touch that turns into a scroll.
  function onPointerCancel() {
    if (gesture.kind !== "brush" && gesture.kind !== "pan") return;
    setGesture(IDLE);
    setPreview(null);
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
