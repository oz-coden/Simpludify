import { EngineError } from "@simpludify/foundation";
import { Grid } from "@simpludify/grid";
import type { Point, TileGeometry, TilePoint } from "@simpludify/spatial";

import type { GridSource } from "./grid-source";

/** One caller-owned view per cell. Geometry and origin apply to both placement and picking. */
export class GridView<T, V, G extends GridSource<T> = Grid<T>> {
  readonly grid: G;
  readonly geometry: TileGeometry;
  private readonly views: Grid<V>;
  private readonly origin: Point;

  constructor(
    grid: GridSource<T> & G,
    geometry: TileGeometry,
    create: (center: Point, x: number, y: number) => V,
    origin: Point = { x: 0, y: 0 },
  ) {
    this.grid = grid;
    this.geometry = geometry;
    if (!Number.isFinite(origin.x) || !Number.isFinite(origin.y))
      throw new EngineError("INVALID_VALUE", "Grid origin must be finite");
    this.origin = { x: origin.x, y: origin.y };
    this.views = Grid.generate(grid.width, grid.height, (x, y) => {
      const center = geometry.center(x, y);
      return create(
        { x: center.x + this.origin.x, y: center.y + this.origin.y },
        x,
        y,
      );
    });
  }

  pick(world: Point): TilePoint | undefined {
    const cell = this.geometry.worldToTile(
      world.x - this.origin.x,
      world.y - this.origin.y,
    );
    return this.views.inBounds(cell.x, cell.y) ? cell : undefined;
  }
  at(x: number, y: number): V {
    return this.views.get(x, y);
  }
  /** Read exactly one live cell. Bounds are checked before consulting the model. */
  refreshAt(
    x: number,
    y: number,
    update: (view: V, value: T, x: number, y: number) => void,
  ): void {
    const view = this.views.get(x, y);
    update(view, this.grid.get(x, y), x, y);
  }
  /** Visit only the requested cells, in caller order, including duplicates. */
  refreshCells(
    cells: Iterable<Point>,
    update: (view: V, value: T, x: number, y: number) => void,
  ): void {
    for (const { x, y } of cells) this.refreshAt(x, y, update);
  }
  /** Read the live model in row-major order, including in-place changes. */
  refresh(update: (view: V, value: T, x: number, y: number) => void): void {
    this.views.forEach((view, x, y) => {
      update(view, this.grid.get(x, y), x, y);
    });
  }
}
