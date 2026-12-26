# Independent package versions and replay contracts

Baseline [fa55b0a](https://github.com/oz-coden/Simpludify/commit/fa55b0ae53bfa5eb3d444bd3df4179b707959e68) on `refactor/engine-boundaries`.

## Implementation checkpoint

The [package guide](../en/specs/packages.md) lists 20 public packages. Grid and Random each export their own error with a stable code so they can run without Foundation. Time owns timers, easing and numeric tweens. Spatial owns transforms, coordinate conversion, camera and tile geometry. Character composes public components. A structural axis2d source keeps Motion independent of Input and Graphics. Collision World uses the rules in Colliders. Core and Web remain aggregate imports.

Each package manifest owns its version. Core and Web target 0.4.0 and the other 18 packages target 0.1.0. The release tag identifies one tested set. The version planner updates exact pins and patch versions in reverse dependencies. A Grid dry run affected only Grid, Tilemap, Collision World, Core and Web. The CLI, tarball checks, starter, registry validation, Pages and publication checks use per-package versions.

Core exposes its version as ENGINE_VERSION. Runtime stores replay format 2 and simulation revision 1 separately. Format 1 is rejected. Deterministic playback still requires matching game code, inputs, initial state and random algorithm. See [Replay](../en/specs/replay.md).

The first source type check caught an axis3d reader matching the structural direction interface. The explicit axis2d discriminator restored that constraint. Both TypeScript projects and the architecture validator passed. Full tests and distribution validation are pending. No npm release or main integration has taken place.

## Validation and corrections

[Implementation](https://github.com/oz-coden/Simpludify/commit/1aaf4e455c61c7043e2e4d0994fb793fb5adc27e) · [First CI](https://github.com/oz-coden/Simpludify/actions/runs/51933464445)

- The first check caught a formatting error in the external consumer script. Two local Grid tests expected a grid error for an application placement rule. The example now imports Grid alone and owns its PlacementError. The first distribution test rejected Core's version metadata. The archive assertion now allows exactly the re-exports and version constant and verifies its source map.
- A clean `npm ci --offline --no-audit --no-fund` succeeded. After fixes, `npm run check` verified the module graph and notices for 161 locked dependencies. `npm test -- --maxWorkers=3` passed 988 tests across 81 files. `npm run build -- --target web` passed.
- `npm run pack:packages`, `npm run test:packages -- --packed` and `npm run test:starter -- --packed` passed locally. Each Grid-only and Random-only consumer installed one SDK archive offline, verified integrity and ran its normal and error paths. The external Core and Web checks covered declarations, transitive pins, rendering, input and cleanup.
- `npm run site:build` and `npm run site:check` passed with bases `/` and `/Simpludify/` (108 documents, 7,220 references and 117 standalone examples each). Chromium verified the compatibility picker and page widths of 320, 390 and 1280 CSS pixels. The catalog snapshot yielded 444 matches, 440 conflicts and 880 mixed sources among 1,764 ordered pairs including repeated selections. All 400 source pairs matched generated manifests and staged archive names. This enumeration checked dependencies, not game behavior.
- An isolated version change used `grid=0.1.1 release=0.4.1`, then `random=0.2.0 core=0.6.0 web=0.7.0 release=0.5.0`. The second checkout installed and packed cleanly. Separate offline consumers recorded and replayed 120 steps of movement at 60 Hz using Core 0.4.0 and the synthetic 0.6.0 build. Both ended at (240, −240). A simulation revision mismatch was rejected. The simulation logic was unchanged in this test. It does not establish compatibility with future versions.
- The live registry dry run (`node scripts/publish-packages.mjs`) found all 20 candidate versions unpublished. Changes remain on the work branch. There is no integration SHA, public deployment, tag or npm publication.

## Final checks

[Corrected implementation](https://github.com/oz-coden/Simpludify/commit/e4b6e004ba8cab0000613b42e49d9829c9cddf92) · [Successful CI](https://github.com/oz-coden/Simpludify/actions/runs/51933986983)

All 18 validation jobs succeeded. The SDK passed 988 unit tests and 518 Chromium tests (259 desktop and 259 narrow). Linux and Windows each installed Grid and Random separately and confirmed zero dependencies. Both platforms also passed the external package and starter checks. The Run To Exit fixture passed 35 unit tests and 66 browser tests. Both site bases passed their full smoke suites and sample checks. Live deployment checks are limited to main.

The isolated mixed-version build also passed the packed consumer and starter suites locally, including Web-only installation, declaration checks and production subpath rendering. The candidate versions remain Core and Web 0.4.0 plus 18 packages at 0.1.0. Independent version numbers do not remove the need to update dependents with exact pins. The release workflow validates a set of archives under one release tag.
