# SDK packages and dependencies

This page describes the package graph for **Simpludify 0.11.1**. See [compatibility](../compatibility.md) for published versions.

## Choose an entry

- Use `@simpludify/web` to import Game, Character and UI together for a browser game.
- Use `@simpludify/runtime` for the standard portable SDK.
- Start with `@simpludify/core` and add individual packages for a smaller installation.

**Upgrading from Core 0.10?** If you use `Engine` with actions, random streams or replay, switch both the direct dependency and imports to `@simpludify/runtime`. Web imports stay the same. Existing [replays](replay.md) require `simulationVersion: 2`. Editing a recording’s version number cannot reproduce earlier stepping behavior.

## Step a simulation with Core alone

Advance one second in 60 steps without graphics or input devices. The Playground console shows the result.

<!-- playground: minimal-engine -->
```ts verify
import { createHeadlessEngine } from "@simpludify/core";

const engine = createHeadlessEngine();
let elapsed = 0;
engine.use(({ scene }) =>
  scene.onUpdate((dt) => {
    elapsed += dt;
  }),
);
for (let i = 0; i < 60; i++) engine.step(1 / 60);
console.log(engine.stepCount, elapsed.toFixed(2));
engine.dispose();
```


## Record a step with the standard engine

`@simpludify/runtime` includes logical input, random streams and replay. This example starts with a fixed seed and records one step. The installer receives the standard engine, including its random streams.

<!-- playground: standard-engine -->
```ts verify
import { createDefaultEngine, ReplayRecorder } from "@simpludify/runtime";

const engine = createDefaultEngine({ seed: 42 });
engine.use(({ scene, random }) =>
  scene.onUpdate(() => console.log(random.stream("demo").next())),
);
const recording = new ReplayRecorder(engine, { controllers: {} });
engine.step(1 / 60);
console.log(recording.finish().steps.length);
engine.dispose();
```

## Install individual packages from npm

Run the lines you need in an existing project. Grid and Random each have zero dependencies.

```sh
npm install --save-exact @simpludify/grid@0.2.0
npm install --save-exact @simpludify/random@0.1.0
```

## Try selected packages from source

After `npm ci` at the repository root, create an ESM project in a new directory. The last command prints `5`.

```sh
npm run create -- ../logic --packages gameplay,animation
cd ../logic
npm install --offline
node --input-type=module -e "import { BoundedValue } from '@simpludify/gameplay'; console.log(new BoundedValue(5, { max: 7 }).value)"
```

Use comma-separated names without the `@simpludify/` scope. This example includes seven archives in `.sdk/` covering the selected pair plus foundation, time, scene, spatial and graphics. Keep them with the generated lockfile. Selecting web also requires the external PixiJS dependency. Omit `--packages` to generate a Vite starter with game code.

## Responsibilities and direct dependencies

Prefix each name with `@simpludify/`. Direct SDK dependencies include type references.

| Package           | Responsibility                                                                   | Direct dependencies                                                                                                                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `foundation`      | Diagnostics, logging, events, cancellation and lifetimes                         | —                                                                                                                                                                                                                           |
| `grid`            | Fixed-size rectangular data and bounded traversal                                | —                                                                                                                                                                                                                           |
| `random`          | Seeded random streams and snapshots                                              | —                                                                                                                                                                                                                           |
| `gameplay`        | Bounded integers and reusable deadlines                                          | —                                                                                                                                                                                                                           |
| `time`            | Timers, numeric tweens and easing                                                | foundation                                                                                                                                                                                                                  |
| `scene`           | Scene, Actor, Component and synchronous update order                             | foundation, time                                                                                                                                                                                                            |
| `spatial`         | Transforms, coordinates, cameras and tile geometry                               | foundation, scene                                                                                                                                                                                                           |
| `graphics`        | Renderable components, sprites and image frames                                  | foundation, scene, spatial                                                                                                                                                                                                  |
| `ui`              | Canvas UI state, layout, focus and virtual lists                                 | foundation, time                                                                                                                                                                                                            |
| `input`           | Input sources, Actions, bindings, virtual controls and scene pointer events      | foundation, scene, spatial                                                                                                                                                                                                  |
| `pointer`         | Pointer dispatch and arbitration between controls, scroll gestures and the world | foundation, input, ui                                                                                                                                                                                                       |
| `motion`          | Direction sources and movement integration                                       | foundation, scene, spatial                                                                                                                                                                                                  |
| `animation`       | Sprite playback and actor presentation tweens                                    | foundation, graphics, scene, time                                                                                                                                                                                           |
| `character`       | Character composition from actors, visuals and movement                          | graphics, motion, scene, spatial                                                                                                                                                                                            |
| `colliders`       | Shapes, contact rules and correction weights                                     | foundation, scene, spatial                                                                                                                                                                                                  |
| `tilemap`         | Image and geometry layers, placement and terrain policies                        | colliders, foundation, graphics, grid, scene, spatial                                                                                                                                                                       |
| `collision-world` | Contacts, correction, terrain queries and raycasts                               | colliders, foundation, scene, spatial, tilemap                                                                                                                                                                              |
| `runtime`         | Standard engine, portable SDK, replay and presentation ports                     | animation, character, collision-world, foundation, gameplay, graphics, grid, history, input, motion, network, pathfinding, persistence, pointer, random, core, scene, session, simulation, spatial, tilemap, ui, validation |
| `history`         | Bounded snapshot history with branching undo and redo                            | —                                                                                                                                                                                                                           |
| `network`         | Message connections, local pairs and text socket adapters                        | —                                                                                                                                                                                                                           |
| `pathfinding`     | Graph search with BFS, Dijkstra and A*                                           | —                                                                                                                                                                                                                           |
| `persistence`     | Versioned save formats, migrations and storage adapters                          | —                                                                                                                                                                                                                           |
| `session`         | Participant permissions and revisioned state transitions                         | —                                                                                                                                                                                                                           |
| `simulation`      | Discrete step pacing, speed, pause and manual control                            | —                                                                                                                                                                                                                           |
| `validation`      | Path-aware decoders for untrusted data                                           | —                                                                                                                                                                                                                           |
| `core`            | Minimal engine, fixed steps and plugin ownership                                 | foundation, scene, time                                                                                                                                                                                                     |
| `web`             | Browser host and Runtime exports                                                 | foundation, graphics, input, pointer, runtime, scene, spatial, tilemap, time, ui                                                                                                                                            |

