# Core concepts and architecture

Simpludify balances convenient presets with small, composable building blocks. Game-specific rules and logic are expressed in standard TypeScript without mandatory engine-specific frameworks.

## Responsibilities and ownership

Build a game object by attaching **Components** to an **Actor**. For example, `Transform` sets its position, `Renderable` describes its appearance, and `Motion` moves it in a specified direction at a given speed. Add `ActionMovement` to drive that motion from player input.

The examples use the `Engine` from `@simpludify/runtime` to test rules without a browser. The [minimal Core engine](specs/packages.md) omits the standard input system and random streams. In a browser, Web’s `Game` connects Runtime to the renderer and input devices.

| Concept   | Responsibility                                                                  | Lifetime                                                                        |
| --------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Engine    | Active Scene, frozen input frame, explicit step progression, seeded PRNG        | Owned by the application                                                        |
| Scene     | Actor roster, simulation timers and local events                                | Disposed on exit by default. Use `retention: "retain"` to keep it for re-entry. |
| Actor     | Identifiable entity in the game world, Component composition                    | Belongs to one Scene; removal destroys it                                       |
| Component | Modular data or reusable behavior capability                                    | Belongs to one Actor                                                            |
| EventBus  | Optional typed synchronous notifications                                        | Managed by an explicit owner                                                    |
| Web Game  | Pixi presentation, browser input, asynchronous Scene preparation, DOM/Canvas UI | Released via `dispose()`                                                        |

Scenes, Actors, and Components are not reused after disposal. `remove` is not a temporary detach or transfer API; it destroys the item permanently.

## Composing an Actor

<!-- playground: 1 -->
```ts
import { Actor, Motion, Renderable, Transform } from "@simpludify/runtime";

const actor = new Actor({ id: "courier" });
actor.add(new Transform({ x: 120, y: 200 }));
actor.add(new Renderable({ width: 24, height: 24, color: 0x73e3c0 }));
actor.add(new Motion({ speed: 80, x: 1, y: 0 }));
scene.add(actor);
```

Add dependencies first. Both Renderable and Motion require Transform. Duplicate component types on one Actor, sharing component instances between Actors, and removing a required dependency before its dependents trigger diagnostic errors. Logic-only Actors without Transform or Renderable are fully supported.

## Custom Components

<!-- playground: 2 -->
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

The static `type` is an identity token rather than an arbitrary string name. `actor.get(Drift.type)` returns a typed instance or undefined; `actor.require` throws if missing. Dependency declarations enforce structural constraints, not an automatic scheduling graph.

## Events are optional

State can be stored in ordinary variables or queried directly from Components. When notifications need to be broadcast to multiple listeners, typed events provide clean decoupling:

<!-- playground: 3 -->
```ts
import { defineEvent } from "@simpludify/runtime";
const ScoreChanged = defineEvent<{ score: number }>("ScoreChanged");
scene.events.on(
  ScoreChanged,
  ({ score }) => label.setText(String(score)),
  scene,
);
scene.events.emit(ScoreChanged, { score: 1 });
```

The optional final owner argument scopes the subscription lifetime to a Scene, Actor, or Component. Delivery is synchronous and registration-ordered. Same-token recursive dispatch and Promise-returning handlers are rejected. Manage asynchronous tasks outside the synchronous event bus.

## Update sequence and state changes

Each `Engine.step` executes in a deterministic order:

1. Validate delta and activate the initial Scene if needed. Capture the Actors, Components, timers and simulation Tweens eligible for this step, then freeze the input frame.
2. Dispatch `onPressed` callbacks even while paused. Skip steps 3–7 if still paused. A resume action can allow updates in this same step.
3. Run Input-phase Components for all captured Actors.
4. Run Update-phase Components (commands produced by ActionMovement or custom policies).
5. Run Integrate Components (`Motion` applies velocity to `Transform`), then LateUpdate Components for clamping and post-movement adjustments.
6. Run post-update hooks, including `CollisionWorld` position correction, contact detection, and event delivery.
7. Advance captured simulation Tweens, simulation timers, and `Scene.onUpdate`.
8. Return to the host. Web may process several fixed steps per frame and can skip unchanged frames when rendering on demand.

Within each phase, Actors and Components execute in insertion order. Newly added Actors or Components update starting on the **next** step; removals and disables take effect immediately for remaining phases.

## Game-specific models

A puzzle game like [Blockfall](../../examples/blockfall/README.md) implements grid occupation, piece rotation, hard drops, and line clears using standard array and integer logic in pure game code. Actors and Renderables handle presentation, Actions handle input, and UI displays scores. No mandatory physics Colliders or rigid-body solvers are imposed. Seeded 7-bag piece generation, ghost projections, and hold slots remain game-owned state, cleanly separated from engine rendering and lifecycle.
