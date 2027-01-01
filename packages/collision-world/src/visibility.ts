import { EngineError } from "@simpludify/foundation";
import type { Point } from "@simpludify/spatial";
import type { CollisionWorld, RaycastOptions } from "./collision";

export interface VisibilityOptions {
  /** World-space obstacle vertices. Each nearby vertex adds three sample rays. */
  readonly corners?: readonly Point[];
  /** Uniform rays over one circle. Defaults to 96. */
  readonly samples?: number;
  /** Angle in radians to sample on either side of a corner. Defaults to 0.0001. */
  readonly cornerOffset?: number;
  readonly raycast?: RaycastOptions;
}

const tau = 2 * Math.PI;
/** Approximate a visibility boundary for display. The closing edge is implicit. */
export function visibilityPolygon(
  world: Pick<CollisionWorld, "raycast">,
  origin: Point,
  radius: number,
  {
    corners = [],
    samples = 96,
    cornerOffset = 0.0001,
    raycast,
  }: VisibilityOptions = {},
): readonly Point[] {
  if (
    !Number.isFinite(origin.x) ||
    !Number.isFinite(origin.y) ||
    !Number.isFinite(radius) ||
    radius <= 0 ||
    !Number.isInteger(samples) ||
    samples < 3 ||
    samples > 65536 ||
    !Number.isFinite(cornerOffset) ||
    cornerOffset <= 0 ||
    cornerOffset >= Math.PI
  )
    throw new EngineError(
      "INVALID_VALUE",
      "Invalid visibility origin, radius, sample count or corner offset",
    );
  const angles = Array.from(
    { length: samples },
    (_, i) => (i * tau) / samples - Math.PI,
  );
  for (const corner of corners) {
    if (!Number.isFinite(corner.x) || !Number.isFinite(corner.y))
      throw new EngineError(
        "INVALID_VALUE",
        "Expected a finite visibility corner",
      );
    const dx = corner.x - origin.x,
      dy = corner.y - origin.y;
    if ((dx === 0 && dy === 0) || Math.hypot(dx, dy) > radius) continue;
    const angle = Math.atan2(dy, dx);
    for (const a of [angle - cornerOffset, angle, angle + cornerOffset])
      angles.push(a < -Math.PI ? a + tau : a >= Math.PI ? a - tau : a);
  }
  angles.sort((a, b) => a - b);
  const points: Point[] = [];
  let last: number | undefined;
  for (const a of angles) {
    if (a === last) continue;
    last = a;
    const to = {
      x: origin.x + Math.cos(a) * radius,
      y: origin.y + Math.sin(a) * radius,
    };
    points.push(world.raycast({ from: origin, to }, raycast)?.point ?? to);
  }
  return points;
}

/** One observer per cache. Change revision after edits to blockers or query options. */
export class VisibilityCache {
  private readonly world: Pick<CollisionWorld, "raycast">;
  private readonly options: VisibilityOptions;
  private last:
    | {
        x: number;
        y: number;
        radius: number;
        revision: number;
        points: readonly Point[];
      }
    | undefined;
  constructor(
    world: Pick<CollisionWorld, "raycast">,
    options: VisibilityOptions = {},
  ) {
    this.world = world;
    this.options = options;
  }
  sample(origin: Point, radius: number, revision: number): readonly Point[] {
    const { x, y } = origin;
    const last = this.last;
    if (
      last &&
      last.x === x &&
      last.y === y &&
      last.radius === radius &&
      last.revision === revision
    )
      return last.points;
    const points = visibilityPolygon(this.world, origin, radius, this.options);
    this.last = { x, y, radius, revision, points };
    return points;
  }
  clear(): void {
    this.last = undefined;
  }
}
