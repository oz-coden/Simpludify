import { cleanupAll, EngineError } from "@simpludify/foundation";
import {
  imageSize,
  Renderable,
  Shape,
  type VisualSource,
} from "@simpludify/graphics";
import type { Actor, Scene } from "@simpludify/scene";
import { Transform } from "@simpludify/spatial";
import { type Container, Graphics, Sprite } from "pixi.js";
import type { ImageLease } from "./assets";
import { pixiTexture } from "./pixi-texture";

export interface VisualHost {
  readonly scene: Scene;
  readonly world: Container;
  acquireImage(url: string, signal: AbortSignal): Promise<ImageLease>;
  changed(): void;
  depthChanged(): void;
  removed(): void;
  report(error: unknown): void;
}

/** One Renderable owns its requested generation and its last successful display independently. */
export class RenderableVisual {
  private readonly transform: Transform;
  private readonly removeActorCleanup: () => void;
  private readonly removeComponentCleanup: () => void;
  private revision = -1;
  private generation = 0;
  private requestUrl?: string;
  controller?: AbortController;
  order = 0;
  private depth = NaN;
  private scaleX = 1;
  private scaleY = 1;
  display?: Sprite | Graphics;
  private displayedSource?: VisualSource;
  private geometryShape?: Shape;
  private geometryWidth = NaN;
  private geometryHeight = NaN;
  private geometryColor = NaN;
  private image?: ImageLease;
  private requestedSource?: VisualSource;
  error?: unknown;
  private disposed = false;

