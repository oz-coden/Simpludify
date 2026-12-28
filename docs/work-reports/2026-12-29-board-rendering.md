# Board rendering and SDK 0.9.0

Baseline main 4a5a36f401f1cfcb6dac058387b90a38d6e395d5. The motivating workload is a static board with pointer-driven updates. Graphics adds Box and Circle compositions without physics, Tilemap adds GridView for placement, picking and live data refresh, and Web adds RenderMode and requestRender. Frame stepping remains continuous to preserve input and timers. Demand tracking compares visual state each frame because Transform fields are mutable. Canvas UI and virtual controls retain continuous presentation.

Initial checkpoint: npm ci succeeded. Selected Graphics and Tilemap 0.2.0, Core and Web 0.9.0 and the dependent Animation, Character and Collision World patch versions with version:sdk. Unit and browser tests, distribution, integration and registry verification pending.

## Validation checkpoint

[Initial branch CI](https://github.com/oz-coden/Simpludify/actions/runs/52336113981) flagged formatting and a missing Playground key for the two API examples. Formatted both and assigned the grid-view key. Local site:build and site:check for /Simpludify/ passed (110 pages, 7553 references, 129 standalone examples, 174 Playground entries). The first local pack raced Playwright's test-results cleanup. Repacking separately succeeded. The publish dry run found 7 new versions and 20 byte-identical archives.

Local npm test passed 1065 checks. Web production build and test:build passed. The initial render-demand test passed both viewport projects. Added a further check for continuing simulation callbacks. No changes to the default renderer cadence.

## Integration

[PR #29](https://github.com/oz-coden/Simpludify/pull/29) integrated 3eafadcb39df271b717c32c9944d9cf159d7b4a6 as [f863e81](https://github.com/oz-coden/Simpludify/commit/f863e81d78129082f424b0ad58ea00db4543bbd8). Both trees are fc7c73ec4ac17b679b0db9862d1d090858df08c0. [Branch](https://github.com/oz-coden/Simpludify/actions/runs/52336706432) and [PR](https://github.com/oz-coden/Simpludify/actions/runs/52336725319) passed 18 jobs each. The two deployment jobs run only on main.

Local check, both revised Playwright demand tests, packed package consumers, packed starter and site smoke passed. The test driver advanced simulation callbacks during unchanged frames. The bilingual api-grid-view examples ran in Chromium and a click changed a cell center from green (40,130,105) to mint (115,227,192). Full browser shards and the root-base site were exercised in CI.

## Static board experiment

A disposable copy of the TypeScript Reversi example used the candidate tarballs, Box and Circle layers, a GridView of per-cell drawing callbacks and on-demand rendering. It passed type checking, a production build and four rule tests. Browser clicks replayed elimination, draw and repeated passes including dialog dismissal and restart. The first move changed the highlighted square and captured disc to black, verified from canvas pixels before and after resize. No downstream application changes are included in this release.

The local variant contained 147 nonblank TypeScript lines versus 163 in the original 0.8.0 example. This counts only src/*.ts and does not estimate effort. In foreground headless Chromium at 410×720 with software WebGL, instrumentation counted drawArrays, drawElements and their instanced variants after 700 ms of warm-up. In one roughly three-second idle interval the previous build submitted 93 calls and the candidate submitted zero. Repeating on the same candidate with only renderMode changed, in continuous/demand/demand/continuous order, produced 234/0/0/48 calls over 3.03/3.01/3.04/3.24 seconds. Scheduled frame callbacks continued. Host timing varied substantially. No power, GPU-time or hardware throughput measurements were made. The per-frame state comparison is linear in the tracked visuals and layers. Continuous mode is still appropriate for busy scenes.

## Publication

All 20 [main checks](https://github.com/oz-coden/Simpludify/actions/runs/52338171391) passed, including site deployment and published-site verification. The [approved tag workflow](https://github.com/oz-coden/Simpludify/actions/runs/52340044033) created v0.9.0 at f863e81d78129082f424b0ad58ea00db4543bbd8. The [npm workflow](https://github.com/oz-coden/Simpludify/actions/runs/52340286668) published Graphics and Tilemap 0.2.0, Animation, Character and Collision World 0.1.3, and Core and Web 0.9.0. Each new npm latest version and integrity matched its locally built SHA-512 archive digest. All 20 other versions were unchanged.

A fresh public install in the disposable Reversi consumer passed its four tests and type check, with identical production output to the candidate build. The compatibility refresh with --expect-published verified 99 stable manifests across 27 package names. Updated installation guides and compatibility data passed site:build and site:check for /Simpludify/ (110 pages, 7553 references, 129 standalone examples and 174 Playground entries).

The registry-acceptance job passed both the external package and starter suites against the public registry.
