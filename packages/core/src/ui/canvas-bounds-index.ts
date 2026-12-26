import type { UIBounds } from "./canvas-node";

type Bounds = { left: number; top: number; right: number; bottom: number };
type Intersects = (
  left: number,
  top: number,
  right: number,
  bottom: number,
) => boolean;
const fanout = 8;

/** Pack leaves while the layout already has each ordered rectangle in hand. */
export class CanvasBoundsLeaves {
  readonly groups: Bounds[] = [];
  add(index: number, rect: UIBounds | undefined): void {
    const slot = Math.floor(index / fanout);
    this.groups[slot] ??= {
      left: Infinity,
      top: Infinity,
      right: -Infinity,
      bottom: -Infinity,
    };
    const b = this.groups[slot];
    if (!rect) return;
    b.left = Math.min(b.left, rect.x);
    b.top = Math.min(b.top, rect.y);
    b.right = Math.max(b.right, rect.x + rect.width);
    b.bottom = Math.max(b.bottom, rect.y + rect.height);
  }
}

/** @internal Packed, ordered UI rectangles. Refit [start,end) after motion.
 * Build a new index whenever membership or order changes. Rectangles are half-open.
 */
export class CanvasBoundsIndex {
  private readonly levels: Bounds[][] = [];
  fitVisits = 0;
  queryVisits = 0;
  constructor(
    private readonly count: number,
    private readonly at: (index: number) => UIBounds | undefined,
    leaves?: CanvasBoundsLeaves,
  ) {
    if (leaves && count > fanout) {
      this.levels.push(leaves.groups);
      this.fit(0, leaves.groups.length, 1, leaves.groups.length);
    } else this.refit(0, count);
  }

  /** Batch flag changes until a point query actually needs them. Cap repeated
   * leaf-to-root work at the cost of one linear refit. */
  refitItems(items: ReadonlySet<number>): void {
    if (items.size * fanout * this.levels.length >= this.count)
      this.refit(0, this.count);
    else for (const i of items) this.refit(i, i + 1);
  }

  refit(start: number, end: number): void {
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      start > end ||
      end > this.count
    )
      throw new RangeError("Invalid UI bounds range");
    if (start === end) return;
    this.fit(start, end, 0, this.count);
  }
  private fit(start: number, end: number, level: number, count: number): void {
    for (; count > fanout; level++) {
      const groups = this.levels[level] ?? [];
      this.levels[level] = groups;
      const previous = this.levels[level - 1];
      start = Math.floor(start / fanout);
      end = Math.ceil(end / fanout);
      for (let i = start; i < end; i++) {
        let left = Infinity,
          top = Infinity,
          right = -Infinity,
          bottom = -Infinity;
        const limit = Math.min((i + 1) * fanout, count);
        for (let j = i * fanout; j < limit; j++) {
          this.fitVisits++;
          if (previous) {
            const b = previous[j];
            if (!b) continue;
            left = Math.min(left, b.left);
            top = Math.min(top, b.top);
            right = Math.max(right, b.right);
            bottom = Math.max(bottom, b.bottom);
          } else {
            const b = this.at(j);
            if (!b) continue;
            left = Math.min(left, b.x);
            top = Math.min(top, b.y);
            right = Math.max(right, b.x + b.width);
            bottom = Math.max(bottom, b.y + b.height);
          }
        }
        groups[i] = { left, top, right, bottom };
      }
      count = groups.length;
    }
  }

  /** Topmost accepted point hit, including overlays above their children. */
  lastAt<T>(
    x: number,
    y: number,
    accept: (index: number) => T | undefined,
  ): T | undefined {
    return this.search(
      0,
      true,
      (l, t, r, b) => x >= l && x < r && y >= t && y < b,
      accept,
    );
  }

  /** Later overlapping rectangles, in original paint order. */
  overlaps(box: UIBounds, first: number): UIBounds[] {
    const matches: UIBounds[] = [];
    if (box.width <= 0 || box.height <= 0 || first >= this.count)
      return matches;
    const right = box.x + box.width,
      bottom = box.y + box.height;
    this.search(
      first,
      false,
      (l, t, r, b) => l < right && t < bottom && r > box.x && b > box.y,
      (_, bounds) => {
        if (bounds.width > 0 && bounds.height > 0) matches.push(bounds);
        return undefined;
      },
    );
    return matches;
  }

  private search<T>(
    first: number,
    reverse: boolean,
    intersects: Intersects,
    visit: (index: number, box: UIBounds) => T | undefined,
  ): T | undefined {
    const scan = (level: number, start: number): T | undefined => {
      const groups = this.levels[level];
      const end = Math.min(start + fanout, groups?.length ?? this.count);
      const stride = fanout ** (level + 1);
      const begin = Math.max(start, Math.floor(first / stride));
      for (let j = begin; j < end; j++) {
        const i = reverse ? end - 1 - (j - begin) : j;
        this.queryVisits++;
        if (groups) {
          const b = groups[i];
          if (!b || !intersects(b.left, b.top, b.right, b.bottom)) continue;
          const result = scan(level - 1, i * fanout);
          if (result !== undefined) return result;
        } else {
          const b = this.at(i);
          if (!b || !intersects(b.x, b.y, b.x + b.width, b.y + b.height))
            continue;
          const result = visit(i, b);
          if (result !== undefined) return result;
        }
      }
      return undefined;
    };
    return scan(this.levels.length - 1, 0);
  }
}
