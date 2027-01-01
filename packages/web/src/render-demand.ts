import { Renderable } from "@simpludify/graphics";
import type { VirtualInput } from "@simpludify/input";
import type { Scene } from "@simpludify/scene";
import { Transform, type ViewTransform } from "@simpludify/spatial";
import { GeometryTilemapLayer, TilemapLayer } from "@simpludify/tilemap";

/** Compare mutable public transforms without changing the simulation or retaining Actors. */
export class RenderDemand {
  private readonly values: (number | boolean)[] = [];
  private cursor = 0;
  private dirty = true;
  private view: ViewTransform | undefined;

  invalidate(): void {
    this.dirty = true;
  }
  private track(value: number | boolean): void {
    if (this.values[this.cursor] !== value) {
      this.dirty = true;
      this.values[this.cursor] = value;
    }
    this.cursor++;
  }
  changed(scene: Scene, view: ViewTransform, virtual?: VirtualInput): boolean {
    this.cursor = 0;
    if (this.view !== view) this.dirty = true;
    this.view = view;
    // Keep live control visuals updating. Remember the transition to hidden
    // so the last visible frame is erased exactly once.
    const visible =
      !!virtual?.visible && virtual.controls.some((control) => control.visible);
    this.track(visible);
    if (visible) this.dirty = true;
    this.track(scene.revision);
    for (const actor of scene.actorsWith(Renderable.type)) {
      const visual = actor.require(Renderable.type);
      const t = actor.require(Transform.type);
      this.track(actor.enabled);
      this.track(visual.enabled);
      this.track(visual.revision);
      this.track(t.x);
      this.track(t.y);
      this.track(t.rotation);
      this.track(t.scaleX);
      this.track(t.scaleY);
    }
    for (const actor of scene.actorsWith(TilemapLayer.type))
      this.layer(actor.enabled, actor.require(TilemapLayer.type));
    for (const actor of scene.actorsWith(GeometryTilemapLayer.type))
      this.layer(actor.enabled, actor.require(GeometryTilemapLayer.type));
    const changed = this.dirty || this.cursor !== this.values.length;
    this.values.length = this.cursor;
    this.dirty = false;
    return changed;
  }
  private layer(
    enabled: boolean,
    layer: TilemapLayer | GeometryTilemapLayer,
  ): void {
    const { map } = layer;
    this.track(enabled);
    this.track(layer.enabled);
    this.track(map.revision);
    this.track(map.x);
    this.track(map.y);
    this.track(map.visible);
    this.track(map.zIndex);
  }
}
