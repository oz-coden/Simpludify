import { CanvasBoundsIndex, CanvasBoundsLeaves } from "./canvas-bounds-index";
import { containsUI, intersectUI } from "./canvas-layout";
import type { CanvasNode, UIBounds } from "./canvas-node";
import { CanvasVirtualListNode } from "./canvas-virtual-list";
import {
  type CanvasScrollbar,
  canvasScrollbars,
  scrollbarContains,
} from "./scrollbar";

type Item = { node: CanvasNode; bars: boolean; active: boolean };

// Local flags can prune entire groups. Inherited flags are checked on the
// remaining hits so toggling a parent never has to rewrite all descendants.
function active(node: CanvasNode, bars: boolean): boolean {
  return (
    node.enabled &&
    !node.busy &&
    node.presentation.opacity > 0 &&
    (bars
      ? node.style.pointerEvents !== "none" && node.style.scrollbar !== "hidden"
      : node.style.pointerEvents === "auto")
  );
}
type Range = { start: number; end: number; focus: number };
type Hit = { node: CanvasNode; bar?: CanvasScrollbar };

/**
 * Packed bounds in paint order. A subtree occupies one contiguous range, including
 * its trailing bars. Grouping adjacent items preserves z order even when they move
 * outside a parent. Availability and clips are always read from the live path.
 */
export class CanvasIndex {
  private readonly items: Item[] = [];
  private list: CanvasVirtualListNode | undefined;
  private readonly windows = new Set<CanvasNode>();
  private leaves: CanvasBoundsLeaves | undefined = new CanvasBoundsLeaves();
  containsWindow(node: CanvasNode): boolean {
    return this.windows.has(node);
  }
  private readonly ranges = new Map<CanvasNode, Range>();
  private readonly focus: CanvasNode[] = [];
  private bounds!: CanvasBoundsIndex;
  private readonly changed = new Set<number>();
  constructor(
    private readonly counters: {
      indexBuilds: number;
      indexVisits: number;
      hitVisits: number;
      focusVisits: number;
    },
  ) {}

  /** Collect paint order as Flex emits rectangles. No second tree traversal. */
  enter(node: CanvasNode): void {
    if (!node.visible || node.disposed) return;
    const start = this.items.length;
    const window = node instanceof CanvasVirtualListNode;
    const focus =
      !this.list && (node.interactive || window)
        ? this.focus.push(node) - 1
        : -1;
    if (window) {
      for (
        let p: CanvasNode | undefined = node;
        p && !this.windows.has(p);
        p = p.parent
      )
        this.windows.add(p);
      this.list ??= node;
    }
    this.append(node, false);
    this.ranges.set(node, { start, end: start + 1, focus });
  }
  private append(node: CanvasNode, bars: boolean): void {
    const eligible = active(node, bars);
    this.counters.indexVisits++;
    this.leaves?.add(this.items.length, eligible ? node.bounds : undefined);
    this.items.push({ node, bars, active: eligible });
  }
  leave(node: CanvasNode): void {
    if (this.list === node) this.list = undefined;
    const range = this.ranges.get(node);
    if (!range) return;
    if (node.style.scroll) this.append(node, true);
    range.end = this.items.length;
  }
  finish(projected = false): void {
    this.bounds = new CanvasBoundsIndex(
      this.items.length,
      (i) => {
        const item = this.items[i];
        return item?.active ? item.node.bounds : undefined;
      },
      projected ? undefined : this.leaves,
    );
    this.leaves = undefined;
    this.counters.indexBuilds++;
    this.counters.indexVisits += this.bounds.fitVisits;
  }

  refresh(node: CanvasNode): void {
    const range = this.ranges.get(node);
    if (!range) return;
    this.refreshItem(range.start);
    if (node.style.scroll) this.refreshItem(range.end - 1);
  }

  private refreshItem(i: number): void {
    const item = this.items[i];
    if (!item) return;
    const next = active(item.node, item.bars);
    if (next === item.active) return;
    item.active = next;
    this.changed.add(i);
  }

  refit(node: CanvasNode): void {
    const range = this.ranges.get(node);
    if (!range) return;
    const before = this.bounds.fitVisits;
    this.bounds.refit(range.start, range.end);
    this.counters.indexVisits += this.bounds.fitVisits - before;
  }

  next(
    current: CanvasNode | undefined,
    reverse: boolean,
    resolve: (node: CanvasNode) => CanvasNode | undefined,
  ): CanvasNode | undefined {
    const step = reverse ? -1 : 1;
    const position = current ? this.ranges.get(current)?.focus : undefined;
    let i =
      position !== undefined && position >= 0
        ? position + step
        : reverse
          ? this.focus.length - 1
          : 0;
    for (; i >= 0 && i < this.focus.length; i += step) {
      const node = this.focus[i];
      this.counters.focusVisits++;
      const target = node && resolve(node);
      if (target) return target;
    }
    return undefined;
  }

  pick(
    x: number,
    y: number,
    scale: number,
    viewport: UIBounds,
  ): Hit | undefined {
    if (this.changed.size) {
      const start = this.bounds.fitVisits;
      this.bounds.refitItems(this.changed);
      this.changed.clear();
      this.counters.indexVisits += this.bounds.fitVisits - start;
    }
    const before = this.bounds.queryVisits;
    const result = this.bounds.lastAt<Hit>(x, y, (i) => {
      const item = this.items[i];
      if (!item) return;
      const { node, bars } = item;
      if ((!bars && node.style.pointerEvents !== "auto") || !node.available)
        return;
      const clip = clipPath(node, viewport);
      if (!containsUI(clip, x, y)) return;
      if (!bars) return { node };
      const overlays = canvasScrollbars(node);
      for (let j = overlays.length - 1; j >= 0; j--) {
        const bar = overlays[j];
        if (bar && scrollbarContains(bar, x, y, scale, clip))
          return { node, bar };
      }
    });
    this.counters.hitVisits += this.bounds.queryVisits - before;
    return result;
  }
}

export function clipPath(node: CanvasNode, viewport: UIBounds): UIBounds {
  const clip = node.parent ? clipPath(node.parent, viewport) : viewport;
  return node.style.clip || node.style.scroll
    ? intersectUI(clip, node.bounds)
    : clip;
}
