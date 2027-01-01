/** Zero-based integer cell coordinates, independent of the world's tile scale. */
export interface RouteCell {
  readonly x: number;
  readonly y: number;
}
export interface RouteGrid<T> {
  readonly width: number;
  readonly height: number;
  get(x: number, y: number): T;
}
export interface GridRouteOptions<T> {
  walkable: (tile: T, x: number, y: number) => boolean;
  /** Diagonal steps cost one and require both adjacent orthogonal cells to be open. */
  diagonal?: boolean;
  algorithm?: "astar" | "bfs";
  maxVisits?: number;
}

const directions = [
  [0, -1],
  [-1, 0],
  [1, 0],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

function size(width: number, height: number) {
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width < 1 ||
    height < 1 ||
    width * height > 16_777_216
  )
    throw new RangeError(
      "Expected a positive grid with at most 16777216 cells",
    );
  return width * height;
}

/** Reusable FIFO buckets and scratch buffers for repeated unit-cost searches. */
export class GridRouter<T> {
  private readonly previous: Int32Array;
  private readonly distance: Uint32Array;
  private readonly buckets: number[][] = [[], [], []];
  private busy = false;
  private readonly grid: RouteGrid<T>;
  private readonly width: number;
  private readonly height: number;
  constructor(grid: RouteGrid<T>) {
    this.grid = grid;
    this.width = grid.width;
    this.height = grid.height;
    const cells = size(this.width, this.height);
    this.previous = new Int32Array(cells);
    this.distance = new Uint32Array(cells);
  }
  /** The grid must keep its dimensions. Cell values may change between calls. */
  find(
    start: RouteCell,
    goal: RouteCell,
    options: GridRouteOptions<T>,
  ): { steps: RouteCell[]; cost: number; visits: number } | null {
    if (this.busy) throw new Error("Cannot re-enter a grid search");
    this.busy = true;
    try {
      return this.search(start, goal, options);
    } finally {
      this.busy = false;
    }
  }

  private search(
    start: RouteCell,
    goal: RouteCell,
    {
      walkable,
      diagonal = false,
      algorithm = "astar",
      maxVisits = this.previous.length,
    }: GridRouteOptions<T>,
  ) {
    const { width: w, height: h, grid, previous, distance, buckets } = this;
    if (grid.width !== w || grid.height !== h)
      throw new RangeError("Grid dimensions changed");
    if (!Number.isSafeInteger(maxVisits) || maxVisits < 1)
      throw new RangeError("Invalid maxVisits");
    if (algorithm !== "astar" && algorithm !== "bfs")
      throw new RangeError("Invalid grid search algorithm");
    const valid = (x: number, y: number) => x >= 0 && x < w && y >= 0 && y < h;
    const open = (x: number, y: number) => walkable(grid.get(x, y), x, y);
    const { x: sx, y: sy } = start,
      { x: gx, y: gy } = goal;
    if (
      ![sx, sy, gx, gy].every(Number.isInteger) ||
      !valid(sx, sy) ||
      !valid(gx, gy)
    )
      throw new RangeError("Expected in-bounds integer cells");
    if (!open(sx, sy) || !open(gx, gy)) return null;
    const first = sy * w + sx,
      target = gy * w + gx;
    const estimate = (x: number, y: number) => {
      if (algorithm === "bfs") return 0;
      const dx = Math.abs(x - gx),
        dy = Math.abs(y - gy);
      return diagonal ? Math.max(dx, dy) : dx + dy;
    };
    // A unit step can increase g+h by only 0, 1 or 2. Reuse three FIFO
    // queues and discard superseded entries when their priority comes up.
    for (const queue of buckets) queue.length = 0;
    distance.fill(0);
    distance[first] = 1; // store g + 1 so zero denotes unseen
    let priority = estimate(sx, sy),
      highest = priority,
      visits = 0;
    buckets[priority % 3]?.push(first);
    for (; priority <= highest; priority++) {
      const queue = buckets[priority % 3] as number[];
      for (let head = 0; head < queue.length; head++) {
        const cell = queue[head] as number;
        const x = cell % w,
          y = Math.floor(cell / w);
        const cost = (distance[cell] as number) - 1;
        if (cost + estimate(x, y) !== priority) continue;
        if (++visits > maxVisits)
          throw new RangeError("Route visit limit exceeded");
        if (cell === target) {
          const steps: RouteCell[] = [];
          for (let at = cell; at !== first; at = previous[at] as number)
            steps.push({ x: at % w, y: Math.floor(at / w) });
          return { steps: steps.reverse(), cost, visits };
        }
        for (const [dx, dy] of directions) {
          if (dx && dy && !diagonal) break;
          const nx = x + dx,
            ny = y + dy;
          if (!valid(nx, ny)) continue;
          const next = ny * w + nx;
          const known = distance[next] as number;
          if (known && known <= cost + 2) continue;
          if (!open(nx, ny) || (dx && dy && (!open(nx, y) || !open(x, ny))))
            continue;
          previous[next] = cell;
          distance[next] = cost + 2;
          const rank = cost + 1 + estimate(nx, ny);
          buckets[rank % 3]?.push(next);
          highest = Math.max(highest, rank);
        }
      }
      queue.length = 0;
    }
    return null;
  }
}

/** One-shot search. Steps exclude the start and include the goal. */
export function findGridRoute<T>(
  grid: RouteGrid<T>,
  start: RouteCell,
  goal: RouteCell,
  options: GridRouteOptions<T>,
) {
  return new GridRouter(grid).find(start, goal, options);
}
