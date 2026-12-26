import { Collider, CollisionShape } from "@simpludify/colliders";
import type { Transform } from "@simpludify/graphics";
import type { Actor, Scene } from "@simpludify/scene";
import type {
  ResolvedTileCollision,
  Tilemap,
  TilemapLayer,
} from "@simpludify/tilemap";
import type { Geometry } from "./collision-geometry";
import type { TileCollisionIndex } from "./tile-collision-index";

export interface Entry {
  readonly id: number;
  readonly collider: Collider;
  readonly actor: Actor;
  readonly transform: Transform;
  readonly geometry: Geometry;
}
export interface MapEntry {
  readonly id: number;
  readonly layer: TilemapLayer;
  readonly map: Tilemap<string>;
  /** Geometry records exist only for observed cells, shared by their contact pairs. */
  readonly targets: Map<number, TileTarget>;
  readonly index?: TileCollisionIndex;
}
export interface TileTarget {
  readonly owner: MapEntry;
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly collider: { readonly shape: typeof CollisionShape.Box };
  readonly geometry: Geometry;
  policy: ResolvedTileCollision;
  users: number;
}
export const tileShape = { shape: CollisionShape.Box } as const;

export function eligible(scene: Scene, entry: Entry): boolean {
  return (
    !entry.collider.disposed &&
    entry.collider.enabled &&
    !entry.actor.disposed &&
    entry.actor.enabled &&
    entry.actor.scene === scene &&
    entry.actor.get(Collider.type) === entry.collider
  );
}

/** A removed or replaced placement must never keep a live terrain index. */
export function placed(scene: Scene, layer: TilemapLayer): boolean {
  return (
    !layer.disposed && layer.map.scene === scene && layer.map.ownsLayer(layer)
  );
}

export function collidable(scene: Scene, layer: TilemapLayer): boolean {
  return (
    placed(scene, layer) &&
    layer.enabled &&
    layer.map.enabled &&
    layer.map.collisionEnabled &&
    layer.map.hasCollision
  );
}
