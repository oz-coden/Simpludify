import {
  type CanvasNode,
  type CanvasUI,
  cleanupAll,
  defaultCanvasStyle,
  type PointerRouting,
} from "@simpludify/core";
import { resolveCanvasFrame } from "./canvas-frame";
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
  private dirty = true;
  private dead = false;
  private syncs = 0;
  constructor(
    private readonly ui: CanvasUI,
    private readonly host: HTMLElement,
    routing: PointerRouting,
    resources: CanvasPaintResources,
  ) {
    const invalidate = () => {
      this.dirty = true;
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
      textMetrics: this.metrics.size,
    };
  }
  beforeResolutionChange(): void {
    this.dirty = true;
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
      this.ui.invalidate(true);
    }
    const layout = this.ui.layout(width, height, this.metrics.measure);
    if (!this.dirty && !layout) return;
    this.dirty = false;
    try {
      const frame = resolveCanvasFrame(this.ui, width, height, this.metrics);
      this.metrics.prune(frame.boxes);
      this.paint.update(frame);
      this.mirror.update(frame);
      this.syncs++;
    } catch (error) {
      this.dirty = true;
      throw error;
    }
  }
  dispose(): void {
    if (this.dead) return;
    this.dead = true;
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
