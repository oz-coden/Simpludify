# Grids and terrain

[API index](../api.md) · Grid, partial GridView updates, Tilemap and tile geometry

## Fixed-size two-dimensional data

`Grid<T>` provides `new Grid(width,height,initial)`, `Grid.generate(width,height,(x,y)=>value)`, read-only width/height, `inBounds`, strict `get`/`set`, `fill`, `forEach` and `forEachRect`. It is independent of Engine/lifecycle/rendering, stores references without ownership, and uses a private row-major Array. See [Grid contracts and examples](../specs/grid.md) for shared initial values, range errors, traversal and the dense size limit.

Grid 0.2.0 adds optional reads with `tryGet` and short-circuit queries with `some`, `every` and `find`.

## Shapes, grids and on-demand rendering

Graphics exports Box and Circle. Both return a centered Actor with transform and visual accessors and no collider. Width, height and radius are positive world units. A `GridSource<T>` exposes fixed `width`, `height` and `get(x, y)`. Tilemap and GeometryTilemap copy the initial cells. Tilemap's GridView creates one caller-owned view per cell in row order. An optional fourth argument offsets the grid origin. Pass world coordinates to pick for a bounded tile or undefined. After edits, refresh visits the live grid. The view does not observe edits or dispose your actors.

Use `refreshAt(x, y, update)` for one changed cell or `refreshCells(cells, update)` for an iterable of grid coordinates `{ x, y }`. Both use the same `update(view, value, x, y)` callback as `refresh(update)`. Each requested cell is read once per occurrence, in the supplied order, including duplicates. An invalid coordinate throws before reading that cell. Earlier updates remain applied. Use full refresh when the changed coordinates are unknown.

Web defaults to continuous rendering. On-demand mode compares world state each visible frame, including Renderable revisions, transforms, camera, tile layers and actor membership. Input, simulation, timers and animation continue. Canvas UI and visible virtual controls keep continuous rendering. Hiding the last control triggers one final repaint. Invisible controls still accept input. Call game.requestRender() for external renderer data. Multiple requests coalesce at the next visible frame. Resize, scene activation and readiness can also force presentation. This mode saves unchanged draws but still polls visual state and can cost more for a busy scene.

<!-- playground: grid-view -->

```ts verify
import {
  Box,
  Circle,
  Game,
  Grid,
  GridView,
  PointerDown,
  TileGeometry,
} from "@simpludify/web";

const game = new Game({ renderMode: "on-demand" });
const cells = new Grid(8, 8, false);
const board = new GridView(
  cells,
  TileGeometry.square({ width: 48 }),
  ({ x, y }) => {
    game.add(Box({ x, y, width: 46, height: 46, color: 0x288269 }));
    return game.add(Circle({ x, y, radius: 18, visible: false }));
  },
);
game.pointer.events.on(PointerDown, ({ world, inside, button }) => {
  const tile = board.pick(world);
  if (!inside || button !== 0 || !tile) return;
  cells.set(tile.x, tile.y, true);
  board.refreshAt(tile.x, tile.y, (disc, value) => {
    disc.visual.visible = value;
  });
});
await game.run();
```

## Event-driven boards

Use `new Game({ renderMode: RenderMode.EventDriven })` for a board that waits for input between moves. After the first presentation in `run()`, an idle Game requests no frames. PixiJS may still run its shared maintenance ticker. Keyboard, pointer, wheel, focus and form events on the game surface share one input step per frame. When simulation is idle that step takes zero seconds. Pointer callbacks still receive individual events. Bind moves to inputs because a focus change can also trigger an update.

After editing an actor, tile or camera from an external HTML control, call `game.requestRender()`. Repeated calls share a presentation without requesting a simulation step. Resize, asset completion and returning to a visible page can also refresh the display.

