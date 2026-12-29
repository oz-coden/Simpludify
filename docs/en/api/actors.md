# Actor and Component lifecycle

[API index](../api.md) · Attach, remove and implement behaviors

## Actors and Components

<!-- playground: 2 -->
```ts
import { Actor, Transform, Renderable, Motion } from "@simpludify/runtime";
const actor = new Actor({ id: "projectile" });
actor.add(new Transform({ x: 100, y: 200 }));
actor.add(new Renderable({ width: 12, height: 12, color: 0xffc87a }));
actor.add(new Motion({ speed: 300, x: 1, y: 0 }));
game.add(actor);
```

Actor options are optional id and enabled (true). An omitted ID is assigned by its Scene. IDs are unique within a Scene; Actors belong to only one Scene. actor.scene is undefined before attachment/after destruction. actor.state is ActorState.Detached/Attached/Disposed. scene.find(id) looks up a member. scene.actors is an insertion-ordered readonly roster. scene.remove(actorOrId) and actor.dispose destroy the Actor; removal is not a detach/transfer API.

actor.add(component) returns it. actor.get(ComponentType) returns a typed instance or undefined; actor.require throws COMPONENT_MISSING. actor.remove(ComponentType) returns a boolean and destroys the removed instance. Add dependencies first and remove dependents first. One Component type per Actor and one Actor per Component instance are enforced. Component tokens are identity-based, with a debugging name. actor.enabled gates updates and visibility. component.enabled gates that component's update; Renderable.enabled gates visibility. Dependencies are structural, not an automatic update scheduler.

New Actors/Components update from the next step. An Actor created during an update is already a Scene member: a newly added Collider can therefore participate in that step's later collision pass, even before the new Actor's first component update. Removal/disable takes effect immediately for remaining updates; lookups reflect structural changes immediately. Component plans and Actor membership are captured at step start. An Actor disabled at step start cannot start updating mid-step. Do not mutate returned readonly rosters.

### Built-in Components

| Component      | Defaults and behavior                                                   | Required components |
| -------------- | ----------------------------------------------------------------------- | ------------------- |
| Transform      | x/y=0, rotation=0 radians, scaleX/Y=1; finite initial values            | none                |
| Renderable     | width/height=32, Box source, shape color=mint / image color=white       | Transform           |
| Motion         | mutable speed=180 units/second (zero allowed), direction x/y=0          | Transform           |
| ActionMovement | Axis2D reader, mutable scale=1; Update copies value × scale into Motion | Motion              |

Motion.direction is a finite, dimensionless direction/multiplier; arbitrary vectors are not normalized. Its reference is read-only but x/y are mutable. Motion.speed is finite/nonnegative and mutable. Integrate applies position += direction × speed × delta after command-producing Update Components, validating both resulting coordinates before committing either. ActionMovement.scale is finite/nonnegative (default 1); it scales captured input without rewriting/renormalizing Actions. Axis2D normalizes by default in ActionController. See [movement composition, sprint and migration](../specs/movement.md). Transform is live mutable data; callers must preserve finite values. Motion validates speed on assignment, direction at construction/integration, and derived coordinates before committing either axis.

Renderable exposes validated mutable width/height, color, source, visible, opacity and zIndex. The copied/frozen source is `{ kind: "shape", shape: Shape }` or `{ kind: "image", url: string, fit?: SpriteFit }`, default Box. Image fit defaults to Contain; Stretch fills the positive bounds. Initial color is mint for shapes and white for images; later source changes preserve color. Color fills shapes and multiplies image RGB. Validated changes advance Renderable.revision without touching Scene structure; equal values are no-ops. Source changes retain dependents and the old display until a new image succeeds. Circle uses half the smaller dimension; Triangle points up around its bounding-box center; Hexagon is pointy and centered within its width/height bounds. Shape never changes Collider geometry. Higher zIndex draws above lower; equal depths use Actor insertion order. Visibility does not disable contacts. See [rendering contracts and migration](../specs/rendering.md).


Character(options) returns a CharacterActor preset with Transform, Renderable with a Character source, Motion and, when `movement` is supplied, ActionMovement. Options are id, x/y (400/225), speed (180), size (32), color (mint for shape / white for image), `source?: VisualSource` and `movement?: DirectionSource`. An `ActionReader<"axis2d">` from the same Scene implements `DirectionSource`. No input is enabled implicitly. Pass `controls.reader(Actions.Move)`; the Action name is defined by the game. CharacterActor.x/y are convenience accessors for Transform. Its speed option only initializes Motion.speed, which is the single base-speed state. Omit movement to add a custom movement Component without ActionMovement. It has no separate input/storage path. Position is not automatically clamped or recentered for another resolution.

Use Vite imports or `import.meta.env.BASE_URL + 'player.svg'` for subpath-safe images. Runtime images require same-origin or CORS-enabled sources.

### A custom Component

<!-- playground: 3 -->
```ts
import {
  Component,
  type ComponentType,
  defineComponent,
  Transform,
  type UpdateContext,
} from "@simpludify/runtime";
class Drift extends Component {
  static readonly type: ComponentType<Drift> = defineComponent<Drift>("Drift", [
    Transform.type,
  ]);
  readonly type = Drift.type;
  update({ delta }: UpdateContext): void {
    this.actor.require(Transform.type).x += 20 * delta;
  }
}
```

Declare explicit token type annotations to avoid recursive TypeScript inference. Static type is the identifier used by get/require/remove; the instance type identifies its own capability. Override protected onAttach/onDisable/onDestroy for ownership hooks. onAttach runs when attached to an Actor, which may not yet belong to a Scene. It can read dependencies and register owned resources, but cannot recursively change the Actor component structure. onDispose(callback) registers removable LIFO cleanup. Component.dispose removes itself through the Actor and therefore respects dependency constraints. During onDestroy and owned cleanup, dependencies remain readable until their own reverse-order destruction. The Actor is already disposed and cannot acquire resources or change structure; actor.scene is undefined during whole-Actor destruction.

Default phase is ComponentPhase.Update for command calculation. The global order is Input → Update → Integrate → LateUpdate, then post-update hooks (including contact detection), simulation Tweens, timers and Scene callbacks. Motion uses Integrate; ActionMovement uses Update. Input policies can set adapter.scale for the same step; LateUpdate is for post-motion clamping/firing before contacts. Within a phase use Actor insertion order and Component insertion order. Requirements do not imply scheduling across phases. Frame context exposes delta (seconds) and scene; it is reused, so do not retain it.
