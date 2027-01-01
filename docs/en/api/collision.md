# Collision detection

[API index](../api.md) · Triggers, Solids, correction, contacts and raycasts

## Trigger and Solid contacts

<!-- playground: 5 -->
```ts
import {
  Actor,
  BodyType,
  Collider,
  CollisionBody,
  CollisionResponse,
  CollisionShape,
  CollisionWorld,
  ContactEnter,
  Transform,
} from "@simpludify/runtime";
const world = new CollisionWorld(scene);
const player = scene.add(new Actor());
player.add(new Transform({ x: 100, y: 200 }));
player.add(new CollisionBody({ motion: BodyType.Dynamic, mass: 1 }));
const playerCollider = player.add(
  new Collider({
    shape: CollisionShape.Circle,
    radius: 13,
    response: CollisionResponse.Solid,
  }),
);
const wall = scene.add(new Actor());
wall.add(new Transform({ x: 150, y: 200 }));
wall.add(
  new Collider({ width: 18, height: 150, response: CollisionResponse.Solid }),
);
playerCollider.events.on(
  ContactEnter,
  ({ otherActor, normalX, normalY }) => {
    console.log(otherActor.id, normalX, normalY);
  },
  player,
);
// Optional pull-based inspection; event subscriptions are not required.
const contacts = world.contactsFor(playerCollider);
```

### Geometry, filtering and response policy

One Collider per Actor requires Transform; Renderable is optional. Box defaults to width/height 32, Circle to radius 16. Dimensions must be positive and finite. offsetX/Y default to 0 in local units and follow Transform scale/rotation. Boxes support independent scale axes and rotation in radians; circles require equal absolute scale axes (otherwise COLLIDER_SCALE_UNSUPPORTED). Negative scales reflect offsets, and zero on either axis excludes the collider. Actor.enabled and Collider.enabled gate participation; Transform.enabled and visibility do not. Finite values whose derived world geometry overflows are rejected.

`response` defaults to **CollisionResponse.Trigger**, preserving existing games. It is immutable, as are dimensions, offsets and filters; remove/re-add the Collider to change them. The named response values keep configuration readable and permit additional policies without overloading the opposite of an isTrigger/isSensor boolean. There is one policy API, rather than equivalent boolean aliases.

layer defaults to 1 (nonzero uint32); mask defaults to 0xffffffff (uint32, zero allowed). **Both** masks must include a bit of the other's layer. The same filter applies to detection, correction and notification. World contact tolerance defaults to 1e-7 world units, so exact touching and numerical gaps within that tolerance count as contact.

| Pair              | Contact detection/events                    | Position correction                          |
| ----------------- | ------------------------------------------- | -------------------------------------------- |
| Trigger / Trigger | Yes, at final corrected positions           | None                                         |
| Trigger / Solid   | Yes, at final corrected positions           | None                                         |
| Solid / Solid     | Yes, including encounters during correction | Based on enabled CollisionBody participation |

### CollisionBody and position correction

CollisionBody is a passive Component requiring Transform. `motion` defaults to BodyType.Dynamic, `mass` to 1 (finite, positive, with finite reciprocal). Dynamic bodies share translation inversely to mass. BodyType.Static, a disabled body, or **no CollisionBody** gives zero correction weight. Thus ordinary Solid walls require no body; a player explicitly opts into correction by adding one. A body without a Solid Collider does not create collisions. Motion still integrates directional movement intent, while the collision pass corrects Transform positions afterward. Neither the solver nor CollisionBody changes Motion.direction, creates velocity, rotates bodies or integrates forces.

Fixed bodies may still be moved explicitly by application code; Static is a response weight, not a Transform lock. Moving-platform velocity transfer and kinematic pushing are not implemented. A fixed/fixed overlap remains detectable but is not separated. Disabling/removing a body changes the next pass's weight without disabling its Collider. Disabling/removing a Collider excludes it and produces survivor exits under the rules below.

`new CollisionWorld(scene, { iterations: 6, tolerance: 1e-7 })` opts a Scene into detection/response. iterations must be an integer from 1 to 32; tolerance finite/nonnegative. One world per Scene is enforced (COLLISION_WORLD_DUPLICATE). The default iteration budget is bounded; it is not a rigid-body stability guarantee.

