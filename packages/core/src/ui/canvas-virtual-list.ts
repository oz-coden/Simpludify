import { EngineError } from "../foundation/diagnostics";
import { cleanupAll } from "../foundation/lifetime";
import { CanvasNode, type CanvasStyle } from "./canvas-node";

export interface VirtualListOptions {
  readonly count: number;
  /** Fixed slot height in UI units, excluding the list gap. */
  readonly rowHeight: number;
  /** Extra rows above and below the viewport. Default 1. */
  readonly overscan?: number;
  /** Return a new, unowned tree. Persistent values belong in application data. */
  readonly createRow: (index: number) => CanvasNode;
  /** Inclusive logical search for rows that may contain Tab stops. For
   * display-only data use () => undefined. The default examines each row. */
  readonly nextFocusableRow?: (
    from: number,
    reverse: boolean,
  ) => number | undefined;
}

function checkCount(count: number): void {
  if (!Number.isSafeInteger(count) || count < 0)
    throw new EngineError(
      "INVALID_UI",
      "Virtual row counts must be nonnegative safe integers",
    );
}

function checkStyle(style: CanvasStyle): void {
  if (
    (style.scroll && style.scroll !== "vertical") ||
    (style.direction && style.direction !== "column") ||
    style.wrap ||
    (style.justify && style.justify !== "start")
  )
    throw new EngineError(
      "INVALID_UI",
      "Virtual lists use a vertical, unwrapped column",
    );
}

/** A bounded set of owned row trees. Logical indices never change meaning for
 * a mounted row, so a pending press cannot be recycled into another action. */
export class CanvasVirtualListNode extends CanvasNode {
  readonly rowHeight: number;
  readonly overscan: number;
  private createRow: VirtualListOptions["createRow"] | undefined;
  private findRow: VirtualListOptions["nextFocusableRow"];
  private length: number;
  private rows = new Map<number, CanvasNode>();
  private first = 0;
  private end = 0;
  private extra: number | undefined;
  private preparing = false;

  constructor(options: VirtualListOptions, style: CanvasStyle = {}) {
    checkStyle(style);
    super("panel", {
      style: {
        width: "100%",
        height: "100%",
        pointerEvents: "auto",
        scroll: "vertical",
        ...style,
        clip: true,
      },
    });
    checkCount(options.count);
    this.length = options.count;
    this.rowHeight = options.rowHeight;
    this.overscan = options.overscan ?? 1;
    checkCount(this.overscan);
    if (
      !(this.rowHeight > 0) ||
      !Number.isFinite(this.rowHeight) ||
      typeof options.createRow !== "function" ||
      (options.nextFocusableRow !== undefined &&
        typeof options.nextFocusableRow !== "function")
    )
      throw new EngineError(
        "INVALID_UI",
        "A virtual list needs a positive row height and a row factory",
      );
    this.createRow = options.createRow;
    this.findRow = options.nextFocusableRow;
    this.onDispose(() => {
      this.rows.clear();
      this.createRow = undefined;
      this.findRow = undefined;
    });
  }
  get count(): number {
    return this.length;
  }
  getRow(index: number): CanvasNode | undefined {
    const row = this.rows.get(index);
    return row?.parent === this && !row.disposed ? row : undefined;
  }
  /** Replace the data generation. Old rows and pending operations are released. */
  refresh(count = this.length): void {
    this.assertMutable();
    checkCount(count);
    this.length = count;
    this.extra = undefined;
    this.rows.clear();
    if (this.children.length) super.clear();
    else this.changed("layout");
  }
  override clear(): void {
    this.refresh(0);
  }
  override add(..._nodes: CanvasNode[]): this {
    throw this.ownershipError();
  }
  override remove(_node: CanvasNode): boolean {
    throw this.ownershipError();
  }
  override move(_node: CanvasNode, _index: number): this {
    throw this.ownershipError();
  }
  private ownershipError() {
    return new EngineError(
      "UI_OWNERSHIP",
      "Virtual rows are managed by the list. Update the data and call refresh().",
    );
  }
  private assertMutable() {
    if (this.disposed)
      throw new EngineError("OWNER_DISPOSED", "Virtual list is disposed");
    if (this.preparing)
      throw new EngineError(
        "INVALID_UI",
        "Virtual row preparation cannot be reentered",
      );
  }
  override setStyle(style: CanvasStyle): void {
    this.assertMutable();
    checkStyle(style);
    super.setStyle(style);
  }
  /** Align a logical row with the top of the last laid out viewport. */
  scrollToRow(index: number): boolean {
    this.assertMutable();
    if (!Number.isSafeInteger(index) || index < 0 || index >= this.count)
      throw new EngineError("INVALID_UI", "Virtual row index is out of range");
    return this.scrollTo(0, index * (this.rowHeight + this.style.gap));
  }
  private window(height: number) {
    const stride = this.rowHeight + this.style.gap;
    const y = this.scrollY - this.style.padding;
    const first = Math.max(0, Math.floor(y / stride) - this.overscan);
    const end =
      height > 0
        ? Math.min(
            this.length,
            Math.ceil((y + height) / stride) + this.overscan,
          )
        : 0;
    return { first, end };
  }
  override setScrollPosition(x: number, y: number): boolean {
    if (this.disposed) return false;
    this.assertMutable();
    if (!super.setScrollPosition(x, y)) return false;
    const { first, end } = this.window(this.layoutBounds.height);
    if (first !== this.first || end !== this.end || this.extra !== undefined) {
      this.extra = undefined;
      this.ui?.invalidate({ kind: "layout" });
    }
    return true;
  }

