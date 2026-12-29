import { EngineError } from "@simpludify/foundation";
import type { PointerInfo } from "@simpludify/input";

type Sample = Pick<PointerInfo, "pointerId" | "screen" | "world" | "time">;

export interface PointerCrossingOptions {
  /** Compare the x coordinate for vertical lines, y for horizontal lines. */
  readonly axis: "x" | "y";
  /** Strictly increasing coordinates in the chosen space. */
  readonly lines: readonly number[];
  /** Defaults to host-local screen coordinates. */
  readonly space?: "screen" | "world";
}

export interface PointerCrossing extends Sample {
  /** Index in the supplied lines, even on a reverse traversal. */
  readonly index: number;
  /** Fraction along the original segment, in (0, 1]. */
  readonly fraction: number;
}

function validate(sample: Sample) {
  if (
    !Number.isSafeInteger(sample.pointerId) ||
    !Number.isFinite(sample.screen.x) ||
    !Number.isFinite(sample.screen.y) ||
    !Number.isFinite(sample.world.x) ||
    !Number.isFinite(sample.world.y) ||
    (sample.time !== undefined && !Number.isFinite(sample.time))
  )
    throw new EngineError("INVALID_VALUE", "Invalid pointer sample");
}

/** Estimate line crossings along one straight pointer segment, in travel order. */
export function pointerCrossings(
  from: Sample,
  to: Sample,
  { axis, lines, space = "screen" }: PointerCrossingOptions,
): PointerCrossing[] {
  validate(from);
  validate(to);
  if (
    from.pointerId !== to.pointerId ||
    (from.time !== undefined && to.time !== undefined && to.time < from.time)
  )
    throw new EngineError(
      "INVALID_VALUE",
      "Expected consecutive samples from one pointer",
    );
  if (
    (space !== "screen" && space !== "world") ||
    (axis !== "x" && axis !== "y")
  )
    throw new EngineError(
      "INVALID_VALUE",
      "Invalid pointer crossing axis or space",
    );

  const start = from[space][axis];
  const end = to[space][axis];
  const span = end - start;
  if (!Number.isFinite(span))
    throw new EngineError(
      "INVALID_VALUE",
      "Pointer displacement must be finite",
    );
  const hits: PointerCrossing[] = [];
  let previous = -Infinity;
  for (const [index, line] of lines.entries()) {
    if (!Number.isFinite(line) || line <= previous)
      throw new EngineError(
        "INVALID_VALUE",
        "Expected strictly increasing finite lines",
      );
    previous = line;
    if (!(start < line && line <= end) && !(end <= line && line < start))
      continue;
    const fraction = (line - start) / span;
    // Keep tied timestamps exact so a hit can start the next segment.
    const lerp = (a: number, b: number) => {
      if (a === b || fraction === 1) return b;
      const delta = b - a;
      return Number.isFinite(delta)
        ? a + delta * fraction
        : a * (1 - fraction) + b * fraction;
    };
    const screen = {
      space: "screen" as const,
      x: lerp(from.screen.x, to.screen.x),
      y: lerp(from.screen.y, to.screen.y),
    };
    const world = {
      space: "world" as const,
      x: lerp(from.world.x, to.world.x),
      y: lerp(from.world.y, to.world.y),
    };
    // An exact boundary can serve as the next segment's start without a duplicate hit.
    const point = space === "screen" ? screen : world;
    point[axis] = line;
    hits.push({
      index,
      fraction,
      pointerId: from.pointerId,
      screen,
      world,
      ...(from.time !== undefined && to.time !== undefined
        ? { time: lerp(from.time, to.time) }
        : {}),
    });
  }
  return start > end ? hits.reverse() : hits;
}
