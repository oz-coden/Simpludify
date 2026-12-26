import { CanvasBoundsIndex } from "./canvas-bounds-index";
import { containsUI, intersectUI } from "./canvas-layout";
import type { CanvasNode, UIBounds } from "./canvas-node";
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
  private readonly ranges = new Map<CanvasNode, Range>();
  private readonly focus: CanvasNode[] = [];
  private readonly bounds: CanvasBoundsIndex;
  private readonly changed = new Set<number>();
  constructor(
    root: CanvasNode,
    private readonly counters: {
      indexVisits: number;
      hitVisits: number;
      focusVisits: number;
    },
  ) {
    this.append(root);
    this.bounds = new CanvasBoundsIndex(this.items.length, (i) => {
      const item = this.items[i];
      return item?.active ? item.node.bounds : undefined;
    });
    this.counters.indexVisits += this.bounds.fitVisits;
  }

  private append(node: CanvasNode): void {
    if (!node.visible || node.disposed) return;
    this.counters.indexVisits++;
    const start = this.items.length;
    const focus = node.interactive ? this.focus.push(node) - 1 : -1;
    this.items.push({ node, bars: false, active: active(node, false) });
    for (const child of node.children) this.append(child);
    if (node.style.scroll)
      this.items.push({ node, bars: true, active: active(node, true) });
    this.ranges.set(node, { start, end: this.items.length, focus });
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
    accepts: (node: CanvasNode) => boolean,
  ): CanvasNode | undefined {
    const step = reverse ? -1 : 1;
    const position =
      current && accepts(current) ? this.ranges.get(current)?.focus : undefined;
    let i =
      position !== undefined && position >= 0
        ? position + step
        : reverse
          ? this.focus.length - 1
          : 0;
    for (; i >= 0 && i < this.focus.length; i += step) {
      const node = this.focus[i];
      this.counters.focusVisits++;
      if (node && accepts(node)) return node;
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