- **Playback and timers.** Call `const release = context.requestContinuousFrames()` once when starting a sequence. Call `release()` on pause, completion or cancellation. Each request has its own idempotent release. The last release lets the loop sleep. Use `game.requestContinuousFrames()` for the current scene and the context method during scene setup. Retained scenes keep their requests while inactive and resume them only on return. Disposal ends all requests. Continuous and on-demand games already have a running clock.
- **Animation.** Playing `scene.tweens` advance simulation. Playing `scene.presentationTweens` can finish a visual transition on their own, even during `game.pause()`. A presentation alone does not drive gameplay updates or simulation timers. `scheduler.running` excludes paused handles and clocks at speed zero. Starting or resuming a tween wakes the host automatically.
- **Time.** A newly started simulation begins with zero elapsed seconds. The host discards hidden and idle time, caps visible deltas with `maxDelta` and applies `game.speed` only to simulation. Use `game.pause()` and `game.resume()` to control simulation. A queued frame may present the last change after a release.

Hold a request for custom updates such as sprite playback, inertia or gamepad polling, or choose `Continuous` or `OnDemand` for a persistent clock. Event-driven games still reject `fixedStep` at construction (`INVALID_VALUE`) and replay (`REPLAY_STATE`).

## Tilemap placements

[Tilemap](../specs/tilemap.md) is a facade over one existing Actor/TilemapLayer placement per map. It copies Grid/row data and exposes typed tile IDs, set/fill, tile/world conversion, translation and depth/visibility. Web owns a culled incremental visible-cell renderer and shared sheet lease. Optional [terrain collision](../specs/tilemap-collision.md) uses the same CollisionWorld with ID defaults/cell overrides and dedicated TileContact events. No per-cell Actor/Component is added.

Tilemap also provides `tileBounds(x,y)` for a fresh world-space cell rectangle. `CollisionWorld({tileSearch:"rectangles"})` optionally merges equal-policy candidate regions in lazy 16×16 chunks; default `"cells"` retains direct search. Cell contact identity and the shared solver remain unchanged. [Terrain contracts](../specs/tilemap-collision.md#optional-rectangle-candidate-search) explain diagnostics, local invalidation and workload-dependent overhead.

## Polygon tile geometry

Spatial provides `TileGeometry.diamond({ width: 64 })` and `DiamondProjection` for continuous positions. For the current SDK, import them from Spatial, Runtime or Web.

[Tile geometry](../specs/tile-geometry.md) documents TileGeometry.square/diamond/triangle/hex, finite GeometryTilemap RGB/null layers, deterministic polygon selection, neighbors/ranges and Actor Shape.Hexagon. Existing square image Tilemap and circle/box Collision remain unchanged; polygon images and physics are not included.

## Unit-cost routes

Use `findGridRoute(grid, start, goal, { walkable })` for a single search. For repeated searches, reuse a `GridRouter` and its two typed arrays and three priority queues. The grid needs fixed positive integer dimensions (up to 16,777,216 cells) and a `get(x, y)` method. Change tiles between searches only. The predicate receives the tile and zero-based x and y.

<!-- playground: grid-route -->

```ts verify
import { Grid, GridRouter } from "@simpludify/runtime";
const router = new GridRouter(new Grid(8, 8, 0));
const path = router.find(
  { x: 0, y: 1 },
  { x: 4, y: 3 },
  {
    walkable: (tile) => tile !== 3,
  },
);
console.log(path?.steps);
```

A* defaults to Manhattan distance and visits neighbors up, left, right, down. Equal priorities keep insertion order. With `diagonal: true`, append NW, NE, SW, SE, use Chebyshev distance and require both side cells to be walkable. Each move costs one. Select `algorithm: "bfs"` for breadth-first order. Use `findRoute` for weighted graphs.

Blocked endpoints and unreachable goals return `null`. Success yields `{ steps, cost, visits }`. Steps exclude the start. A walkable start equal to the goal costs zero. Invalid coordinates, dimensions or visit limits and exceeding `maxVisits` (default cell count) throw RangeError. Re-entering a router during a search throws Error.
