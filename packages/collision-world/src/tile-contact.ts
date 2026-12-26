import type { Collider, ContactGeometry } from "@simpludify/colliders";
import { defineEvent } from "@simpludify/foundation";
import type { Actor } from "@simpludify/scene";
import type { ResolvedTileCollision, Tilemap } from "@simpludify/tilemap";
/** Cell observation at detection; delivered after all position correction. */
export interface TileContact extends ContactGeometry {
  readonly self: Collider;
  readonly selfActor: Actor;
  readonly map: Tilemap<string>;
  readonly tileX: number;
  readonly tileY: number;
  readonly tileId: number | string | null;
  /** Frozen normalized cell policy at observation, distinct from the pair response. */
  readonly policy: ResolvedTileCollision;
}
export const TileContactEnter = defineEvent<TileContact>("TileContactEnter");
export const TileContactStay = defineEvent<TileContact>("TileContactStay");
export const TileContactExit = defineEvent<TileContact>("TileContactExit");
