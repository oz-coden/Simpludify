# Grids and terrain

[API index](../api.md) · Grid, partial GridView updates, Tilemap and tile geometry

## Fixed-size two-dimensional data

`Grid<T>` provides `new Grid(width,height,initial)`, `Grid.generate(width,height,(x,y)=>value)`, read-only width/height, `inBounds`, strict `get`/`set`, `fill`, `forEach` and `forEachRect`. It is independent of Engine/lifecycle/rendering, stores references without ownership, and uses a private row-major Array. See [Grid contracts and examples](../specs/grid.md) for shared initial values, range errors, traversal and the dense size limit.

Grid 0.2.0 adds optional reads with `tryGet` and short-circuit queries with `some`, `every` and `find`.

## Shapes, grids and on-demand rendering

Graphics exports Box and Circle. Both return a centered Actor with transform and visual accessors and no collider. Width, height and radius are positive world units. A `GridSource<T>` exposes fixed `width`, `height` and `get(x, y)`. Tilemap and GeometryTilemap copy the initial cells. Tilemap's GridView creates one caller-owned view per cell in row order. An optional fourth argument offsets the grid origin. Pass world coordinates to pick for a bounded tile or undefined. After edits, refresh visits the live grid. The view does not observe edits or dispose your actors.

Use `refreshAt(x, y, update)` for one changed cell or `refreshCells(cells, update)` for an iterable of grid coordinates `{ x, y }`. Both use the same `update(view, value, x, y)` callback as `refresh(update)`. Each requested cell is read once per occurrence, in the supplied order, including duplicates. An invalid coordinate throws before reading that cell. Earlier updates remain applied. Use full refresh when the changed coordinates are unknown.

Web defaults to continuous rendering. On-demand mode compares world state each visible frame, including Renderable revisions, transforms, camera, tile layers and actor membership. Input, simulation, timers and animation continue. Canvas UI and virtual controls keep continuous rendering. Call game.requestRender() for external renderer data. Multiple requests coalesce at the next visible frame. Resize, scene activation and readiness can also force presentation. This mode saves unchanged draws but still polls visual state and can cost more for a busy scene.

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

## Tilemap placements

[Tilemap](../specs/tilemap.md) is a facade over one existing Actor/TilemapLayer placement per map. It copies Grid/row data and exposes typed tile IDs, set/fill, tile/world conversion, translation and depth/visibility. Web owns a culled incremental visible-cell renderer and shared sheet lease. Optional [terrain collision](../specs/tilemap-collision.md) uses the same CollisionWorld with ID defaults/cell overrides and dedicated TileContact events. No per-cell Actor/Component is added.

Tilemap also provides `tileBounds(x,y)` for a fresh world-space cell rectangle. `CollisionWorld({tileSearch:"rectangles"})` optionally merges equal-policy candidate regions in lazy 16×16 chunks; default `"cells"` retains direct search. Cell contact identity and the shared solver remain unchanged. [Terrain contracts](../specs/tilemap-collision.md#optional-rectangle-candidate-search) explain diagnostics, local invalidation and workload-dependent overhead.

## Polygon tile geometry

Spatial provides `TileGeometry.diamond({ width: 64 })` and `DiamondProjection` for continuous positions. For the current SDK, import them from Spatial, Runtime or Web.

[Tile geometry](../specs/tile-geometry.md) documents TileGeometry.square/diamond/triangle/hex, finite GeometryTilemap RGB/null layers, deterministic polygon selection, neighbors/ranges and Actor Shape.Hexagon. Existing square image Tilemap and circle/box Collision remain unchanged; polygon images and physics are not included.
