# Diamond tile geometry and fractional projection

## Scope and baseline

The work branch [feat/diamond-tile-geometry](https://github.com/oz-coden/Simpludify/tree/feat/diamond-tile-geometry) starts from [main at 67c585f0](https://github.com/oz-coden/Simpludify/commit/67c585f0d1d3c48c8d77f7bef0694fb315fe38f4). The local source archive matched Git tree `157fe616eee565f030ce1f4e0dc2215ea8423016`.

A slanted grid needs two related operations. A moving point must keep fractional coordinates. Selecting a cell must resolve boundary ownership consistently before finite storage clipping.

- Spatial exports `DiamondProjection` and adds `TileGeometry.diamond` and the `diamond` kind. The bounds iterator intersects row intervals with the coordinate limit. It enumerates touching bounding boxes in row-major order.
- Tilemap takes the horizontal extremes of diamond maps from the two off-diagonal corners. The existing Web polygon renderer and four edge neighbors are reused.
- The tile geometry lab offers a Diamond option. The root README, example README, changelog and Japanese and English API and geometry guides distinguish development APIs from published SDKs.
- Unit tests cover fractional positions, signed indices, narrow finite grids, ties, invalid inputs, clipping, projection and visible-layer updates. Browser fixtures cover polygon pixels and selection after camera changes.

No package version, dependency, physics shape or image masking changes are included. Exhaustive switches over tile kinds require the new case. Picking very large translated coordinates remains subject to floating-point precision.

## Initial checkpoint

- Node 24.24.0, npm 11.21.3. Offline clean install passed.
- Biome checked ten changed TypeScript files. The focused Vitest run for diamond projection, tile geometry and geometry tilemap passed 34 tests in three files.
- Full checks, production build, package consumers, browser verification and hosted CI are pending at this checkpoint.

## Review checkpoint

[PR #23](https://github.com/oz-coden/Simpludify/pull/23) opened with [cb4a3215](https://github.com/oz-coden/Simpludify/commit/cb4a32154dd48c5fbf5136fdec63bdd45ee81c4b). The first local `npm run check` found unformatted tables in the English and Japanese tile geometry guides. The initial [PR check](https://github.com/oz-coden/Simpludify/actions/runs/52127657987) also failed the quality step. Biome formatted both tables and the complete local check passed on rerun.

- `npm test` passed 1,052 tests. `npm run build -- --target web` succeeded.
- With an existing Chromium binary selected by `CHROMIUM_PATH`, `npm run test:browser -- tile-geometry.spec.ts` passed all eight cases across desktop and narrow viewports with WebGL and Canvas2D.
- Package, build smoke, site, full browser and integration checks are still in progress or pending.