  /** @internal Search must advance even with stale data or disabled controls. */
  candidate(from: number, reverse: boolean): number | undefined {
    const next = this.findRow ? this.findRow(from, reverse) : from;
    if (next === undefined) return;
    if (
      !Number.isSafeInteger(next) ||
      next < 0 ||
      next >= this.count ||
      (reverse ? next > from : next < from)
    )
      throw new EngineError(
        "INVALID_UI",
        "Invalid virtual focus search result",
      );
    return next;
  }

  /** @internal Materialize at most one additional candidate for logical Tab traversal. */
  probe(index: number, flush: () => void): CanvasNode | undefined {
    if (!this.getRow(index)) {
      this.extra = index;
      this.ui?.invalidate({ kind: "layout" });
      flush();
    }
    return this.getRow(index);
  }

  /** @internal Layout owns the slot rectangles. Never iterate the logical data set. */
  arrangeRows(
    height: number,
    place: (node: CanvasNode, y: number) => void,
  ): void {
    this.assertMutable();
    const create = this.createRow;
    if (!create)
      throw new EngineError("OWNER_DISPOSED", "Virtual list is disposed");
    const { gap, padding } = this.style;
    const stride = this.rowHeight + gap;
    const extent = this.length
      ? (this.length - 1) * stride + this.rowHeight
      : 0;
    const max = Math.max(0, extent + 2 * padding - height);
    if (
      !Number.isFinite(stride) ||
      !Number.isFinite(max) ||
      extent > Number.MAX_SAFE_INTEGER
    )
      throw new EngineError(
        "INVALID_UI",
        "Virtual list extent is out of range",
      );
    this.setScrollRange(0, max);
    const { first, end } = this.window(height);
    const next = new Map<number, CanvasNode>();
    const created: CanvasNode[] = [];
    const include = (i: number) => {
      let row = this.getRow(i);
      if (!row) {
        row = create(i);
        if (
          !(row instanceof CanvasNode) ||
          row.parent ||
          row.owner ||
          row.disposed ||
          row === this
        )
          throw this.ownershipError();
        created.push(row);
      }
      next.set(i, row);
    };
    this.preparing = true;
    try {
      try {
        if (this.extra !== undefined && this.extra < first) include(this.extra);
        for (let i = first; i < end; i++) include(i);
        if (this.extra !== undefined && this.extra >= end) include(this.extra);
        this.replaceRows([...next.values()]);
      } catch (error) {
        try {
          cleanupAll(
            created
              .filter((n) => !n.parent && !n.owner)
              .map((n) => () => n.dispose()),
            "Virtual row cleanup failed",
          );
        } catch (cleanup) {
          throw new AggregateError(
            [error, cleanup],
            "Virtual list preparation failed",
          );
        }
        throw error;
      }
      this.rows = next;
      this.first = first;
      this.end = end;
      for (const [i, row] of next)
        if (row.visible && !row.disposed) place(row, padding + i * stride);
    } finally {
      this.preparing = false;
    }
  }

  /** @internal Find the direct row containing a descendant without consulting data. */
  indexOfRow(row: CanvasNode): number {
    for (const [i, current] of this.rows) if (current === row) return i;
    return -1;
  }
}

export function CanvasVirtualList(
  options: VirtualListOptions,
  style?: CanvasStyle,
): CanvasVirtualListNode {
  return new CanvasVirtualListNode(options, style);
}

/** @internal Traverse logical row order independently of the scroll window.
 * A probe mounts a row before testing actual clipping, visibility and controls. */
export function virtualFocus(
  list: CanvasVirtualListNode,
  current: CanvasNode | undefined,
  reverse: boolean,
  flush: () => void,
  accepts: (node: CanvasNode) => boolean,
): CanvasNode | undefined {
  const step = reverse ? -1 : 1;
  const path = new Map<CanvasNode, CanvasNode>();
  for (let n = current; n?.parent; n = n.parent) path.set(n.parent, n);
  const search = (node: CanvasNode): CanvasNode | undefined => {
    if (!node.available) return;
    const active = path.get(node);
    if (node instanceof CanvasVirtualListNode) {
      if (!node.bounds.width || !node.bounds.height) return;
      const start = active
        ? node.indexOfRow(active)
        : reverse
          ? node.count - 1
          : 0;
      for (let i = start; i >= 0 && i < node.count; i += step) {
        const candidate =
          active && i === start ? i : node.candidate(i, reverse);
        if (candidate === undefined) return;
        i = candidate;
        const row = node.probe(i, flush);
        const found = row && search(row);
        if (found) return found;
      }
    } else if (node.interactive) {
      if (node !== current && accepts(node)) return node;
    } else {
      const children = node.children;
      const start = active
        ? children.indexOf(active)
        : reverse
          ? children.length - 1
          : 0;
      for (let i = start; i >= 0 && i < children.length; i += step) {
        const child = children[i];
        const found = child && search(child);
        if (found) return found;
      }
    }
  };
  return search(list);
}
