# SDK packages and dependencies

**Simpludify 0.4.0** includes Core and Web 0.4.0 and 18 independently versioned packages at 0.1.0 on npm. See [installation](../npm.md) and [package compatibility](../compatibility.md).

## Choose an entry

- Use `@simpludify/web` to import Game, Character and UI together for a browser game.
- Use `@simpludify/core` to get the full portable SDK. This entry re-exports portable APIs and exposes its own version.
- For a smaller installation, select packages such as `@simpludify/runtime` and `@simpludify/motion`. Neither requires Canvas UI, Web or PixiJS. Declare every package you import directly.

## Install individual packages from npm

Run the lines you need in an existing project. Grid and Random each have zero dependencies.

```sh
npm install --save-exact @simpludify/grid@0.1.0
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

| Package           | Responsibility                                                                         | Direct dependencies                                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `foundation`      | Diagnostics, logging, events, cancellation and lifetimes                               | —                                                                                                                                                       |
| `grid`            | Fixed-size rectangular data and bounded traversal                                      | —                                                                                                                                                       |
| `random`          | Seeded random streams and snapshots                                                    | —                                                                                                                                                       |
| `gameplay`        | Bounded integers and reusable deadlines                                                | —                                                                                                                                                       |
| `time`            | Timers, numeric tweens and easing                                                      | foundation                                                                                                                                              |
| `scene`           | Scene, Actor, Component and synchronous update order                                   | foundation, time                                                                                                                                        |
| `spatial`         | Transforms, coordinates, cameras and tile geometry                                     | foundation, scene                                                                                                                                       |
| `graphics`        | Renderable components, sprites and image frames                                        | foundation, scene, spatial                                                                                                                              |
| `ui`              | Canvas UI state, layout, focus and virtual lists                                       | foundation, time                                                                                                                                        |
| `input`           | Input sources, Actions, bindings, virtual controls and scene pointer events            | foundation, scene, spatial                                                                                                                              |
| `pointer`         | Pointer dispatch and arbitration between controls, scroll gestures and the world       | foundation, input, ui                                                                                                                                   |
| `motion`          | Direction sources and movement integration                                             | foundation, scene, spatial                                                                                                                              |
| `animation`       | Sprite playback and actor presentation tweens                                          | foundation, graphics, scene, time                                                                                                                       |
| `character`       | Character composition from actors, visuals and movement                                | graphics, motion, scene, spatial                                                                                                                        |
| `colliders`       | Shapes, contact rules and correction weights                                           | foundation, scene, spatial                                                                                                                              |
| `tilemap`         | Image and geometry layers, placement and terrain policies                              | colliders, foundation, graphics, grid, scene, spatial                                                                                                   |
| `collision-world` | Contacts, correction, terrain queries and raycasts                                     | colliders, foundation, scene, spatial, tilemap                                                                                                          |
| `runtime`         | Engine, fixed steps, replay and presentation ports                                     | foundation, input, random, scene, spatial                                                                                                               |
| `core`            | Single entry re-exporting the portable SDK                                             | animation, character, collision-world, foundation, gameplay, graphics, grid, input, motion, pointer, random, runtime, scene, spatial, tilemap, time, ui |
| `web`             | Browser startup, PixiJS, DOM, input, assets, asynchronous transitions and Core exports | core, foundation, graphics, input, pointer, runtime, scene, spatial, tilemap, time, ui                                                                  |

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

Import package roots and documented subpaths. Pin each sibling to its own exact version. `npm run check` checks the [dependency policy](../../../scripts/sdk-packages.mjs), manifests, lockfile, source imports, cycles and private-path access. Every package except Web typechecks against ES2022 alone. See [host contracts](../host-boundary.md).
