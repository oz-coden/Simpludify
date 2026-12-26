# Canvas traversal and incremental updates

Baseline [804856e](https://github.com/oz-coden/Simpludify/commit/804856e3d25f06dfcaaa7197fae3419f63188972) on `refactor/engine-boundaries`, following [Canvas presentation and pointer ownership](2026-12-26-canvas-pointer.md). No main integration SHA applies to this work branch.

## Findings and design

- A pointer sample scanned the full eligible tree, including later siblings even after finding a hit. Tab rebuilt the list of reachable controls on every step. [CanvasIndex](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/ui/canvas-index.ts) records declaration order, focus positions and post-subtree scrollbars. [CanvasBoundsIndex](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/ui/canvas-bounds-index.ts) groups eight consecutive items at each level, preserving order through overlap and unclipped overflow. Core owns the pointer index. Web owns a separate index over the later rectangles that can obscure native editors. Both keep exact clipping and eligibility checks.
- [CanvasUI](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/ui/canvas-ui.ts) lazily builds the index on the first in-viewport pick or Tab traversal after reflow. Geometry changes invalidate it. Offset-only updates visit the outermost changed subtrees and refit their ranges, including ancestor offsets. Dynamic availability and clip flags are read at query time. The index is released on disposal.
- [CanvasNode](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/ui/canvas-node.ts) and the editor and select subclasses now carry explicit mutation kinds. Editor overrides previously lost the offset-change flag. Input-only scroll commands still revoke captures. Text edits with numeric width and height leave Flex geometry unchanged. Clearing a list now detaches one snapshot before callbacks, preventing repeated sibling-array copies. Pending siblings cannot be reclaimed and children added during cleanup survive.
- [CanvasVisual](../../packages/web/src/canvas-visual.ts) batches changes. [CanvasFrames](../../packages/web/src/canvas-frame.ts) uses inherited state from the last sync and resolves the same boxes for [CanvasPaint](../../packages/web/src/canvas-paint.ts) and [CanvasMirror](../../packages/web/src/canvas-mirror.ts). Patches skip global order, cleanup and metric pruning. Full reconciliation remains available for layer, cache, editor generation and occlusion changes. Native clipping consumes ordered intersections. The renderer maintains counts without scanning every display or button for diagnostics.
- The internal owner notification contract changed. Additive diagnostics separate index construction and refitting, pointer queries, focus candidates, projected nodes and boxes delivered to both Web adapters. English and Japanese API, architecture, Canvas and scrolling docs describe the semantics. The model and browser workloads record cold gestures and index work separately.

## Checkpoint

- Project and Core-only TypeScript checks passed. Module validation reported 83 Core and 38 Web modules, with no runtime cycles.
- Focused Vitest coverage passed 185 tests across 10 files. The exhaustive paint-order oracle compared 2,640 points in 11 states. Separate 5,000-item tests cover refits, Tab order and later editor covers. An initial test incorrectly compared the child's doubly clipped height to the parent's raw fractional height. It now requires exact equality to a complete frame resolution including its signature.
- Added a browser fixture for real pixels, DOM identity, no-op commands and visits on a 104-node screen. Full local validation, browser execution, benchmarks, package consumers and CI are pending at this checkpoint.

## Bounds on the optimization

Building the index costs linear time and storage. Dense overlapping bounds and long runs of inaccessible controls can still require linear work. Root reflow still resolves Flex globally. Offscreen children of a moving scroller retain projected coordinates and mirrors. A root scroller can therefore touch every descendant. Changed native occlusion, cache visibility or ordering can require a complete Web frame. These counters measure CPU traversal and do not describe GPU cost.

## First pass

The [Canvas implementation](https://github.com/oz-coden/Simpludify/commit/4713bd17068b3b87a7742b4929294a3f9b899040) passed [all 18 applicable CI jobs](https://github.com/oz-coden/Simpludify/actions/runs/51907283896). Both deployment jobs were skipped on this branch. CI covered 946 unit tests, 514 browser cases across desktop and narrow Chromium, 66 external game checks, packaged consumers on Linux and Windows, production smoke tests and site checks at both bases.

Local Linux checks ran on Node 24.24.0, npm 11.21.3. `npm ci --no-audit --no-fund --fetch-retries=1 --fetch-timeout=20000`, `npm run check`, `npm test -- --maxWorkers=2` (946 tests across 74 files) and `npm run build -- --target web` passed. The local four-suite browser run is in progress. The 104-node fixture passed on desktop WebGL and Canvas2D with one box per edit or focus change, zero for a no-op scroll, and three for a three-node scrolling subtree. The button retained DOM identity and the measured background pixel changed.

The initial 5,000-button model comparison reduced query visits per gesture from 40,008 to 264, with 10,717 separate one-time index visits. The browser workload used 312 query visits, 59 boxes delivered in 59 partial syncs and no complete sync during 30 gestures. The first gesture after repeated resizes cost 105.6 ms on SwiftShader WebGL and 81.7 ms on Canvas2D. WebGL resize p50 rose from 54.15 ms to 64.85 ms in that run. These single-run costs prompted a closer look at the browser geometry path.

## Update roster and resize checkpoint

- [Scene](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/scene/scene.ts) used to call every updating Actor in four phases even if it had work in only one. [UpdateRoster](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/scene/update-roster.ts) now maintains insertion order per phase and captures participating Actors once per step. [Actor](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/scene/actor.ts) retains responsibility for local plans, immediate suppression and deferring additions. Only phase membership changes invalidate the roster. The structural revision still includes passive mutations for render and collision consumers. The lazy public Actor snapshot drops its reference immediately after a membership edit.
- [CanvasFrame](../../packages/web/src/canvas-frame.ts) now keys unmasked entries by their effective rectangle. A resize that leaves visible pixels unchanged can skip display and DOM writes. Masked entries retain the full clip. [CanvasButtonMirror](../../packages/web/src/canvas-button.ts) skips unchanged geometry, disabled state and busy state.
- TypeScript, Core-only type checking and module boundaries passed. An initial test class required an explicit `ComponentType` annotation. After correction, eight focused suites passed 105 cases, including mixed phases, capture during replacement, passive edits and viewport clipping. Complete local and hosted validation of this checkpoint and final measurements are pending.

## Roster verification and query checkpoint

The first local run finished with 148 passing cases in `canvas-ui`, `canvas-native`, `scroll-input` and `portable-ui` using `CHROMIUM_PATH=/tmp/chromium npm run test:browser` with the four spec paths. The production smoke check (`npm run test:build`) passed at 1440×900 and 390×844. The [roster and resize changes](https://github.com/oz-coden/Simpludify/commit/d424c197903cbfe0777b252e3842ed726e579deb) passed the same local install, check, unit (950 cases in 75 files) and Web build steps. [CI](https://github.com/oz-coden/Simpludify/actions/runs/51908064036) passed all 18 applicable jobs including 514 browser and 66 game consumer checks. Two deployment jobs were skipped.

WebGL resize p50 fell to 22.8 ms in the second pass. A separate single-sample profile wrapped browser geometry reads after repeated resize writes on a 5,000-button screen. Cumulative `getBoundingClientRect` time occupied 68.5 ms of the 100.2 ms WebGL input path and 23.7 ms of 36.5 ms on Canvas2D. Reading the current element bounds keeps transformed and repositioned hosts accurate. There is no assumption that the browser has already resolved layout. These instrumented samples use a separate fixture and are sensitive to browser scheduling.

- An adversarial layout with 4,999 disabled, overlapping buttons in front of one active button exposed a regression from 5,001 visits and 0.114 ms median per pick to 5,717 visits and 0.417 ms. CanvasIndex now batches changes to each entry's own eligibility. The next point query refits sparse paths or performs one linear refit for a large batch. Live ancestor checks avoid propagating toggles through entire subtrees.
- [World raycasts](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/game/world-raycast.ts) and [contact reconciliation](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/game/collision.ts) now share Scene-owned candidate snapshots per component type. Membership invalidation precedes attachment callbacks and destruction and covers failed attachment rollback. Current flags, geometry, filters and tie order are preserved. Unrelated Actors can be skipped on subsequent casts. A cold or invalidated type still requires a full membership scan. Queries still inspect matching candidates.
- Focused TypeScript checks and 163 tests in 10 related suites passed. An additional local differential probe (seed 724971) checked 20,000 points across 2,500 mutations against exhaustive clipped paint order and 1,250 nearest plus 1,250 ordered casts against a sorted reference over 110 Actors. No differences were observed. The committed tests cover overlap, attachment and rollback, ties, moving targets and unrelated edits.
- [Traversal workloads](../../scripts/benchmark-traversal.mjs) cover dispatch, hit testing, Tab, clearing and repeated casts. Full tests, rerunning these workloads and hosted checks for the query changes are pending at this checkpoint.

## Component membership checkpoint

The ordered query changes passed local install, check, 953 tests across 75 suites, the Web build, 32 focused browser cases and the production smoke test at both sizes. A second look at structural changes found that adding a nonvisual Component still forced Web to rediscover all Actors and rebuild depth order. Registering a Renderable could also trigger contact reconciliation without changing the contact participants.

[ComponentIndex](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/scene/component-index.ts) now owns the candidate snapshots and a change sequence for requested component types. The [renderer](../../packages/web/src/renderer.ts) tracks Renderable, TilemapLayer and GeometryTilemapLayer. CollisionWorld tracks Collider and TilemapLayer. Reading a change sequence does not allocate a candidate list. Scene still exposes its general structural revision. The update roster and ordinary live transform, material and contact reads remain separate. Actor insertion and removal check watched types on that Actor. A relevant world visual membership change can still require a complete Actor pass.

Both TypeScript checks and 91 focused tests in six suites passed. A collision fixture checks that unrelated edits skip registration while contact capture continues. The browser fixture counts lookups on a neighboring Actor during nonvisual edits. Full validation of this refinement is pending.

## Stable step and layout checkpoint

[Candidate reuse](https://github.com/oz-coden/Simpludify/commit/48406d99e54d91c14d956a242a28fa3c2d7a3dd6) and [component membership tracking](https://github.com/oz-coden/Simpludify/commit/6209d8ba45ffad874c5c9f1612a3c2be29910ef6) passed local checks, 954 tests across 75 suites, the Web build, 34 focused world-rendering cases and the production smoke check. [CI](https://github.com/oz-coden/Simpludify/actions/runs/51909569626) had one failing job out of 18 applicable jobs. The desktop WebGL Tile Trail camera check timed out. The trace showed the explorer advancing from tile 7 to tile 13 and an individual cross-process read taking 3.14 seconds. The final poll saw tile 12 before the follow threshold. [The browser test](../../tests/browser/tilemap.spec.ts) now observes the same camera threshold in the page on animation frames with a bounded ten-second wait. Other checks on physical key ownership, collision edits and scene returns remain in place.

A five-run alternating comparison found two slow cases at this checkpoint. For 5,000 Actors active in all phases, the median of step medians was 0.719 ms against 0.614 ms on the baseline. A forced Flex reflow of the 5,000-button model took 6.907 ms against 6.099 ms. Both run ranges overlapped. Two redundant passes were still present after Flex and one before simulation.

- Scene now queues Actors whose captured plan or eligibility must change at the next step. Stable Actors reuse immutable plan references. Changes during dispatch still affect eligibility at the prescribed boundary. Removed Actors leave the queue immediately.
- [Flex arrangement](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/ui/canvas-layout.ts) records each base rectangle, computes direct-child overflow and identifies the outermost offset branches. After clamping, only those branches need projection. This removes a separate full-tree bounds copy and the unconditional projection of unmoved nodes.
- Both TypeScript checks and 375 tests across 21 suites passed. Two new fixtures initially supplied an invalid undefined style and attempted to enable a disposed Actor. They now change the scroll axis and guard the test callback. A local differential run with seed 73411 matched all rectangles, offsets and ranges over 900 nested layouts and the complete callback sequence over 1,500 steps with before-step and mid-step mutations against 804856e. The earlier point and ray differential checks passed again.
- The traversal script also records stable step captures. Final suite, browser and measurement results are pending for these changes.

## Matched comparison

[040e875](https://github.com/oz-coden/Simpludify/commit/040e8754156b8d29f76b6455daf8bb44dbb6e68f) and 804856e ran in separate clean checkouts, sequentially without other local builds or tests. Linux, AMD EPYC 9V74, Node 24.24.0, npm 11.21.3. After `npm ci` in each checkout, run the same [traversal script](../../scripts/benchmark-traversal.mjs) from each repository root, using its absolute path in the new checkout for both versions. Use each checkout's own model and browser scripts. Write results outside both trees.

```sh
node "$CANDIDATE/scripts/benchmark-traversal.mjs" > "$OUT/traversal.json"
node --expose-gc scripts/benchmark-canvas-ui.mjs "$OUT/model.json"
CHROMIUM_PATH=/tmp/chromium node scripts/benchmark-canvas-ui-browser.mjs "$OUT/browser.json"
```

The first two tables show the median of five process medians per revision with alternating run order. A phase run used 120 warmups and 350 measured steps. Point and ray checks used 30 warmups and 200 samples, Tab used 30 and 150, and clearing had four fresh trees per run. The model had fixed synthetic text metrics, 1000×1000 UI units and 100 measured gestures after 10 warmups. Each gesture involved a down, five moves and an up. All eight hit checks including the press recheck remained. Counts cover entries and index groups tested during the queries. Construction, refitting and ancestor checks are separate.

| Model buttons | Visits before | Visits after | Warm gesture p50 before (ms) | Warm gesture p50 after (ms) |
| ------------: | ------------: | -----------: | ---------------------------: | --------------------------: |
|            10 |            88 |           72 |                        0.059 |                       0.048 |
|           100 |           808 |          136 |                        0.191 |                       0.027 |
|         1,000 |         8,008 |          200 |                        1.205 |                       0.028 |
|         5,000 |        40,008 |          264 |                        5.696 |                       0.021 |

| 5,000-item workload                                | Before |  After | p50 before (ms) | p50 after (ms) |
| -------------------------------------------------- | -----: | -----: | --------------: | -------------: |
| Actor calls across 1 occupied phase                | 20,000 |  5,000 |           0.239 |          0.079 |
| Actor calls across 2 occupied phases               | 20,000 | 10,000 |           0.299 |          0.168 |
| Actor calls across 4 occupied phases               | 20,000 | 20,000 |           0.604 |          0.599 |
| First button, visits per pick                      |  5,001 |     33 |           0.733 |          0.006 |
| Full overlap, front eligible, visits per pick      |  5,001 |      5 |           0.603 |          0.003 |
| Full overlap, back alone eligible, visits per pick |  5,001 |     33 |           0.111 |          0.003 |
| Tab to next reachable control                      |      — |      — |           0.542 |          0.008 |
| Clear direct children, invalidations               |  5,000 |      1 |         938.473 |         11.968 |
| Raycast, unrelated component lookups               |  9,998 |      0 |           0.388 |          0.006 |
| Full reflow, extra projection visits               |  5,001 |      0 |           6.498 |          5.304 |
| Fixed-size text, reflows per 100 edits             |    100 |      0 |           5.770 |          0.001 |

| Browser with 5,000 buttons              | WebGL before | WebGL after | Canvas2D before | Canvas2D after |
| --------------------------------------- | -----------: | ----------: | --------------: | -------------: |
| Visits per gesture                      |       40,024 |         312 |          40,024 |            312 |
| Warm synthetic gesture p50 (ms)         |           62 |         0.2 |              59 |            0.2 |
| Resize layout and sync p50 (ms)         |       69.025 |      17.025 |          51.425 |          13.55 |
| Wrapping label layout and sync p50 (ms) |        37.15 |       19.25 |           26.35 |          15.35 |
| Draw submission p50 (ms)                |          4.4 |           4 |            6.05 |           7.35 |
| Game disposal, one sample (ms)          |        407.9 |     3,426.7 |           234.4 |          202.2 |

### Interpretation

- Model query visits fell by 99.34% for the largest tree. One index build took 10,717 collection and bounds visits over the entire 110-gesture run. The median first gesture including construction took 4.811 ms. Disabling 4,999 overlapping buttons caused 5,716 separate refit visits on the next query. The ray workload still made 9,998 component lookups on 4,999 unrelated Actors on its first cast and then checked one live target on each subsequent cast. Its search still scales with the number of relevant Actors.
- A stable step recaptured 5,000 Actors before and zero after. The four-phase workload still calls every phase. Its step times overlapped (ranges of medians 0.436–0.699 ms and 0.558–0.681 ms). Only the one- and two-phase workloads show a clear reduction in dispatches.
- A forced reflow still arranges 5,001 nodes. Baseline projection visits follow from its unconditional walk and the fixture size. The new counter was zero on that unshifted layout. Ranges for full reflow overlapped (5.119–7.098 ms and 4.120–7.731 ms). At 1,000 buttons the full-reflow median went from 0.850 to 0.995 ms. Fixed-size text timing is per edit. The baseline had 211 layouts (initial, 110 forced, 100 edits), the candidate 111. A wrapping label that affects layout still triggers Flex.
- The browser table uses one additional paired run in Chromium 158.0.8127.0 at 1000×700, DPR 1, SwiftShader WebGL and forced Canvas2D. Each screen has 5,003 model nodes including the root, a wrapping label and a nested row. Per renderer, the 30 synthetic gestures included 10 warmups and 20 measured samples, with 240 hit checks and 240 deliveries. Indexing required 10,721 visits once. The first gesture after repeated resizes took 21.3 ms in WebGL and 14.4 ms in Canvas2D. There were 59 partial synchronizations covering 59 boxes in total and zero full reconciliations during these gestures. Idle calls added zero layouts and synchronizations in all eight renderer/size combinations.
- Synchronous event handling, draw submission and GPU completion are separate. These measurements cannot establish FPS, physical input latency or physical GPU throughput. The Canvas2D draw submission median increased from 6.05 to 7.35 ms. Mount and shutdown samples were variable. In the 5,000-button WebGL run, `WEBGL_lose_context.loseContext` occupied 3,118.1 ms of 3,426.7 ms of teardown, versus 52.7 ms of 407.9 ms in the baseline. Presentation cleanup alone took 276.7 ms versus 343.6 ms.
- Each renderer passed 30 transitions with 100 buttons. The checked scene, control, input and capture counts returned to zero and Pixi object counts returned to baseline. Forced-collection V8 used heap grew by about 0.48 MB in WebGL and 0.31 MB in Canvas2D. This check cannot establish leak freedom or measure all native allocations.
- A separate instrumented WebGL run read one pixel just before disposal after the same 5,000-button workload. The candidate spent 865 and 2,241 ms in the read, then 7.7 and 19.3 ms in context loss. Baseline reads took 155 and 149 ms, with 5.9 and 6.9 ms in context loss. This is consistent with queued software rendering shifting the wait to the next synchronization point. The probe was diagnostic only. No blocking read was added to the engine.

## Verification of the implementation

The [final engine revision](https://github.com/oz-coden/Simpludify/commit/040e8754156b8d29f76b6455daf8bb44dbb6e68f) passed [all 18 applicable CI jobs](https://github.com/oz-coden/Simpludify/actions/runs/51910338218). Both deployment jobs were skipped. The work remains on `refactor/engine-boundaries`.

- Local `npm ci`, `npm run check`, `npm test -- --maxWorkers=2` (956 tests in 75 suites), `npm run build -- --target web`, the differential point and ray checks and `CHROMIUM_PATH=/tmp/chromium npm run test:build` passed. The checks found 85 Core modules and 38 Web modules, verified architectural boundaries and reviewed notices for 161 locked dependencies. Twelve existing informational Biome messages remain. Local Playwright used the Chromium override because the browser download endpoint returned HTTP 403.
- CI ran the full 956 unit tests, `npm run bench`, `npm run bench:practical` and `npm run bench:response`. The full `npm run test:browser` matrix passed 514 checks (257 desktop, 257 narrow), including the [Tile Trail camera case](https://github.com/oz-coden/Simpludify/actions/runs/51910338218/job/160493918400). External Run To Exit tests passed 66 checks across four configurations. Packed SDK and independent starter validation passed on Linux and Windows. Production smoke tests covered four builds at two viewport sizes. Site validation at both `/` and `/Simpludify/` covered 104 documents, 6,675 references and 111 standalone examples per base.
- A separate local stress run of `npm run test:browser -- tests/browser/tilemap.spec.ts --grep 'actual tile trail' --repeat-each=2` completed seven of eight cases. The second desktop Canvas2D case passed movement and all three scene round trips, then exceeded the 30-second test budget during a 30.35-second screenshot. The trace showed font readiness within 21 ms. The first adjustment increased the budget only at screenshot time and gave each renderer its own screenshot path.
- The measurements cover synthetic model and Chromium workloads. No physical GPU, hardware touch, operating-system IME or other browser engine was measured. Large moving subtrees, whole-root reflows, dense overlap and frequent membership churn remain potential linear costs. The implementation maintains all offscreen controls and their accessibility state.

The [report and screenshot checkpoint](https://github.com/oz-coden/Simpludify/commit/00e8be44484c08dc46e034bc87dc93be386fc06c) failed [the formatting check](https://github.com/oz-coden/Simpludify/actions/runs/51911319276/job/160497034641) because the measurement tables were unaligned. Biome formatted this report. No engine code changed after 040e875.

A subsequent local repeat at 00e8be4 spent 24.16 seconds in one Leave field click before exhausting the shared 30-second budget. The test now reuses the demo loaded by its shared setup, avoiding a second navigation and duplicate game startup. It uses a 60-second budget for the whole journey, as in other software-rendered fixtures. The separate movement waits, six navigation actions, final screenshot, disposal and error assertions remain. See the [work branch checks](https://github.com/oz-coden/Simpludify/actions/workflows/ci.yml?query=branch%3Arefactor%2Fengine-boundaries) for the fixture rerun.