Each Engine step runs Component updates, then the world in its registered post-update hook, then simulation Tweens, timers and Scene.onUpdate. The world first validates/captures eligible geometry, then sweeps the selected axis on each pass, applies other-axis and filter rejection and computes minimum translation normals for Solid pairs. Pairs are corrected in deterministic collider-discovery order, recomputing current geometry before each correction. New overlaps introduced by correction are considered on subsequent iterations. Correction stops when no translation is needed or the budget is exhausted. A final pass detects Trigger contacts at corrected positions and records current Solid contacts. All event callbacks run **after** correction; the solver does not call game logic halfway through a response iteration. Registered post-update hooks before/after the world retain their normal registration order.

Normal wall movement stops along the collision normal and preserves tangent displacement, allowing sliding. Repeated inward Motion intent is corrected each step. Narrow impossible gaps, deep interlocking bodies, arbitrary crowds/stacks and too-small iteration budgets can retain penetration or jitter; inspect responseDiagnostics.unresolved. There are no impulses, restitution, gravity, friction, torque, angular response or rigid-body constraints.

This is **discrete** collision detection. Fast objects can cross thin walls between endpoints. Use suitably bounded Engine.step calls, or explicitly subdivide a movement interval into smaller Engine steps; additions, events and timers then follow each substep's normal semantics. Subdivision mitigates tunneling only when displacement is small enough for the geometry. Large teleports, swept contacts and a universal continuous-collision guarantee are not supported. Web's maxDelta cap limits time but cannot guarantee safety for every speed or shape.

### Contact lifecycle and observation

Contacts use ContactEnter/ContactStay/ContactExit for both policies, once per notified participant per world pass (not once per solver iteration). A newly observed pair enters, a pair seen on a later pass stays, and a previously notified pair absent/invalid on the next pass exits. Solid pairs encountered during correction remain observed for that pass even if another correction subsequently separates them; an exit can therefore follow on the next pass. Triggers are sampled after correction only. There is no swept Trigger crossing event.

Pairs deliver in deterministic discovery-ID order, first participant then second. Handler additions and position changes affect the next pass. Removal/disable suppresses later Enter/Stay to that participant immediately. Exit reaches previously notified surviving colliders, including disabled ones; destroyed colliders receive nothing. Scene/world disposal stops delivery and clears silently without synthetic exits. Handler failures are aggregated after other eligible contacts run. Geometry errors abort the pass; initial geometry validation occurs before response, but already performed Component updates or later corrections are not rolled back. A caller may correct invalid values and step again.

Contact payloads contain self/other Collider, selfActor/otherActor, normalX/Y (unit vector from self toward other), depth (largest observed pre-correction penetration in that pass), response (effective pair policy), and resolved (whether that pair translated a body in this pass). Exit retains the last observed payload. Participants can be disposed; check before acquiring resources. Event payloads are reused between passes; copy scalar values to retain history. `world.contactsFor(collider)` allocates independent readonly scalar snapshots of currently tracked eligible contacts; referenced Actors/Colliders remain live objects. It returns an empty array after disposal, and reflects the last pass rather than unstepped position changes.

`world.diagnostics` reports reconciled colliders (including disabled), tracked contacts, sweep candidates and narrow tests. `responseDiagnostics` reports solver passes, pair corrections and unresolved movable Solid overlaps in the final scan. Candidate/narrow-test counts include repeated solver scans. No response passes run without an eligible dynamic Solid. Removal during delivery can leave a tracked pair until the next pass; contactsFor excludes invalid pairs immediately.

World ownership, duplicate rejection, explicit step/dispose and reentrancy remain unchanged: automatic stepping normally suffices; manual world.step requires an active Scene and performs an additional pass. dispose is idempotent, unregisters hooks and permits a replacement world. Recursive step throws COLLISION_REENTRANT, and disposed step throws COLLISION_WORLD_DISPOSED. Dense contact storage/work remains quadratic; the sweep is not a universal scalability guarantee.

## Raycasts

