import { EngineError } from "../foundation/diagnostics";
import { Transform } from "../graphics/components";
import type { Scene } from "../scene/scene";
import { Collider, CollisionResponse, CollisionShape } from "./collider";
import { createGeometry, updateGeometry } from "./collision-geometry";
import { collisionBits } from "./collision-policy";
import { collidable } from "./collision-targets";
import {
  intersectRay,
  queryRay,
  type RaycastHit,
  type RaycastOptions,
  type RaycastQuery,
  rayHitGeometry,
  type TileRaycastHit,
  visitRayTiles,
} from "./raycast";
import { tileGeometry } from "./tile-collision-geometry";
import { TilemapLayer } from "./tilemap";
import type { ResolvedTileCollision } from "./tilemap-collision";

/** Query live placement data without reading or advancing the solver's contact history. */
export function cast(
  scene: Scene,
  query: RaycastQuery,
  {
    layers = 0xffffffff,
    includeTriggers = false,
    targets = "all",
    exclude,
  }: RaycastOptions = {},
  hits?: RaycastHit[],
): RaycastHit | undefined {
  const ray = queryRay(query);
  collisionBits(layers, "layers", true);
  if (targets !== "all" && targets !== "colliders" && targets !== "tiles")
    throw new EngineError("INVALID_VALUE", "Unknown raycast targets");
  if (typeof includeTriggers !== "boolean")
    throw new EngineError("INVALID_VALUE", "includeTriggers must be boolean");
  if (layers === 0) return;
  // Keep this read independent of contact registration and solver scratch state.
  const matches = ({
    layer,
    response,
  }: Pick<ResolvedTileCollision, "layer" | "response">) =>
    (layer & layers) !== 0 &&
    (includeTriggers || response === CollisionResponse.Solid);
  const hit = { distance: 0, nx: 0, ny: 0 };
  const geometry = createGeometry();
  let nearest: RaycastHit | undefined;
  let limit = ray.length;
  if (targets !== "tiles") {
    for (const actor of scene.actorsWith(Collider.type)) {
      if (actor.disposed || !actor.enabled || exclude?.includes(actor))
        continue;
      const collider = actor.get(Collider.type);
      if (
        !collider?.enabled ||
        collider.disposed ||
        !matches(collider) ||
        exclude?.includes(collider) ||
        !updateGeometry({
          actor,
          collider,
          transform: actor.require(Transform.type),
          geometry,
        }) ||
        !intersectRay(ray, collider.shape, geometry, limit, hit) ||
        (!hits && nearest && hit.distance >= limit)
      )
        continue;
      const result = {
        kind: "collider" as const,
        actor,
        collider,
        ...rayHitGeometry(ray, hit, collider),
      };
      if (hits) hits.push(result);
      else {
        nearest = result;
        limit = hit.distance;
        if (limit === 0) return nearest;
      }
    }
  }
  if (targets !== "colliders") {
    for (const actor of scene.actorsWith(TilemapLayer.type)) {
      const layer = actor.get(TilemapLayer.type);
      const map = layer?.map;
      if (
        !map ||
        !collidable(scene, layer) ||
        exclude?.includes(actor) ||
        exclude?.includes(map)
      )
        continue;
      const mapHits = hits ? ([] as TileRaycastHit[]) : undefined;
      visitRayTiles(ray, map, limit, (x, y, bound) => {
        const policy = map.getCollision(x, y);
        if (!policy || !matches(policy)) return bound;
        tileGeometry(map, x, y, geometry);
        if (!intersectRay(ray, CollisionShape.Box, geometry, bound, hit))
          return bound;
        if (!hits && nearest && hit.distance === nearest.distance) {
          if (
            nearest.kind !== "tile" ||
            nearest.map !== map ||
            nearest.tile.y < y ||
            (nearest.tile.y === y && nearest.tile.x < x)
          )
            return bound;
        }
        const result: TileRaycastHit = {
          kind: "tile",
          map,
          tile: { space: "tile", x, y },
          tileId: map.get(x, y),
          policy,
          ...rayHitGeometry(ray, hit, policy),
        };
        if (mapHits) mapHits.push(result);
        else nearest = result;
        return hits ? bound : hit.distance;
      });
      if (mapHits && hits) {
        mapHits.sort((a, b) => a.tile.y - b.tile.y || a.tile.x - b.tile.x);
        for (const result of mapHits) hits.push(result);
      }
      if (!hits && nearest) limit = nearest.distance;
    }
  }
  return nearest;
}
