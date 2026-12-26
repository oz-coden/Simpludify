import type { CanvasNode } from "../ui/canvas-node";
import type { CanvasUI } from "../ui/canvas-ui";
import {
  type CanvasScrollbar,
  canvasScrollbars,
  scrollbarContains,
} from "../ui/scrollbar";
import type { PointerInfo } from "./scene-pointer";

/** Snapshot the hit path at down. A drag cannot jump to content exposed underneath it. */
export class ScrollPath {
  private readonly candidates: readonly {
    node: CanvasNode;
    revision: number;
  }[];
  constructor(node: CanvasNode, ui: CanvasUI) {
    this.candidates = ui.scrollAncestors(node).map((node) => {
      node.stopScroll();
      return { node, revision: node.scrollRevision };
    });
  }
  get valid(): boolean {
    return this.candidates.every(
      ({ node, revision }) => node.scrollRevision === revision,
    );
  }
  claim(start: PointerInfo, data: PointerInfo): CanvasNode | undefined {
    const dx = start.screen.x - data.screen.x,
      dy = start.screen.y - data.screen.y;
    for (const { node } of this.candidates) {
      const { scroll, dragScroll, dragThreshold } = node.style;
      if (!scroll || !dragScroll || !node.available) continue;
      const x =
        scroll !== "vertical" &&
        Math.abs(dx) >= dragThreshold &&
        ((dx < 0 && node.scrollX > 0) ||
          (dx > 0 && node.scrollX < node.maxScrollX));
      const y =
        scroll !== "horizontal" &&
        Math.abs(dy) >= dragThreshold &&
        ((dy < 0 && node.scrollY > 0) ||
          (dy > 0 && node.scrollY < node.maxScrollY));
      if (x || y) return node;
    }
  }
}

interface BarGrab {
  axis: CanvasScrollbar["axis"];
  ratio: number;
  thumb: boolean;
}

/** One acquired scroll gesture. Coordinates and velocities use logical UI units. */
export class ScrollDrag {
  readonly kind = "scroll";
  private readonly revision: number;
  private readonly axis: CanvasNode["style"]["scroll"];
  private readonly grab?: BarGrab;
  private vx = 0;
  private vy = 0;
  constructor(
    readonly node: CanvasNode,
    readonly ui: CanvasUI,
    grab?: { bar: CanvasScrollbar; start: PointerInfo },
  ) {
    this.revision = node.scrollRevision;
    this.axis = node.style.scroll;
    if (grab) {
      const { bar, start } = grab;
      const vertical = bar.axis === "vertical";
      const x = start.screen.x / ui.scale,
        y = start.screen.y / ui.scale;
      const offset = vertical ? y - bar.thumb.y : x - bar.thumb.x;
      const length = vertical ? bar.thumb.height : bar.thumb.width;
      this.grab = {
        axis: bar.axis,
        ratio: length > 0 ? offset / length : 0,
        thumb: scrollbarContains(bar, x, y, ui.scale, node.bounds, true),
      };
    }
  }
  private bar(): CanvasScrollbar | undefined {
    return canvasScrollbars(this.node).find(
      (b) => b.axis === this.grab?.axis && b.enabled,
    );
  }
  get valid(): boolean {
    return (
      this.node.available &&
      this.axis === this.node.style.scroll &&
      this.revision === this.node.scrollRevision &&
      (this.grab ? !!this.bar() : this.node.style.dragScroll)
    );
  }
  page(): void {
    const { node, grab } = this;
    if (!grab || grab.thumb) return;
    const vertical = grab.axis === "vertical",
      direction = grab.ratio < 0 ? -1 : 1;
    node.setScrollPosition(
      node.scrollX + (vertical ? 0 : direction * node.bounds.width * 0.9),
      node.scrollY + (vertical ? direction * node.bounds.height * 0.9 : 0),
    );
  }
  move(last: PointerInfo, data: PointerInfo): boolean {
    const { node, ui, grab } = this;
    if (grab) {
      const bar = this.bar();
      if (!bar) return false;
      if (!grab.thumb) return true;
      const vertical = bar.axis === "vertical",
        position = (vertical ? data.screen.y : data.screen.x) / ui.scale;
      const start = vertical ? bar.track.y : bar.track.x,
        thumb = vertical ? bar.thumb.height : bar.thumb.width,
        travel = (vertical ? bar.track.height : bar.track.width) - thumb;
      const offset =
        ((position - start - grab.ratio * thumb) / travel) *
        (vertical ? node.maxScrollY : node.maxScrollX);
      node.setScrollPosition(
        vertical ? node.scrollX : offset,
        vertical ? offset : node.scrollY,
      );
      return true;
    }
    const dx = (last.screen.x - data.screen.x) / ui.scale,
      dy = (last.screen.y - data.screen.y) / ui.scale;
    const dt =
      data.time !== undefined && last.time !== undefined
        ? data.time - last.time
        : 0;
    if (!Number.isFinite(dt) || dt <= 0 || dt > 0.15) {
      this.vx = this.vy = 0;
    } else {
      const a = 1 - Math.exp(-dt / 0.045);
      this.vx += (Math.max(-3000, Math.min(3000, dx / dt)) - this.vx) * a;
      this.vy += (Math.max(-3000, Math.min(3000, dy / dt)) - this.vy) * a;
    }
    node.setScrollPosition(node.scrollX + dx, node.scrollY + dy);
    return true;
  }
  finish(last: PointerInfo, up: PointerInfo | undefined): void {
    if (!up) this.node.stopScroll();
    else if (
      !this.grab &&
      up.time !== undefined &&
      last.time !== undefined &&
      Number.isFinite(up.time) &&
      up.time >= last.time &&
      up.time - last.time <= 0.08
    )
      this.node.startScroll(this.vx, this.vy);
  }
}
