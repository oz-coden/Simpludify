import { EngineError, positive } from "../foundation/diagnostics";
import {
  cleanupAll,
  Lifetime,
  type LifetimeOwner,
} from "../foundation/lifetime";
import { CanvasIndex, clipPath } from "./canvas-index";
import {
  containsUI,
  intersectUI,
  layoutCanvas,
  type MeasureText,
} from "./canvas-layout";
import type { CanvasInvalidation, CanvasNode, UIBounds } from "./canvas-node";
import { CanvasVirtualListNode, virtualFocus } from "./canvas-virtual-list";
import type { CanvasScrollbar } from "./scrollbar";
export interface CanvasUIOptions {
  /** Host CSS pixels per UI unit, independent of Camera and DPR. Default 1. */ scale?: number;
}
/** A single Scene-owned screen UI tree, prepared detached and mounted at Scene commit. */
export class CanvasUI implements LifetimeOwner {
  private readonly lifetime = new Lifetime();
  private focusNode: CanvasNode | undefined;
  private factor: number;
  private dirty = true;
  private readonly regions = new Set<CanvasNode>();
  private regionLayouts = 0;
  private measure: MeasureText | undefined;
  private readonly projectionRoots = new Set<CanvasNode>();
  private projectionVisits = 0;
  private index: CanvasIndex | undefined;
  private readonly work = {
    indexBuilds: 0,
    indexVisits: 0,
    hitVisits: 0,
    focusVisits: 0,
  };
  private readonly moving = new Set<CanvasNode>();
  private projections = 0;
  private width = -1;
  private height = -1;
  private readonly listeners = new Set<(change: CanvasInvalidation) => void>();
  private removeScene: (() => void) | undefined;
  private visits = 0;
  private layouts = 0;
  private intrinsicVisits = 0;
  private constrainVisits = 0;
  private hits = 0;
  private nodes = 0;
  private errors: (error: unknown) => void = () => {};
  constructor(
    readonly scene: LifetimeOwner,
    readonly root: CanvasNode,
    options: CanvasUIOptions = {},
  ) {
    this.factor = positive(options.scale ?? 1, "ui.scale");
    if (scene.disposed || root.disposed || root.parent || root.owner)
      throw new EngineError(
        "UI_OWNERSHIP",
        "UI root must be alive and unowned",
      );
    root.owner = this;
    try {
      this.removeScene = scene.onDispose(() => this.dispose());
    } catch (error) {
      root.owner = undefined;
      throw error;
    }
  }
  get disposed(): boolean {
    return this.lifetime.disposed;
  }
  get scale(): number {
    return this.factor;
  }
  set scale(value: number) {
    if (this.disposed)
      throw new EngineError("OWNER_DISPOSED", "UI has been disposed");
    const next = positive(value, "ui.scale");
    if (next !== this.factor) {
      this.stopMotion();
      this.factor = next;
      this.invalidate({ kind: "layout" });
    }
  }
  get diagnostics() {
    return {
      layouts: this.layouts,
      regionLayouts: this.regionLayouts,
      scrollProjections: this.projections,
      activeMomentum: this.moving.size,
      layoutVisits: this.visits,
      intrinsicVisits: this.intrinsicVisits,
      constrainVisits: this.constrainVisits,
      nodes: this.nodes,
      hitTests: this.hits,
      projectionVisits: this.projectionVisits,
      ...this.work,
      subscriptions: this.listeners.size,
    };
  }
  onDispose(callback: () => void): () => void {
    return this.lifetime.onDispose(callback);
  }
  /** @internal */ setErrorHandler(handler: (error: unknown) => void): void {
    this.errors = handler;
  }
  /** @internal */ report(error: unknown): void {
    try {
      this.errors(error);
    } catch {
      /* Observers cannot block release. */
    }
  }
  /** @internal */ subscribe(
    listener: (change: CanvasInvalidation) => void,
  ): () => void {
    if (this.disposed)
      throw new EngineError("OWNER_DISPOSED", "UI has been disposed");
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  get focusedNode(): CanvasNode | undefined {
    return this.focusNode;
  }
  /** Logical focus; Hosts mirror it to native controls where available. */
  focus(node?: CanvasNode): void {
    if (this.disposed)
      throw new EngineError("OWNER_DISPOSED", "UI has been disposed");
    if (node) this.syncFocusLayout();
    if (node && !this.canFocus(node))
      throw new EngineError(
        "UI_OWNERSHIP",
        "Focus requires a reachable interactive node in this UI",
      );
    if (this.focusNode === node) {
      if (node) this.reveal(node);
      return;
    }
    const previous = this.focusNode;
    this.focusNode = node;
    if (previous) {
      previous.focused = false;
      previous.changed();
    }
    if (node) {
      node.focused = true;
      this.reveal(node);
      node.changed();
    }
    previous?.control?.native?.end("blur");
  }
  /** Ordered traversal, including offscreen controls. Undefined leaves focus at the boundary. */
  focusNext(reverse = false): CanvasNode | undefined {
    this.syncFocusLayout();
    if (this.disposed || !this.measure) return undefined;
    const current =
      this.focusNode && this.canFocus(this.focusNode)
        ? this.focusNode
        : undefined;
    let list: CanvasVirtualListNode | undefined;
    for (let p = current?.parent; p; p = p.parent)
      if (p instanceof CanvasVirtualListNode) list = p;
    const target = (item: CanvasNode) =>
      item instanceof CanvasVirtualListNode
        ? virtualFocus(
            item,
            item === list ? current : undefined,
            reverse,
            () => this.syncFocusLayout(),
            (candidate) => {
              this.work.focusVisits++;
              return this.canFocus(candidate);
            },
          )
        : this.canFocus(item)
          ? item
          : undefined;
    const node =
      (list && target(list)) ??
      this.ordered().next(list ?? current, reverse, target);
    if (node) this.focus(node);
    return node;
  }
  private ordered(): CanvasIndex {
    if (!this.index) {
      // A direct query between a structural edit and its next layout still
      // sees current membership with the last committed rectangles.
      const index = new CanvasIndex(this.work);
      this.walk(
        (node) => index.enter(node),
        (node) => index.leave(node),
      );
      index.finish();
      this.index = index;
    }
    return this.index;
  }
  /** Reuse the Host's last metrics after a dynamic form/list mutation. */
  private syncFocusLayout(): void {
    if (
      this.measure &&
      (this.dirty || this.regions.size || this.projectionRoots.size)
    )
      this.layout(this.width, this.height, this.measure);
  }
  /** Project scroll reveal before testing clips; static clipped controls must not trap Tab. */
  private canFocus(node: CanvasNode): boolean {
    if (
      node.ui !== this ||
      !node.available ||
      !node.interactive ||
      node.style.pointerEvents !== "auto"
    )
      return false;
    let box: UIBounds = node.bounds;
    for (let parent = node.parent; parent; parent = parent.parent) {
      const b = parent.bounds,
        pad = parent.style.padding;
      if (parent.style.scroll) {
        const dx =
          box.x < b.x + pad
            ? box.x - b.x - pad
            : Math.max(0, box.x + box.width - b.x - b.width + pad);
        const dy =
          box.y < b.y + pad
            ? box.y - b.y - pad
            : Math.max(0, box.y + box.height - b.y - b.height + pad);
        const sx =
          Math.max(0, Math.min(parent.maxScrollX, parent.scrollX + dx)) -
          parent.scrollX;
        const sy =
          Math.max(0, Math.min(parent.maxScrollY, parent.scrollY + dy)) -
          parent.scrollY;
        box = { ...box, x: box.x - sx, y: box.y - sy };
      }
      if (parent.style.clip || parent.style.scroll) box = intersectUI(box, b);
      if (box.width <= 0 || box.height <= 0) return false;
    }
    const visible = intersectUI(box, {
      x: 0,
      y: 0,
      width: Math.max(0, this.width / this.factor),
      height: Math.max(0, this.height / this.factor),
    });
    return visible.width > 0 && visible.height > 0;
  }
  /** Scroll ancestors just enough to reveal a focused descendant. */
  private reveal(node: CanvasNode): void {
    let x = node.bounds.x,
      y = node.bounds.y;
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (!parent.style.scroll) continue;
      const b = parent.bounds,
        pad = parent.style.padding;
      const dx =
        x < b.x + pad
          ? x - b.x - pad
          : Math.max(0, x + node.bounds.width - b.x - b.width + pad);
      const dy =
        y < b.y + pad
          ? y - b.y - pad
          : Math.max(0, y + node.bounds.height - b.y - b.height + pad);
      const oldX = parent.scrollX,
        oldY = parent.scrollY;
      parent.scrollBy(dx, dy);
      x -= parent.scrollX - oldX;
      y -= parent.scrollY - oldY;
    }
  }
  /** UI units. Nested scrollers consume only when their offset can change. */
  scrollAt(x: number, y: number, dx: number, dy: number): boolean {
    const targets = this.scrollTargets(x, y);
    for (const node of targets) if (node.scrollBy(dx, dy)) return true;
    return false;
  }
  /** @internal Maintain only live animated nodes, never a per-frame scan of the tree. */
  motionChanged(node: CanvasNode, active: boolean): void {
    if (active) this.moving.add(node);
    else this.moving.delete(node);
  }
  stopMotion(): void {
    for (const node of this.moving) node.stopScroll();
    this.moving.clear();
  }
  /** Presentation seconds, independent of simulation timers. Gaps >250ms stop stale motion. */
  advance(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds < 0)
      throw new EngineError(
        "INVALID_UI",
        "UI elapsed time must be finite and nonnegative",
      );
    if (this.disposed) return;
    if (seconds > 0.25) {
      this.stopMotion();
      return;
    }
    if (seconds === 0) return;
    for (const node of this.moving) {
      if (node.ui !== this || !node.available) {
        this.moving.delete(node);
        node.stopScroll();
        continue;
      }
      node.advanceScroll(seconds);
    }
  }
  /** @internal */ invalidate(change: CanvasInvalidation): void {
    if (this.disposed) return;
    if (change.kind === "layout" || change.kind === "geometry") {
      if (change.kind === "geometry") this.index?.refresh(change.node);
      else this.index = undefined;
      const boundary =
        !this.dirty && change.kind === "geometry"
          ? allocationBoundary(change.node)
          : undefined;
      if (boundary && !this.index?.containsWindow(boundary)) {
        this.regions.add(boundary);
        change = { kind: "paint", node: boundary };
      } else {
        this.dirty = true;
        this.regions.clear();
        this.projectionRoots.clear();
        change = { kind: "layout" };
      }
    } else if ("node" in change) {
      this.index?.refresh(change.node);
      if (change.kind === "project" && !this.dirty)
        this.projectionRoots.add(change.node);
    }
    if (
      this.focusNode &&
      (this.focusNode.ui !== this || !this.focusNode.available)
    )
      this.focus();
    for (const node of this.moving)
      if (node.ui !== this || !node.available || !node.style.inertia) {
        this.moving.delete(node);
        node.stopScroll();
      }
    cleanupAll(
      Array.from(this.listeners, (listener) => () => listener(change)),
      "UI invalidation failed",
    );
  }
  /** @internal Rendering supplies exact text metrics; unchanged frames do no layout. */
  layout(width: number, height: number, measure: MeasureText): boolean {
    if (this.disposed) return false;
    if (
      width < 0 ||
      height < 0 ||
      !Number.isFinite(width / this.factor) ||
      !Number.isFinite(height / this.factor)
    )
      throw new EngineError("INVALID_UI", "UI layout overflow");
    this.measure = measure;
    const resized = this.width !== width || this.height !== height;
    const style = this.root.style;
    const full =
      this.dirty ||
      (this.width !== width &&
        (typeof style.width !== "number" ||
          typeof style.minWidth === "string" ||
          typeof style.maxWidth === "string")) ||
      (this.height !== height &&
        (typeof style.height !== "number" ||
          typeof style.minHeight === "string" ||
          typeof style.maxHeight === "string"));
    if (!full && !resized && !this.regions.size && !this.projectionRoots.size)
      return false;
    if (full) {
      if (this.index?.containsWindow(this.root)) this.index = undefined;
      const index = this.index ?? new CanvasIndex(this.work);
      const visits = layoutCanvas(
        this.root,
        width / this.factor,
        height / this.factor,
        measure,
        !this.index && this.root.visible && !this.root.disposed
          ? { order: index }
          : undefined,
      );
      for (const node of visits.projectionRoots) this.projectScroll(node, 0, 0);
      if (!this.index) {
        index.finish(visits.projectionRoots.length > 0);
        this.index = index;
      } else index.refit(this.root);
      this.nodes = visits.nodes;
      this.recordLayout(visits);
      this.dirty = false;
    } else {
      for (const node of rootsOf(this.regions)) {
        const b = node.layoutBounds;
        let depth = 0;
        for (let p = node.parent; p; p = p.parent) depth++;
        const visits = layoutCanvas(node, b.width, b.height, measure, {
          origin: b,
          depth,
        });
        this.recordLayout(visits);
        this.regionLayouts++;
        // Compose the same ancestor offsets as a full arrange, including
        // motion requested before or after the local geometry mutation.
        this.projectionRoots.add(node);
      }
      for (const node of rootsOf(this.projectionRoots)) {
        const ancestors: CanvasNode[] = [];
        for (let p = node.parent; p; p = p.parent) ancestors.push(p);
        let dx = 0,
          dy = 0;
        for (const p of ancestors.reverse()) {
          dx = dx + p.scrollX - p.presentation.offsetX;
          dy = dy + p.scrollY - p.presentation.offsetY;
        }
        this.projectScroll(node, dx, dy);
        this.index?.refit(node);
      }
    }
    this.width = width;
    this.height = height;
    this.regions.clear();
    this.projectionRoots.clear();
    this.projections++;
    if (full || resized) this.invalidate({ kind: "frame" });
    return true;
  }
  private recordLayout(visits: ReturnType<typeof layoutCanvas>): void {
    this.layouts++;
    this.visits += visits.nodes;
    this.intrinsicVisits += visits.intrinsicVisits;
    this.constrainVisits += visits.constrainVisits;
  }
  private projectScroll(node: CanvasNode, dx: number, dy: number): void {
    if (node.disposed || !node.visible) return;
    const b = node.layoutBounds;
    this.projectionVisits++;
    const x = b.x - dx + node.presentation.offsetX,
      y = b.y - dy + node.presentation.offsetY;
    if (!Number.isFinite(x) || !Number.isFinite(y))
      throw new EngineError("INVALID_UI", "Composed UI offset must be finite");
    if (
      node.bounds.x !== x ||
      node.bounds.y !== y ||
      node.bounds.width !== b.width ||
      node.bounds.height !== b.height
    )
      node.boundsValue = Object.freeze({
        x,
        y,
        width: b.width,
        height: b.height,
      });
    for (const child of node.children)
      this.projectScroll(
        child,
        dx + node.scrollX - node.presentation.offsetX,
        dy + node.scrollY - node.presentation.offsetY,
      );
  }
  /** Deepest ancestor path for the original hit; overlays cannot scroll content behind them. */
  scrollTargets(x: number, y: number): CanvasNode[] {
    return this.scrollAncestors(this.hitTest(x, y));
  }
  /** @internal A pointer down already resolved its topmost hit, including bars. */
  scrollAncestors(hit: CanvasNode | undefined): CanvasNode[] {
    if (!hit || hit.ui !== this) return [];
    const targets: CanvasNode[] = [];
    for (; hit; hit = hit.parent)
      if (hit.style.scroll && hit.available) targets.push(hit);
    return targets;
  }
  containsNode(node: CanvasNode, x: number, y: number): boolean {
    let b = node.bounds;
    for (let p: CanvasNode | undefined = node; p; p = p.parent)
      if (p.style.clip || p.style.scroll) b = intersectUI(b, p.bounds);
    return (
      node.available &&
      containsUI(
        intersectUI(b, {
          x: 0,
          y: 0,
          width: this.width / this.factor,
          height: this.height / this.factor,
        }),
        x,
        y,
      )
    );
  }
  /** @internal Same clipped paint order as Pixi and keyboard mirror. */
  walk(
    visit: (node: CanvasNode, clip: UIBounds) => void,
    after?: (node: CanvasNode, clip: UIBounds) => void,
    changes?: ReadonlySet<CanvasNode>,
  ): void {
    if (this.disposed) return;
    const walk = (node: CanvasNode, clip: UIBounds) => {
      if (node.disposed || !node.visible) return;
      const c =
        node.style.clip || node.style.scroll
          ? intersectUI(clip, node.bounds)
          : clip;
      visit(node, c);
      for (const child of node.children) walk(child, c);
      after?.(node, c);
    };
    const viewport = {
      x: 0,
      y: 0,
      width: Math.max(0, this.width / this.factor),
      height: Math.max(0, this.height / this.factor),
    };
    if (!changes) walk(this.root, viewport);
    else
      for (const root of rootsOf(changes)) {
        if (root.ui !== this) continue;
        walk(root, root.parent ? clipPath(root.parent, viewport) : viewport);
      }
  }
  /** Scroll keyboard commands remain scoped to the focused native/portable control. */
  scrollKey(node: CanvasNode, code: string): boolean {
    for (let p: CanvasNode | undefined = node; p; p = p.parent) {
      if (!p.style.scroll || !p.available) continue;
      const vertical = p.style.scroll !== "horizontal";
      let dx = 0,
        dy = 0;
      if (code === "ArrowDown") dy = 40;
      else if (code === "ArrowUp") dy = -40;
      else if (code === "ArrowRight") dx = 40;
      else if (code === "ArrowLeft") dx = -40;
      else if (code === "PageDown") {
        if (vertical) dy = p.bounds.height * 0.9;
        else dx = p.bounds.width * 0.9;
      } else if (code === "PageUp") {
        if (vertical) dy = -p.bounds.height * 0.9;
        else dx = -p.bounds.width * 0.9;
      } else if (code === "Home") {
        if (vertical) dy = -p.scrollY;
        else dx = -p.scrollX;
      } else if (code === "End") {
        if (vertical) dy = p.maxScrollY - p.scrollY;
        else dx = p.maxScrollX - p.scrollX;
      } else return false;
      if (p.scrollBy(dx, dy)) return true;
    }
    return false;
  }
  hitTest(x: number, y: number): CanvasNode | undefined {
    return this.pick(x, y).node;
  }
  /** One ordered hit pass covers content and post-subtree overlay bars. */
  pick(x: number, y: number): { node?: CanvasNode; bar?: CanvasScrollbar } {
    this.hits++;
    const viewport = {
      x: 0,
      y: 0,
      width: this.width / this.factor,
      height: this.height / this.factor,
    };
    if (this.disposed || !containsUI(viewport, x, y)) return {};
    return this.ordered().pick(x, y, this.factor, viewport) ?? {};
  }
  dispose(): void {
    if (this.disposed) return;
    cleanupAll(
      [
        () => this.lifetime.dispose(),
        () => {
          if (this.focusNode) this.focusNode.focused = false;
          this.focusNode = undefined;
        },
        () => this.stopMotion(),
        () => this.root.dispose(),
        () => this.removeScene?.(),
        () => {
          this.index = undefined;
          this.regions.clear();
          this.projectionRoots.clear();
          this.listeners.clear();
          this.removeScene = undefined;
          this.nodes = 0;
          this.errors = () => {};
          this.measure = undefined;
        },
      ],
      "Canvas UI cleanup failed",
    );
  }
}

/** Nested changes are visited once, from their outermost changed ancestor. */
function* rootsOf(nodes: ReadonlySet<CanvasNode>) {
  for (const node of nodes) {
    let p = node.parent;
    while (p?.visible && !nodes.has(p)) p = p.parent;
    if (!p) yield node;
  }
}

/** A descendant cannot change either intrinsic axis or either Flex basis
 * of an explicitly sized ancestor. Its allocated rectangle may be flexed. */
function allocationBoundary(node: CanvasNode): CanvasNode | undefined {
  for (let p = node.parent; p?.parent; p = p.parent)
    if (typeof p.style.width === "number" && typeof p.style.height === "number")
      return p;
  return undefined;
}