A Scene's `CollisionWorld` provides `raycast(query, options?)` for the nearest hit and `raycastAll(query, options?)` for a distance-ordered snapshot. Use `{ from, to }` for a finite world-space segment or `{ origin, direction, maxDistance }` for a direction and a maximum distance in world units. Direction is normalized internally. Static and dynamic box or circle Colliders and rectangular Tilemap collision cells use the same geometry as contacts. The query sees current state, including edits made before the next simulation step.

The first use of each target type scans Scene membership. Repeated casts and collision reconciliation share insertion-ordered candidate lists for Colliders and Tilemap layers. Adding or removing that type invalidates its list. Each cast still tests current eligibility and geometry, with work proportional to the candidate count and intersected terrain.

<!-- playground: 11 -->
```ts verify
import {
  Actor,
  Collider,
  CollisionResponse,
  CollisionWorld,
  Scene,
  SpriteSheet,
  Tilemap,
  Transform,
} from "@simpludify/runtime";

const scene = new Scene("arena");
const collisions = new CollisionWorld(scene);
const crate = scene.add(new Actor());
crate.add(new Transform({ x: 48, y: 16 }));
crate.add(
  new Collider({ width: 16, height: 16, response: CollisionResponse.Solid }),
);
new Tilemap({
  sheet: SpriteSheet.grid("terrain.png", { frameWidth: 32, frameHeight: 32 }),
  tiles: [[0]],
  tileWidth: 32,
  tileHeight: 32,
  x: 96,
  collision: { tiles: [{ tile: 0, response: CollisionResponse.Solid }] },
}).place(scene);

const segment = { from: { x: 0, y: 16 }, to: { x: 160, y: 16 } };
const obstacle = collisions.raycast(segment, { layers: 1, exclude: [crate] });
if (obstacle?.kind === "tile") console.log(obstacle.tile, obstacle.point);
const hits = collisions.raycastAll(segment, { includeTriggers: true });
console.log(hits.map(({ distance, normal }) => ({ distance, normal })));
```

- By default, query Solid targets on all layers. Set `includeTriggers: true` to include triggers and `targets: "colliders"` or `"tiles"` to narrow the query. The `layers` bitset matches each target's layer. The target's contact mask does not participate. `exclude` accepts Actor, Collider and Tilemap references. Excluding the placement Actor also skips its terrain.
- A hit includes a world point, distance, outward normal, layer and response. The `kind` discriminant adds an Actor and Collider, or a Tilemap, tile coordinates, tile ID and policy. There is one entry per intersected target, including individual adjacent cells.
- Endpoints, edges and corners count. Starting inside gives distance zero and a null normal. Starting on a boundary gives its outward normal. Box corner ties prefer the local X face. Equal distances prefer Collider Scene insertion order, then Tilemap placement order and row-major cell order.
- A zero-length segment or a ray with zero distance and a valid direction acts as a point query. Nonfinite inputs, a zero ray direction and negative distances raise `INVALID_VALUE`. Disabled or disposed targets and zero-scale Colliders are skipped. Tilemap visibility is independent of collision. Disabled or detached Tilemap layers disappear from live queries and contact snapshots immediately. The next contact pass processes exits for eligible listeners and drops indexes for detached layers in both search modes.
- For line of sight, use `!collisions.raycast(segment, { targets: "tiles" })` when only terrain can obstruct. A ray has zero thickness. Character clearance, swept motion and visibility rules belong to game logic.

## Visibility outlines

`visibilityPolygon(world, origin, radius, options)` casts finite segments in world units. Pass a positive radius, optional obstacle vertices in `corners`, and normal filters in `raycast`. Each nearby corner adds rays at its angle and both sides (`cornerOffset` defaults to 0.0001 radians, between 0 and π). The circle uses `samples` uniform rays (default 96, integer 3–65536). Invalid geometry throws an engine error. The sorted points form an implicitly closed outline for drawing. Narrow obstacles may fall between samples. Use direct rays for authoritative detection.

For one observer, keep `new VisibilityCache(world, options)` and call `sample(origin, radius, revision)`. The cache compares coordinates and radius by value. Change the revision when blockers, corners or filters change, or call `clear()`. The cache owns no scene resources. Do not mutate returned points.
