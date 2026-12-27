import { EngineError, positive } from "@simpludify/foundation";

interface Rectangle {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

function point(x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y))
    throw new EngineError(
      "INVALID_VALUE",
      "Diamond coordinates must be finite",
    );
  return { x: x || 0, y: y || 0 };
}
function index(n: number) {
  if (!Number.isSafeInteger(n))
    throw new EngineError(
      "INVALID_VALUE",
      "Diamond indices must be safe integers",
    );
  return n || 0;
}
function bounds(b: Rectangle) {
  point(b.x, b.y);
  point(b.x + b.width, b.y + b.height);
  if (b.width < 0 || b.height < 0)
    throw new EngineError(
      "INVALID_VALUE",
      "Diamond bounds must have nonnegative extents",
    );
}
const cell = (x: number, y: number) => ({
  space: "tile" as const,
  x: index(x),
  y: index(y),
});

/** Continuous grid coordinates. The origin is the top vertex of cell (0,0). */
export class DiamondProjection {
  readonly width: number;
  readonly height: number;
  constructor(options: { width: number; height?: number }) {
    this.width = positive(options.width, "tile width");
    this.height = positive(options.height ?? this.width / 2, "tile height");
    if (this.width / 2 === 0 || this.height / 2 === 0)
      throw new EngineError(
        "INVALID_VALUE",
        "Diamond half-extents must be positive",
      );
    Object.freeze(this);
  }
  /** Whole grid coordinates locate vertices. Add 0.5 on each axis for a cell center. */
  project(column: number, row: number) {
    return point(
      (column - row) * (this.width / 2),
      (column + row) * (this.height / 2),
    );
  }
  /** Continuous inverse, before applying ownership or clipping to storage. */
  unproject(x: number, y: number) {
    const u = x / this.width,
      v = y / this.height;
    return point(u + v, v - u);
  }
  worldToTile(x: number, y: number) {
    const p = this.unproject(x, y);
    // Closed polygons prefer the lower row, then lower column. Inverse
    // grid distance equals twice the normalized edge cross product.
    const owner = (n: number) => Math.ceil(n - 2e-10) - 1;
    return cell(owner(p.x), owner(p.y));
  }
  /** Bounding boxes touching the query count. Clip the row intervals before iteration. */
  *tilesInBounds(box: Rectangle, limit?: Rectangle) {
    bounds(box);
    if (limit) {
      bounds(limit);
      index(limit.x);
      index(limit.y);
      index(limit.width);
      index(limit.height);
    }
    if (!box.width || !box.height || (limit && (!limit.width || !limit.height)))
      return;
    // A cell's box is centered at (column-row, column+row+1) in half-tile units.
    // Round only at the integer edges to retain cells on fractional boundaries.
    const lower = (n: number) =>
      Math.ceil(n - Number.EPSILON * 4 * Math.max(1, Math.abs(n)));
    const upper = (n: number) => -lower(-n);
    const left = lower(box.x / (this.width / 2) - 1);
    const right = upper((box.x + box.width) / (this.width / 2) + 1);
    const top = lower(box.y / (this.height / 2) - 2);
    const bottom = upper((box.y + box.height) / (this.height / 2));
    const x0 = limit ? limit.x : -Infinity;
    const x1 = limit ? index(limit.x + (limit.width - 1)) : Infinity;
    const y0 = limit ? limit.y : -Infinity;
    const y1 = limit ? index(limit.y + (limit.height - 1)) : Infinity;
    const first = Math.max(
      y0,
      Math.ceil((top - right) / 2),
      top - x1,
      x0 - right,
    );
    const last = Math.min(
      y1,
      Math.floor((bottom - left) / 2),
      bottom - x0,
      x1 - left,
    );
    if (first > last) return;
    index(first);
    index(last);
    for (let y = first; y <= last; y++) {
      const from = index(Math.max(x0, left + y, top - y));
      const to = index(Math.min(x1, right + y, bottom - y));
      for (let x = from; x <= to; x++) yield cell(x, y);
    }
  }
}