Scene compares input owner identities. Runtime and host adapters construct input services. Pointer connects UI and scene input. Tilemap and Collision share policy definitions in Colliders. Placing a tile layer never starts contact resolution.

## Standalone grids and random streams

Both packages have zero dependencies. Use `npm run create -- ../cells --packages grid` or `npm run create -- ../rolls --packages random`, then run `npm install --offline` in the generated directory. This example uses both packages.

```ts verify
import { Grid } from "@simpludify/grid";
import { RandomManager } from "@simpludify/random";

const random = new RandomManager(42);
const terrain = Grid.generate(8, 6, () => random.next() < 0.25);
console.log(terrain.get(0, 0));
random.dispose();
```

Inspect the `code` on `GridError` or `RandomError` for invalid input. Motion accepts a `DirectionSource`, including an axis2d ActionReader. Motion, Input and Colliders each work without Graphics.

## Combine values and time

```ts verify
import { BoundedValue, Cooldown } from "@simpludify/gameplay";
import { tryConsumeWithCooldown } from "@simpludify/gameplay/presets";

let seconds = 0;
const energy = new BoundedValue(10, { max: 10 });
const delay = new Cooldown(1, () => seconds);
const fire = () => tryConsumeWithCooldown(energy, 3, delay);

fire(); // true, 7
fire(); // false, 7
seconds = 1;
fire(); // true, 4
energy.decrease(8); // 0
```

- `BoundedValue` stores a safe integer within inclusive bounds. The minimum defaults to zero. Changes require positive safe integers. `increase` and `decrease` clamp at the bounds. `canConsume` checks affordability and `tryConsume` deducts only the full amount. Invalid values or bounds raise `RangeError`.
- Give `Cooldown` a duration in seconds and a pure, monotonic elapsed-seconds reader. A successful `tryStart()` records a deadline. `ready` and `remaining` (seconds) sample the clock on demand. `reset()` clears the deadline. Absolute samples, durations and deadlines must fit nonnegative safe integer microseconds. Zero permits immediate reuse. Positive durations that round to zero raise `RangeError`.
- `tryConsumeWithCooldown` returns false on insufficient balance or an active cooldown, leaving both objects unchanged. A successful call deducts the cost and starts the delay. Share the clock across objects. No per-frame countdown is required. Use scene timers for scheduled callbacks.

Deadlines belong to one clock. If elapsed time restarts at a Scene change, construct another Cooldown or reset the existing one with its reader pointing at the new clock. Replays need identical starting values, time steps, pauses and operation order. Wall time cannot guarantee repeatable results.

[Signal Run](../../../examples/signal-run/logic.ts) and [Prism Raid](../../../examples/prism-raid/logic.ts) use the same preset for ordinary hits. Prism Raid directly decrements the same value when an enemy crosses the defense line. Each game owns this exception and decides when its clock pauses.

## Extension checks

Import package roots and documented subpaths. Declare a compatible range for each sibling. `npm run check` checks the [dependency policy](../../../scripts/sdk-packages.mjs), manifests, lockfile, source imports, cycles and private-path access. Every package except Web typechecks against ES2022 alone. See [host contracts](../host-boundary.md).

## Shared game services

Each of these seven packages works independently. For pathfinding alone, run `npm install --save-exact @simpludify/pathfinding@0.1.0`.