  constructor(
    private readonly host: VisualHost,
    private readonly actor: Actor,
    readonly component: Renderable,
  ) {
    this.transform = actor.require(Transform.type);
    this.removeActorCleanup = actor.onDispose(this.dispose);
    this.removeComponentCleanup = component.onDispose(this.dispose);
  }
  get valid(): boolean {
    return (
      !this.disposed &&
      !this.host.scene.disposed &&
      !this.actor.disposed &&
      this.actor.scene === this.host.scene &&
      this.actor.get(Renderable.type) === this.component &&
      !this.component.disposed
    );
  }
  private cancel(): void {
    this.generation++;
    const controller = this.controller;
    delete this.controller;
    if (controller) {
      controller.abort();
    }
  }
  private appearance(): void {
    const { component, display, displayedSource: source } = this;
    if (!display || !source) return;
    if (source.kind === "image" && display instanceof Sprite && this.image) {
      const texture = display.texture;
      const size = imageSize(
        texture.width,
        texture.height,
        component.width,
        component.height,
        source.fit,
      );
      this.scaleX = size.width / texture.width;
      this.scaleY = size.height / texture.height;
      display.tint = component.color;
    } else if (source.kind === "shape" && display instanceof Graphics) {
      const width = component.width,
        height = component.height;
      if (
        this.geometryShape === source.shape &&
        this.geometryWidth === width &&
        this.geometryHeight === height &&
        this.geometryColor === component.color
      )
        return;
      this.geometryShape = source.shape;
      this.geometryWidth = width;
      this.geometryHeight = height;
      this.geometryColor = component.color;
      display.clear();
      if (source.shape === Shape.Circle)
        display.circle(0, 0, Math.min(width, height) / 2).fill(component.color);
      else if (source.shape === Shape.Hexagon)
        display
          .poly(
            [
              0,
              -height / 2,
              width / 2,
              -height / 4,
              width / 2,
              height / 4,
              0,
              height / 2,
              -width / 2,
              height / 4,
              -width / 2,
              -height / 4,
            ],
            true,
          )
          .fill(component.color);
      else if (source.shape === Shape.Triangle)
        display
          .poly(
            [0, -height / 2, width / 2, height / 2, -width / 2, height / 2],
            true,
          )
          .fill(component.color);
      else
        display
          .roundRect(
            -width / 2,
            -height / 2,
            width,
            height,
            source.shape === Shape.Character ? Math.min(width, height) / 4 : 2,
          )
          .fill(component.color);
      if (source.shape === Shape.Character)
        display
          .circle(-width / 7, -height / 10, Math.min(width, height) / 18)
          .fill(0x102c28)
          .circle(width / 7, -height / 10, Math.min(width, height) / 18)
          .fill(0x102c28);
      this.scaleX = this.scaleY = 1;
    }
  }
  private replace(display: Sprite | Graphics, source: VisualSource): void {
    if (this.display !== display) {
      this.display?.destroy();
      this.display = display;
      delete this.geometryShape;
      this.host.world.addChild(display);
      this.host.depthChanged();
    }
    this.displayedSource = source;
  }
  private fail(error: unknown): void {
    this.error = error;
    try {
      this.host.report(error);
    } catch {
      /* Keep diagnostics separate from cleanup. */
    }
  }
  private commitImage(resource: ImageLease, source: VisualSource): void {
    if (source.kind !== "image") return;
    // Resolve and validate before mutating the retained Sprite or releasing its lease.
    const texture = pixiTexture(resource.textureFor(source.frame));
    resource.useFrames?.(() => (source.frame ? [source.frame] : []));
    const previous = this.image;
    const sprite =
      this.display instanceof Sprite ? this.display : new Sprite(texture);
    sprite.texture = texture;
    sprite.anchor.set(0.5);
    this.image = resource;
    this.replace(sprite, source);
    this.appearance();
    if (previous !== resource) {
      previous?.release();
      resource.onChange?.(() => {
        if (!this.valid || this.image !== resource || !this.displayedSource)
          return;
        try {
          this.commitImage(resource, this.displayedSource);
        } catch (error) {
          this.fail(error);
        }
      });
    }
  }
  sync(): void {
    const component = this.component;
    if (this.revision === component.revision) return;
    this.revision = component.revision;
    const source = component.source;
    const sourceChanged = this.requestedSource !== source;
    this.requestedSource = source;
    if (source.kind === "shape") {
      this.cancel();
      delete this.requestUrl;
      delete this.error;
      const previous = this.image;
      delete this.image;
      this.replace(
        this.display instanceof Graphics ? this.display : new Graphics(),
        source,
      );
      previous?.release();
      this.host.changed();
    } else if (
      this.requestUrl !== source.url ||
      (sourceChanged &&
        !this.controller &&
        (!this.image ||
          this.displayedSource?.kind !== "image" ||
          this.displayedSource.url !== source.url))
    ) {
      this.cancel();
      this.requestUrl = source.url;
      delete this.error;
      // Returning to the still-displayed image needs no new load.
      if (
        this.image &&
        this.displayedSource?.kind === "image" &&
        this.displayedSource.url === source.url
      ) {
        try {
          this.commitImage(this.image, source);
        } catch (error) {
          this.fail(error);
        }
      } else {
        const controller = new AbortController(),
          generation = this.generation;
        this.controller = controller;
        const current = () =>
          this.valid &&
          this.generation === generation &&
          component.source.kind === "image" &&
          component.source.url === source.url;
        void this.host
          .acquireImage(source.url, controller.signal)
          .then((resource) => {
            if (!current()) {
              resource.release();
              return;
            }
            try {
              this.commitImage(resource, component.source);
            } catch (error) {
              resource.release();
              throw error;
            }
          })
          .catch((error) => {
            if (current()) {
              this.fail(error);
            }
          })
          .finally(() => {
            if (this.controller === controller) delete this.controller;
            this.host.changed();
          });
      }
      this.host.changed();
    } else if (
      this.image &&
      this.displayedSource?.kind === "image" &&
      this.displayedSource.url === source.url
    ) {
      if (sourceChanged) delete this.error;
      try {
        this.commitImage(this.image, source);
      } catch (error) {
        this.fail(error);
      }
    }
    // Layout/color changes also apply to the retained display while a new image loads.
    this.appearance();
  }
  render(left: number, top: number, right: number, bottom: number): void {
    this.sync();
    if (this.display) {
      const t = this.transform;
      const display = this.display,
        component = this.component;
      if (this.depth !== this.component.zIndex) {
        this.depth = this.component.zIndex;
        this.host.depthChanged();
      }
      const x = t.x + this.component.offsetX,
        y = t.y + this.component.offsetY,
        rotation = t.rotation + this.component.rotation,
        scaleX = this.scaleX * t.scaleX * this.component.scaleX,
        scaleY = this.scaleY * t.scaleY * this.component.scaleY;
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(rotation) ||
        !Number.isFinite(scaleX) ||
        !Number.isFinite(scaleY)
      )
        throw new EngineError(
          "INVALID_VALUE",
          "Composed visual transform must be finite",
        );
      // A contained image (including a retained frame) fits inside the
      // component box. Only evaluate extents if its center is outside.
      let visible =
        this.actor.enabled && component.enabled && component.visible;
      if (visible && (x < left || x > right || y < top || y > bottom)) {
        const w = (Math.abs(t.scaleX * component.scaleX) * component.width) / 2;
        const h =
          (Math.abs(t.scaleY * component.scaleY) * component.height) / 2;
        // The sum encloses every rotation without per-sprite trigonometry.
        const dx = rotation === 0 ? w : w + h;
        const dy = rotation === 0 ? h : w + h;
        visible = !(
          x + dx < left ||
          x - dx > right ||
          y + dy < top ||
          y - dy > bottom
        );
      }
      if (display.visible !== visible) display.visible = visible;
      if (!visible) return;
      if (display.alpha !== component.opacity)
        display.alpha = component.opacity;
      if (display.position.x !== x || display.position.y !== y)
        display.position.set(x, y);
      if (display.rotation !== rotation) display.rotation = rotation;
      if (display.scale.x !== scaleX || display.scale.y !== scaleY)
        display.scale.set(scaleX, scaleY);
    }
  }
  readonly dispose = (): void => {
    if (this.disposed) return;
    this.disposed = true;
    this.host.removed();
    this.host.depthChanged();
    this.cancel();
    this.host.changed();
    const { display, image } = this;
    delete this.display;
    delete this.image;
    cleanupAll(
      [
        this.removeActorCleanup,
        this.removeComponentCleanup,
        () => display?.destroy(),
        () => image?.release(),
      ],
      "Visual cleanup failed",
    );
  };
}
