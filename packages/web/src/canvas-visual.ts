import { cleanupAll } from "@simpludify/foundation";
import type { PointerRouting } from "@simpludify/pointer";
import {
  type CanvasInvalidation,
  type CanvasNode,
  type CanvasUI,
  defaultCanvasStyle,
} from "@simpludify/ui";
import { CanvasFrames } from "./canvas-frame";
import { CanvasTextMeasure } from "./canvas-measure";
import { CanvasMirror } from "./canvas-mirror";
import { CanvasPaint, type CanvasPaintResources } from "./canvas-paint";
import type { CanvasPresentation } from "./renderer-port";

/** A single mount drives two independent consumers of the same ordered layout. */
export class CanvasVisual implements CanvasPresentation {
  private readonly metrics = new CanvasTextMeasure();
  private readonly paint: CanvasPaint;
  private readonly mirror: CanvasMirror;
  private readonly subscriptions: Array<() => void> = [];
  private readonly frames = new CanvasFrames();
  private readonly changes = new Set<CanvasNode>();
  private full = true;
  private syncVisits = 0;
  private fullSyncs = 0;
  private dead = false;
  private syncs = 0;
  constructor(
    private readonly ui: CanvasUI,
    private readonly host: HTMLElement,
    routing: PointerRouting,
    resources: CanvasPaintResources,
  ) {
    const invalidate = (change: CanvasInvalidation = { kind: "frame" }) => {
      if (change.kind === "input") return;
      // A name-only update never affects layout, input projection or texture caches.
      if (change.kind === "semantics") {
        this.mirror.updateName(change.node);
        return;
      }
      if (!("node" in change)) {
        this.full = true;
        this.changes.clear();
      } else if (!this.full) this.changes.add(change.node);
    };
    this.paint = new CanvasPaint(resources);
    this.mirror = new CanvasMirror(
      ui,
      host,
      routing,
      () => this.update(host.clientWidth, host.clientHeight),
      invalidate,
    );
    try {
      this.subscriptions.push(ui.subscribe(invalidate));
      this.subscriptions.push(ui.onDispose(() => this.dispose()));
    } catch (error) {
      this.dispose();
      throw error;
    }
  }
  get display() {
    return this.paint.display;
  }
  get diagnostics() {
    return {
      ...this.paint.diagnostics,
      buttons: this.mirror.buttons,
      syncs: this.syncs,
      syncVisits: this.syncVisits,
      fullSyncs: this.fullSyncs,
      textMetrics: this.metrics.size,
    };
  }
  beforeResolutionChange(): void {
    this.full = true;
    this.paint.beforeResolutionChange();
  }
  focus(node: CanvasNode): void {
    this.mirror.focus(node);
  }
  update(width: number, height: number): void {
    if (this.dead || this.ui.disposed) return;
    const family =
      this.host.style.getPropertyValue("--s-font").trim() ||
      defaultCanvasStyle.fontFamily;
    if (this.metrics.defaultFont !== family) {
      this.metrics.defaultFont = family;
      this.ui.invalidate({ kind: "layout" });
    }
    const layout = this.ui.layout(width, height, this.metrics.measure);
    if (!this.full && !this.changes.size && !layout) return;
    const changes =
      this.full || !this.changes.size ? undefined : new Set(this.changes);
    this.changes.clear();
    this.full = false;
    try {
      const frame = this.frames.resolve(
        this.ui,
        width,
        height,
        this.metrics,
        changes,
      );
      if (!frame.partial) {
        this.metrics.prune(frame.boxes);
        this.fullSyncs++;
      }
      this.syncVisits += frame.boxes.size;
      this.paint.update(frame);
      this.mirror.update(frame);
      this.syncs++;
    } catch (error) {
      this.full = true;
      throw error;
    }
  }
  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    this.frames.clear();
    this.changes.clear();
    cleanupAll(
      [
        ...this.subscriptions.splice(0),
        () => this.mirror.dispose(),
        () => this.paint.dispose(),
        () => this.metrics.clear(),
      ],
      "Canvas visual cleanup failed",
    );
  }
}