- `pathfinding` exports `findRoute(start, goal, options)`. Supply finite ordered neighbors, a stable key for object nodes, and optionally a positive visit limit. Default BFS counts edges. Dijkstra and A* require nonnegative finite costs. Use a nonnegative admissible heuristic for A*. Ties preserve insertion order. Steps omit the start. Unreachable goals return null. Invalid costs and budget exhaustion throw.
- `simulation` exports `StepClock`. Give an interval in seconds, a positive speed (default 1) and a catch-up cap (default 8). Advance from one time source. Excess whole ticks are dropped. Pausing preserves the fractional remainder. Manual step pauses and resets it. Frame deltas use compensated summation. A shortfall of at most 10⁻¹² ticks counts as reaching a boundary.
- `history` exports `SnapshotHistory(capacity, copy)`. Record the initial state first. Undo and redo return a copy or undefined at a boundary. Recording after undo discards later states. Only immutable snapshots may use an identity copier.
- `validation` provides `recordValue`, exact `fields`, bounded `listOf`, `integerIn` and `oneOf` for parsed JSON. A `ValidationError` includes the failing path. The game defines its own allowed IDs and rules.
- `persistence` exports `SaveCodec` for synchronous getItem/setItem stores. Use an id, positive integer version, a validating decoder for JSON data and migrations keyed by source version. Missing saves return null. Invalid or newer saves, missing migrations and storage failures throw. Default maximum length is 1,048,576 UTF-16 code units. Loading never rewrites data.
- `network` provides synchronous `localPair(copy)` and `textConnection(openSocket)`. Each owns its link. Unsubscribe listeners or close the connection on disposal. Binary frames close text connections. The host handles connection setup, identity and retries. A nested send to a busy receiver queues behind the current frame. Closing drops queued frames. Close listeners and peer teardown complete before a single error or an AggregateError propagates. Removed listeners stop immediately. New registrations start with the next frame. Synchronous subscriber exceptions are reported to the outer delivery after eligible listeners and queued frames have run, preserving one exception or combining several in an AggregateError.
- `session` exports `CommandSession`. The authority binds the acting participant to a verified connection, validates the command and dispatches against a revision. Joining, leaving and accepted commands increment the revision. A stale member receives the latest snapshot. Use pure rules and an isolating copier. Project private state before sending it to a client. The pure `allow` predicate reads the same isolated draft that `apply` may then edit. Dispatch returns the rule result and commits a private copy, using two copier calls on acceptance. Identity copying requires deeply immutable state throughout.

### Browser presentation

Use `fullscreenControl(surface, render, { orientation: "landscape" })` from Web. Call `toggle()` from a user action. Render receives actual state, pending and failure flags. Pending covers fullscreen entry and exit only. Rotation may be denied or remain unresolved. A late lock is released after exit or disposal unless superseded. Dispose to release the lock and listeners. The host owns exit from fullscreen. Put `simpludify-safe-area` on the parent of the game with `viewport-fit=cover` in the viewport meta tag. Call `observeLayout(game.element, choose, apply)` to select a mode from usable CSS width and height on resize. Register the returned cleanup with the scene.

`Game.speed` (also a constructor option) defaults to 1. Positive multipliers scale live variable steps after the frame clamp, or fixed-step input before the runner's own limits. Replay and presentation retain their own clocks. Use a separate StepClock for game-specific pacing when UI must stay at normal speed.

### Step through a route and save the current cell

Search a line of cells from 0 to 3 with BFS. Half a second advances two cells. Only integer positions from 0 to 3 are accepted when restoring.

```ts verify
import { findRoute } from "@simpludify/pathfinding";
import { StepClock } from "@simpludify/simulation";
import { SnapshotHistory } from "@simpludify/history";
import { fields, integerIn } from "@simpludify/validation";
import { SaveCodec } from "@simpludify/persistence";

const route = findRoute<number>(0, 3, {
  neighbors: (n) => [n - 1, n + 1].filter((x) => x >= 0 && x <= 3),
});
if (!route) throw new Error("No route");
const trail = new SnapshotHistory<number>(4, (n) => n);
trail.record(0);
const clock = new StepClock({ interval: 0.25 });
let next = 0;
clock.advance(0.5, () => {
  const cell = route.steps[next++];
  if (cell !== undefined) trail.record(cell);
});
const save = new SaveCodec({
  id: "route",
  version: 1,
  decode: fields({ cell: integerIn(0, 3) }),
});
const text = save.encode({ cell: trail.current ?? 0 });
console.log(save.decode(text).cell, trail.undo()); // 2 1
```

### Bind a connection to an authorized participant

The local host assigns the participant when it creates the connection. A repeat at the same revision is rejected. Handle validation failures and resynchronization in the host before using external connections.

```ts verify
import { localPair } from "@simpludify/network";
import { CommandSession } from "@simpludify/session";
import { fields, integerIn } from "@simpludify/validation";

const [client, host] = localPair<string>((text) => text);
const game = new CommandSession<number, number>(0, {
  copy: (value) => value,
  allow: (actor, amount) => actor === "a" && amount === 1,
  apply: (_actor, amount, value) => value + amount,
});
game.join("a");
const parse = fields({
  revision: integerIn(0, Number.MAX_SAFE_INTEGER),
  amount: integerIn(1, 5),
});
host.subscribe((text) => {
  const { revision, amount } = parse(JSON.parse(text));
  const result = game.dispatch("a", revision, amount);
  console.log(result.accepted);
});
const message = JSON.stringify({
  revision: game.snapshot().revision,
  amount: 1,
});
client.send(message); // true
client.send(message); // false
client.close();
```
