import { EngineError, positive } from "@simpludify/foundation";
import {
  Aspect,
  Camera,
  createViewTransform,
  type LogicalResolution,
  type ScreenPoint,
  screenPoint,
  type Viewport,
  type ViewTransform,
} from "@simpludify/graphics";
import type { RendererPort } from "@simpludify/runtime";
import type { CanvasNode, CanvasUI } from "@simpludify/ui";

export interface ViewOptions {
  resolution?: LogicalResolution;
  aspect?: Aspect;
  camera?: Camera;
  viewport?: Viewport;
  pixelRatio?: number;
}

/** Resolve a layout region once for camera, world paint and input. DPR affects resize only. */
export class GameView {
  readonly camera: Camera;
  readonly ownedCanvas = new WeakSet<CanvasUI>();
  private readonly viewportBindings = new WeakMap<
    CanvasUI,
    { node: CanvasNode; dispose: () => void }
  >();
  private readonly resolution: LogicalResolution;
  private readonly aspect: Aspect;
  private requestedViewport: Viewport | undefined;
  private projection: ViewTransform;
  private projectionDirty = true;
  private cameraX = NaN;
  private cameraY = NaN;
  private cameraZoom = NaN;
  private width = 800;
  private height = 450;
  private ratio = 1;

  private sized = false;
  private readonly pixelRatio: number | undefined;
  constructor(options: ViewOptions) {
    this.camera = options.camera ?? new Camera();
    this.resolution = {
      width: positive(options.resolution?.width ?? 800, "resolution.width"),
      height: positive(options.resolution?.height ?? 450, "resolution.height"),
    };
    this.aspect = options.aspect ?? Aspect.Fit;
    this.requestedViewport = options.viewport
      ? { ...options.viewport }
      : undefined;
    this.projection = createViewTransform({
      viewport: this.requestedViewport ?? {
        x: 0,
        y: 0,
        width: this.width,
        height: this.height,
      },
      resolution: this.resolution,
      aspect: this.aspect,
      camera: this.camera,
    });
    if (options.pixelRatio !== undefined)
      positive(options.pixelRatio, "pixelRatio");

    this.pixelRatio = options.pixelRatio;
  }
  /** Bind the mounted UI's resolved region to the world viewport. UI units become CSS pixels.
   * One binding per UI; replacement/unbind restores the manual viewport. UI/node disposal unbinds.
   * A collapsed/hidden region clips all world rendering and pointer input. No extra frame/observer.
   */
  bindViewport(ui: CanvasUI, node: CanvasNode): () => void {
    if (
      !this.ownedCanvas.has(ui) ||
      ui.disposed ||
      node.disposed ||
      node.ui !== ui
    )
      throw new EngineError(
        "UI_OWNERSHIP",
        "Viewport region must belong to this Game's Canvas UI",
      );
    this.viewportBindings.get(ui)?.dispose();
    let removed = false;
    const off: (() => void)[] = [];
    const binding = {
      node,
      dispose: () => {
        if (removed) return;
        removed = true;
        if (this.viewportBindings.get(ui) === binding)
          this.viewportBindings.delete(ui);
        for (const unregister of off) unregister();
        this.projectionDirty = true;
      },
    };
    this.viewportBindings.set(ui, binding);
    off.push(ui.onDispose(binding.dispose), node.onDispose(binding.dispose));
    this.projectionDirty = true;
    return binding.dispose;
  }
  setViewport(viewport?: Viewport): void {
    const next = viewport ? { ...viewport } : undefined;
    createViewTransform({
      viewport: next ?? { x: 0, y: 0, width: this.width, height: this.height },
      resolution: this.resolution,
      aspect: this.aspect,
      camera: this.camera,
    });
    this.requestedViewport = next;
    this.projectionDirty = true;
  }
  screen(
    element: HTMLElement,
    point: { readonly clientX: number; readonly clientY: number },
  ): ScreenPoint | undefined {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    return screenPoint(
      ((point.clientX - rect.left) * this.width) / rect.width,
      ((point.clientY - rect.top) * this.height) / rect.height,
    );
  }
  layout(
    target: { layout(width: number, height: number): void } | undefined,
  ): void {
    target?.layout(this.width, this.height);
  }
  resolve(ui: CanvasUI | undefined): ViewTransform {
    const region = ui ? this.viewportBindings.get(ui)?.node : undefined;
    let v = this.requestedViewport;
    let empty = false;
    if (ui && region) {
      const b = region.bounds,
        scale = ui.scale;
      const x = Math.max(0, Math.min(this.width, b.x * scale));
      const y = Math.max(0, Math.min(this.height, b.y * scale));
      const right = Math.max(x, Math.min(this.width, (b.x + b.width) * scale));
      const bottom = Math.max(
        y,
        Math.min(this.height, (b.y + b.height) * scale),
      );
      // Input transparency of the slot does not hide its world. Visibility and enable
      // state do; a dedicated slot may use pointerEvents: "none" for pass-through.
      let visible = region.ui === ui;
      for (let node: CanvasNode | undefined = region; node; node = node.parent)
        if (node.disposed || !node.visible || !node.enabled) visible = false;
      empty = !visible || right <= x || bottom <= y;
      v = {
        x,
        y,
        width: empty ? 0 : right - x,
        height: empty ? 0 : bottom - y,
      };
    }
    const viewport = v ?? {
      x: 0,
      y: 0,
      width: this.width,
      height: this.height,
    };

    const previous = this.projection.viewport;
    const c = this.camera;
    if (
      !this.projectionDirty &&
      previous.x === viewport.x &&
      previous.y === viewport.y &&
      previous.width === viewport.width &&
      previous.height === viewport.height &&
      this.cameraX === c.x &&
      this.cameraY === c.y &&
      this.cameraZoom === c.zoom
    )
      return this.projection;
    this.projectionDirty = false;
    this.cameraX = c.x;
    this.cameraY = c.y;
    this.cameraZoom = c.zoom;
    this.projection = createViewTransform({
      viewport: empty ? { ...viewport, width: 1, height: 1 } : viewport,
      resolution: this.resolution,
      aspect: this.aspect,
      camera: c,
    });
    if (empty)
      this.projection = {
        ...this.projection,
        viewport,
        clip: { ...viewport, width: 0, height: 0 },
      };

    return this.projection;
  }
  get densityChanged(): boolean {
    return this.ratio !== this.density;
  }
  private get density(): number {
    return this.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2);
  }
  resize(element: HTMLElement, renderer: RendererPort): boolean {
    const width = element.clientWidth,
      height = element.clientHeight;
    if (width <= 0 || height <= 0) return false;
    const ratio = this.density;
    if (
      this.sized &&
      this.width === width &&
      this.height === height &&
      this.ratio === ratio
    )
      return false;
    this.sized = true;
    if (this.width !== width || this.height !== height)
      this.projectionDirty = true;
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    renderer.resize(width, height, this.ratio);

    return true;
  }
}
