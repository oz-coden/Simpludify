import { Actor } from "@simpludify/scene";
import { Transform } from "@simpludify/spatial";
import { Renderable, type RenderableOptions, Shape } from "./components";

export interface ShapeOptions
  extends Omit<RenderableOptions, "width" | "height" | "source"> {
  id?: string;
  x?: number;
  y?: number;
}
export interface BoxOptions extends ShapeOptions {
  width: number;
  height: number;
}
export interface CircleOptions extends ShapeOptions {
  radius: number;
}

export class ShapeActor extends Actor {
  get transform(): Transform {
    return this.require(Transform.type);
  }
  get visual(): Renderable {
    return this.require(Renderable.type);
  }
}

function shapeActor(
  shape: Shape,
  { id, x, y, ...options }: BoxOptions,
): ShapeActor {
  const transform = new Transform({ x: x ?? 0, y: y ?? 0 });
  const visual = new Renderable({
    ...options,
    source: { kind: "shape", shape },
  });
  const actor = new ShapeActor(id === undefined ? {} : { id });
  actor.add(transform);
  actor.add(visual);
  return actor;
}

/** Centered world-space rectangle. No collision or motion components. */
export function Box(options: BoxOptions): ShapeActor {
  return shapeActor(Shape.Box, options);
}

/** Centered world-space disc. Radius is measured before visual scaling. */
export function Circle({ radius, ...options }: CircleOptions): ShapeActor {
  return shapeActor(Shape.Circle, {
    ...options,
    width: 2 * radius,
    height: 2 * radius,
  });
}
