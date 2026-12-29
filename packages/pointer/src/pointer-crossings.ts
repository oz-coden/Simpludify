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

interface Crossing {
  /** Index in the supplied lines, even on a reverse traversal. */
  readonly index: number;
  /** Fraction along the original segment, in (0, 1]. */
  readonly fraction: number;
}

export interface PointerCrossing extends Sample, Crossing {}

export interface AxisSample {
  /** Position in the same units as the supplied lines. */
  readonly position: number;
  /** Optional timestamp on one shared clock. */
  readonly time?: number;
}

export interface AxisCrossing extends AxisSample, Crossing {}

function interpolate(a: number, b: number, fraction: number): number {
  // Keep tied timestamps and final coordinates exact across chained segments.
  if (a === b || fraction === 1) return b;
  const delta = b - a;
  return Number.isFinite(delta)
    ? a + delta * fraction
    : a * (1 - fraction) + b * fraction;
}

function crossings<T>(
  start: number,
  end: number,
  lines: readonly number[],
  fromTime: number | undefined,
  toTime: number | undefined,
  hit: (
    index: number,
    position: number,
    fraction: number,
    time: number | undefined,
  ) => T,
): T[] {
  const span = end - start;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(span)
  )
    throw new EngineError("INVALID_VALUE", "Expected a finite displacement");
  if (
    (fromTime !== undefined && !Number.isFinite(fromTime)) ||
    (toTime !== undefined && !Number.isFinite(toTime)) ||
    (fromTime !== undefined && toTime !== undefined && toTime < fromTime)
  )
    throw new EngineError(
      "INVALID_VALUE",
      "Expected finite nondecreasing timestamps",
    );
  const hits: T[] = [];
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
    // A distinct hit can round to zero when the ratio is subnormal.
    const fraction = Math.max(Number.MIN_VALUE, (line - start) / span);
    const time =
      fromTime !== undefined && toTime !== undefined
        ? interpolate(fromTime, toTime, fraction)
        : undefined;
    hits.push(hit(index, line, fraction, time));
  }
  return start > end ? hits.reverse() : hits;
}

/** Cross strictly increasing positions in travel order, excluding the start and including the end. */
export function axisCrossings(
  from: Required<AxisSample>,
  to: Required<AxisSample>,
  lines: readonly number[],
): Required<AxisCrossing>[];
export function axisCrossings(
  from: AxisSample,
  to: AxisSample,
  lines: readonly number[],
): AxisCrossing[];
export function axisCrossings(
  from: AxisSample,
  to: AxisSample,
  lines: readonly number[],
): AxisCrossing[] {
  return crossings(
    from.position,
    to.position,
    lines,
    from.time,
    to.time,
    (index, position, fraction, time) => ({
      index,
      position,
      fraction,
      ...(time === undefined ? {} : { time }),
    }),
  );
}

function validate(sample: Sample) {
  if (
    !Number.isSafeInteger(sample.pointerId) ||
    !Number.isFinite(sample.screen.x) ||
    !Number.isFinite(sample.screen.y) ||
    !Number.isFinite(sample.world.x) ||
    !Number.isFinite(sample.world.y)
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
  if (from.pointerId !== to.pointerId)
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

  return crossings(
    from[space][axis],
    to[space][axis],
    lines,
    from.time,
    to.time,
    (index, line, fraction, time) => {
      const screen = {
        space: "screen" as const,
        x: interpolate(from.screen.x, to.screen.x, fraction),
        y: interpolate(from.screen.y, to.screen.y, fraction),
      };
      const world = {
        space: "world" as const,
        x: interpolate(from.world.x, to.world.x, fraction),
        y: interpolate(from.world.y, to.world.y, fraction),
      };
      // An exact boundary can serve as the next segment's start without a duplicate hit.
      const point = space === "screen" ? screen : world;
      point[axis] = line;
      return {
        index,
        fraction,
        pointerId: from.pointerId,
        screen,
        world,
        ...(time === undefined ? {} : { time }),
      };
    },
  );
}
