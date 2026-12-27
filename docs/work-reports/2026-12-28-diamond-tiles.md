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

## Verification and integration

The two table fixes and the review checkpoint are in [771e858e](https://github.com/oz-coden/Simpludify/commit/771e858e1f53f273d2a1e65c23341f13682655b5). [Branch CI](https://github.com/oz-coden/Simpludify/actions/runs/52128142970) and [PR CI](https://github.com/oz-coden/Simpludify/actions/runs/52128149899) each passed all 18 applicable jobs. The two deployment jobs only run on main. The superseded [branch](https://github.com/oz-coden/Simpludify/actions/runs/52127570905) and PR runs on the first checkpoint were cancelled.

- The full local unit suite covered 85 files. `npm run test:packages` passed all 11 checks, including an offline install and external consumers. `npm run test:build` verified production output at the project subpath at 1440×900 and 390×844.
- The first local site build ended with exit 137. The dependent checks lacked a manifest. Running `npm run site:build -- --base /Simpludify/` with two Rayon threads and a 640 MiB Node heap cap succeeded. `npm run site:check` verified 110 HTML documents, 7,549 links and assets, 127 documentation examples and 172 Playground entries.
- An overlapping local Chromium run crashed in site navigation. An isolated attempt stopped during the theme test. The subsequent `npm run test:site` completed on Chromium 158.0.8127.0 with 93 routes at each of two viewport sizes, including fallback checks.
- The local 524-case browser run was interrupted after Chromium failures. Selecting the affected input and Canvas cases explicitly passed four tests on rerun. The eight tile geometry checks ran separately. Full browser coverage came from all six CI shards on both the branch and PR. Both site bases, Windows and Linux package checks and SDK consumer jobs passed there.
- [PR #23](https://github.com/oz-coden/Simpludify/pull/23) was squash-merged at [71486cfb](https://github.com/oz-coden/Simpludify/commit/71486cfb24badd57acdd9a04387c8609dcb783c3). The integration tree `234804ae78433c45934326bea828d08413b9c4f1` matched the reviewed branch exactly.

### Additional checks on the integration tree

A separate Node check loaded the built spatial package and compared 10,000 clipped queries to direct rectangle tests over 1,965,034 cells. Picking also matched the containing cell in all 10,000 trials. The generator used seed 28 and five width/height pairs, including fractional dimensions, tall tiles and negative limits. The unit suite covers exact edge ownership separately.

The standard live site smoke script selects square, triangular and both hexagonal grids. For an additional local production check, the same script ran in memory with only Diamond selected at 1440×900 and 390×844. After panning and zooming, mouse and touch selected (4, 4), the sampled RGB value matched (234, 115, 158), the cell could be hidden and restored, and disposal removed the canvas without page errors. This separate probe used the built project subpath.

### Main CI

The [first main run](https://github.com/oz-coden/Simpludify/actions/runs/52129172864/attempts/1) passed the six browser shards and both site builds. The [desktop consumer](https://github.com/oz-coden/Simpludify/actions/runs/52129172864/job/161192124408) passed 13 of 14 tests and timed out after five seconds polling keyboard focus following command reordering. The accessibility snapshot marked the first command's move-down button active. The trace contains the start of the internal focus read without a matching return. This does not establish the cause. Deployment was gated on the consumer job.

On the same integration SHA, the [retried consumer job](https://github.com/oz-coden/Simpludify/actions/runs/52129172864/job/161195087003) passed all 14 desktop tests, including the keyboard case. No test, timeout or implementation was changed. The original timeout remains unexplained.

[Pages deployment](https://github.com/oz-coden/Simpludify/actions/runs/52129172864/job/161197775467) succeeded. In the [public tile geometry lab](https://github.oz-coden.com/Simpludify/play/tile-geometry/index.html), selecting Diamond and clicking the center of (4, 4) displayed world center (350.0, 224.0), a pink selected tile and four gold edge neighbors.

The [completed main run](https://github.com/oz-coden/Simpludify/actions/runs/52129172864/attempts/2) finished with all 20 jobs successful, including [verification of the published site](https://github.com/oz-coden/Simpludify/actions/runs/52129172864/job/161197905654). The deployment and its live tests were for `71486cfb`. The subsequent work report changes Markdown only.

The new API is available from source. No npm publication, version update or release is part of this change.
