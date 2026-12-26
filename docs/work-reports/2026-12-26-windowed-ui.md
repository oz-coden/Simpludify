# Bounded UI work and WebGL shutdown

Baseline [5724c62](https://github.com/oz-coden/Simpludify/commit/5724c62620dd65c68572c23e7ea80ca0c37448b9) on `refactor/engine-boundaries`. This follows [Canvas traversal](2026-12-26-canvas-traversal.md). No main integration SHA applies.

## Scene and renderer checkpoint

- Scene, Actor and ComponentIndex register the actual component IDs on attach, removal and rollback. Candidate snapshots contain only matching Actors, sorted by their original Scene insertion order. UpdateRoster receives the set of updating Actors. PixiRenderer reconciles the three visual types separately using the same insertion order for depth ties. Storage grows with component memberships. An invalidated group of k members may need O(k log k) sorting.
- An isolated Linux baseline run of `CHROMIUM_PATH=/tmp/chromium node scripts/benchmark-canvas-ui-browser.mjs` measured synchronous WebGL shutdown at 2,836 ms for 100 buttons and 2,684 ms for 5,000. The previous report traced the wait to explicit context loss after a burst of draws. WebGL2 now separates that final driver request from synchronous Pixi and host cleanup. The pinned Pixi adapter takes the optional extension out of its own registry during destruction and restores it immediately. No prototype, browser extension or other renderer is modified. A zero-timeout fence poll yields to the event loop. `Game.disposeAsync()` provides a completion boundary, including late Pixi initialization. The browser workload measures both times. Hardware throughput and native resource reclamation are outside this test.
- `npm test` with targeted Vitest paths passed 47 Scene, collision and ray cases and three WebGL retirement cases. The TypeScript check initially required a structural guard on the Pixi renderer union. `node_modules/.bin/tsc` passed after narrowing. Full browser, package and benchmark validation and UI changes are pending.

## UI checkpoint

[Actor and WebGL changes](https://github.com/oz-coden/Simpludify/commit/a9f15cd0c6d0ac3bc7041f62f4d10da8f20deb48) passed [18 applicable CI jobs](https://github.com/oz-coden/Simpludify/actions/runs/51913909983). Two deployment jobs were skipped. A second local run of the same Chromium workload measured 337 ms to detach the 5,000-button screen and 1,449.5 ms through the final WebGL2 release request. Context loss itself took 7.7 ms. The asynchronous interval still represents queued work.

- CanvasIndex records paint and focus order during arrangement. CanvasUI reuses order on geometry changes and can reflow only a fixed-size ancestor. CanvasLayout skips intrinsic and constrained descent where the parent allocation is already known. The 5,000-sibling fixture visited only three boxes for a local text and size edit. A complete root flow still scales with instantiated nodes.
- CanvasVirtualList provides fixed-height logical slots, overscan, row ownership, data refresh and a focus search callback for sparse or display-only data. CanvasFrames and CanvasPaint retain paint order while omitting offscreen Pixi entries on all screens. Regular semantic mirrors are retained. The virtual list also limits the number of semantic mirrors.
- Project TypeScript passed after removing an unused test import. Twelve targeted suites passed 218 tests. Local differential checks matched 900 layouts, 1,500 mutation steps, 20,000 point queries and 2,500 ray queries. The million-row model arranged seven nodes after jumping to its final page. Browser coverage of virtual Tab order, real pixels, pointer routing and release is pending, as are final measurements, public documentation and full validation.

## Index and viewport checkpoint

[Windowed layout and paint](https://github.com/oz-coden/Simpludify/commit/8beb346a9455c95020f1e3412ae3cb34f2735c8d) passed the focused local Playwright run on Chromium 158 with `CHROMIUM_PATH=/tmp/chromium`. All 16 cases passed across desktop and narrow WebGL and Canvas2D. They checked pixels, row eviction, focus across a window boundary, final row activation, teardown, retained labels, texture reuse and partial updates. [CI for this revision](https://github.com/oz-coden/Simpludify/actions/runs/51914641908) was still running at this checkpoint.

- Pack the lowest level of the input bounds index while arranging, using final coordinates after a projection. An unchanged fixed root needs only a viewport clip update on host resize. A separate virtual list elsewhere does not disable local Flex work. The list can jump with `scrollToRow`. Disposal releases row factories and keyboard search callbacks.
- [Traversal measurements](../../scripts/benchmark-windowed-ui.mjs) compare ordinary scrolling with explicit virtualization. [Canvas browser timings](../../scripts/benchmark-canvas-ui-browser.mjs) distinguish immediate cleanup and final context loss. English and Japanese API, architecture, roadmap, scrolling and Canvas documents include the new contracts and executable examples.
- The focused unit run passed 219 cases across 12 files. Project and Core-only TypeScript passed, as did `npm run check` with 86 Core modules, 39 Web modules and 12 pre-existing informational messages. The first lint pass on the packed leaves flagged an assignment expression. Splitting that statement resolved it. Two focused suites passed all 16 cases after adding the row jump helper. The differential checks matched again after the leaf packing changes. Final suite, benchmark and CI results follow in the completed report.

## Measurements before the final mask cleanup

The [bounds and viewport revision](https://github.com/oz-coden/Simpludify/commit/a77d5465df623613971be9e2e6f955686cb0bc49) was compared with `5724c62` on Linux, Node 24.24.0. No local tests or builds ran alongside measurements. These are synthetic workloads, with no general frame rate or hardware GPU claim.

### Core

Run [benchmark-windowed-ui.mjs](../../scripts/benchmark-windowed-ui.mjs) from each clean checkout after installing dependencies, using the candidate script path for both. Three alternating pairs of fresh Node processes ran 10 warmups and 100 measured iterations each. Values below are medians of the three run medians. Every iteration checks the hit result.

| Workload                                                                              | Baseline    | Bounds revision |
| ------------------------------------------------------------------------------------- | ----------- | --------------- |
| Edit text inside a fixed 140 × 60 panel next to 5,000 siblings, then lay out and pick | 8.794 ms    | 0.040 ms        |
| Boxes arranged per edit                                                               | 5,004       | 3               |
| Index visits per edit                                                                 | 10,724      | 32              |
| Ordinary 5,000-row list, layout index visits plus extra visits on first pick          | 0 + 10,718  | 5,717 + 0       |
| Ordinary list, alternating jumps between the first and last pages                     | 1.755 ms    | 1.902 ms        |
| Virtual list, 5,000 rows, same jumps                                                  | unavailable | 0.101 ms        |
| Virtual list, 1,000,000 rows, same jumps                                              | unavailable | 0.104 ms        |

The test viewport shows five 20-unit rows. Both virtual data sizes arranged seven nodes at each end (list, five rows and one neighbor) with eight index visits. At intermediate positions overscan can extend on both sides. An ordinary jump still projects all 5,001 nodes and visits 5,717 index entries. The single initial construction sample per run on the ordinary list rose from 58.4 to 114.2 ms, while the first hit fell from 5.66 to 0.22 ms. These samples followed very different amounts of full-tree work in the preceding edit loop. The extended script now repeats fresh construction and measures time through first pick, with the results below.

- `node scripts/benchmark-traversal.mjs` recorded 9,998 → 0 unrelated Actor lookups on the first ray. Warm casts already skipped those Actors. A first point query visited 33 candidates or groups both times, with 10,717 → 0 extra maintenance visits. Disabling nearly every overlapping button still costs a batch refit of 5,716 visits.
- `node --expose-gc scripts/benchmark-canvas-ui.mjs` recorded a full root gap change at 4.92 → 1.94 ms p50 for 5,000 buttons. The first seven-event input sequence fell from 10.11 to 0.092 ms. Root geometry changes still arrange the mounted tree and refit its bounds. The candidate performed 634,476 index visits across the initial layout and 110 root updates. The previous lazy index paid 10,717 visits once, at input. The change favors predictable input cost and shifts maintenance into layout.
- Local checks passed `npm ci --offline --no-audit --no-fund`, `npm run check`, `npm test -- --maxWorkers=2` (969 tests in 77 files), `npm run build -- --target web`, `npm run test:build` (1440 × 900 and 390 × 844), `npm run site:build -- --base /Simpludify/` and `npm run site:check` (104 pages, 6,684 references, 113 typechecked examples). [The previous UI checkpoint CI](https://github.com/oz-coden/Simpludify/actions/runs/51914641908) completed with 18 successful jobs and two skipped deployment jobs.

### Web

`CHROMIUM_PATH=/tmp/chromium node scripts/benchmark-canvas-ui-browser.mjs` ran Chromium 158.0.8127.0 at 1000 × 700, DPR 1, with SwiftShader WebGL and forced Canvas2D. This fixture wraps 5,000 regular buttons and a dynamic label. Edit, resize and draw are p50 over 20 samples. Mount, first gesture and shutdown are individual observations. All times are milliseconds.

| Operation               | WebGL baseline | WebGL bounds | Canvas2D baseline | Canvas2D bounds |
| ----------------------- | -------------- | ------------ | ----------------- | --------------- |
| Initial presentation    | 663.8          | 254.9        | 740.2             | 283.5           |
| Label edit and sync     | 20.75          | 17.20        | 17.65             | 13.85           |
| Resize and sync         | 19.50          | 14.15        | 16.05             | 13.13           |
| Draw submission         | 4.00           | 3.30         | 8.35              | 7.20            |
| First synthetic gesture | 16.3           | 15.8         | 18.0              | 15.9            |
| Synchronous disposal    | 2,684.4        | 186.5        | 252.8             | 156.1           |
| Through release request | 2,684.4        | 2,515.1      | 252.8             | 156.2           |

Both renderers retained 5,000 semantic buttons with 303 visible nodes. Cached text measurements fell from 5,001 to 301. Full synchronizations still visit the regular mounted tree. Synthetic input includes browser event routing and pending browser layout. No additional layout or synchronization occurred on idle frames. On WebGL the explicit context-loss call took 2,189.2 → 8.2 ms. Waiting for queued draws still takes time, and total elapsed time can rise (10 buttons took 1,081 → 3,534 ms). The WebGL2 fence polls with zero timeout and a 10-second deadline, subject to timer scheduling. Missing support or a timeout can still lead to a blocking release. `disposeAsync()` waits for the request, with no guarantee of native memory reclamation. This integration depends on the pinned Pixi registry and should be retested on upgrades.

### Scene mask checkpoint

The browser probe also revealed that a WebGL round trip left two empty slots in each of the Graphics and GraphicsContext registries. Both revisions went from 1 to 61 slots over 30 round trips while the live count returned to 1. The existing test checked only live graphics. The new assertion failed on desktop WebGL with 23 slots for 2 live objects after 21 Scene changes. Explicitly detaching the viewport clip and releasing its two owned entries via the same helper as the world mask and virtual controls fixed that test. The benchmark now checks both registries after every round trip. Full verification of this cleanup follows below.

[CI for the bounds revision](https://github.com/oz-coden/Simpludify/actions/runs/51915464124) passed all 18 applicable jobs. The deployment jobs were skipped.

## Verification of the [mask cleanup](https://github.com/oz-coden/Simpludify/commit/544f9b734f7bc3a5d40017e822095b6ac81c0026)

### Fresh lists

Run `node --expose-gc /path/to/candidate/scripts/benchmark-windowed-ui.mjs` in both checkouts. Each of three alternating pairs used 5 warmups and 20 new lists per configuration, collecting garbage before each construction outside the timed section. The table reports the median of each process's p50 in milliseconds. The combined column uses paired measurements. Separate medians need not add to the combined result. The jump column uses the original 10 warmups and 100 samples.

| List                    | Mount | First pick | Through first pick | Jump  |
| ----------------------- | ----- | ---------- | ------------------ | ----- |
| Baseline ordinary 5,000 | 55.52 | 6.786      | 61.78              | 0.712 |
| Ordinary 5,000          | 60.20 | 0.085      | 60.29              | 1.369 |
| Virtual 5,000           | 0.485 | 0.063      | 0.549              | 0.111 |
| Virtual 1,000,000       | 0.522 | 0.066      | 0.589              | 0.118 |

With comparable warmup the ordinary list spends more time at creation and less on first pick, with a similar combined median. The ordinary jump still has linear cost. Its per-process medians ranged from 0.475 to 1.379 ms on the baseline and 0.569 to 2.014 ms on the candidate. Fixed-panel edits took 7.457 → 0.021 ms with the same 5,004 → 3 arrangement counts as before. Timing varies across runs. The traversal counts explain which paths scale with the visible window.

### Browser and lifetime

The same full browser benchmark passed all 30 round trips on each renderer. Every trip returned both Graphics registries to exactly one live entry and one slot on WebGL, zero on Canvas2D. Text, texture and semantic UI ownership returned to baseline. The 5,000-button WebGL run measured 613.6 ms for initial presentation, 171.9 ms for immediate disposal and 2,500.4 ms through explicit loss (13.7 ms in the loss call). Canvas2D measured 192.3, 165.9 and 165.9 ms respectively. Its edit and resize medians rose to 19.15 and 18.08 ms. The WebGL first gesture took 132.3 ms, even though index maintenance had fallen to zero. This outlier prompted a separate check.

Three extra alternating pairs of isolated 5,000-button browser runs timed calls to `CanvasUI.pick` and `getBoundingClientRect` inside each synthetic gesture. The instrumented harness ran just this size in fresh pages for each backend. The numbers below are medians across the three processes in milliseconds and include wrapper overhead.

| Measurement                          | WebGL baseline | WebGL final | Canvas2D baseline | Canvas2D final |
| ------------------------------------ | -------------- | ----------- | ----------------- | -------------- |
| Initial presentation                 | 751.0          | 687.1       | 919.2             | 544.6          |
| First gesture after edits and resize | 33.7           | 21.0        | 31.4              | 14.0           |
| Geometry reads within that gesture   | 19.8           | 15.1        | 20.5              | 9.7            |
| UI picks within that gesture         | 6.2            | 0.6         | 3.7               | 0.4            |
| Warm gesture                         | 0.35           | 0.40        | 0.30              | 0.30           |
| Synchronous disposal                 | 1,111.7        | 151.3       | 260.3             | 143.4          |
| Through release request              | 1,111.7        | 952.5       | 260.3             | 143.8          |

The spike did not recur. Its cause is unresolved. In the three final WebGL runs the first gesture took 14.2–21.5 ms, of which geometry reads occupied 8.8–16.3 ms. Screen conversion still needs the host's current bounds after reflow or a CSS transform. The timing of the first input after DOM writes and the cost of queued software draws remain variable. All runs removed the 10,721 extra index visits on that first browser gesture. Only the instrumented runs above isolate these phases. The committed scripts provide the regular workload and counters.

### Validation and integration

- The local static site smoke test (`npm run test:site`) passed on the bounds build for 89 pages and 15 examples at each of 1440 × 900 and 390 × 844. Startup failure and forced Canvas2D fallbacks passed. The independent local differential harness matched the baseline snapshots for 900 nested layouts and 1,500 mutation steps. The final Core matched exhaustive results for 20,000 clipped point queries, 1,250 nearest rays and 1,250 ordered casts. These supplementary probes were local. Regression tests for update membership, ray candidates, traversal, row lifetime, focus, pointer input, renderer ownership and WebGL release are in the repository.
- After mask cleanup, `CHROMIUM_PATH=/tmp/chromium npm run test:browser -- tests/browser/canvas-ui.spec.ts` with the filters `virtual rows|culls fully|patches a single|scroll-screen caching` and `destroys private Pixi` passed 16 and 4 cases respectively across desktop and narrow WebGL and Canvas2D. The [bounds CI](https://github.com/oz-coden/Simpludify/actions/runs/51915464124) ran 969 unit, 518 browser and 66 external game consumer tests. Linux and Windows package and starter jobs passed along with the root and project-base site checks.
- The [mask revision CI](https://github.com/oz-coden/Simpludify/actions/runs/51916053880) and local `npm run check` flagged table padding in this report. Repeated formatting alternated the right-aligned header spacing. These tables now use default alignment. Formatting and the subsequent read-only check passed. The local rerun passed `npm run check`, all 969 unit tests in 77 files, the Web build and both production smoke viewports. No new runtime dependencies were introduced. [Branch CI](https://github.com/oz-coden/Simpludify/actions/workflows/ci.yml?query=branch%3Arefactor%2Fengine-boundaries) covers the report correction and the same engine code.

For large fixed-height lists, use the [virtual list contract](../en/specs/canvas-ui.md#virtual-lists) and persist values outside evicted rows. Only mounted rows have DOM mirrors. Supply `nextFocusableRow` for sparse or display-only data because the default search can examine every logical row. Variable-height forms and screens requiring all semantic rows should use ordinary scrolling. Structural changes, changes above a fixed layout boundary, and moving a regular scrolling subtree can still require work proportional to the instantiated UI. An isolated fixed-size panel limits local geometry work. A virtual window change may still reflow other mounted panels. Main integration, deployment and release are outside this branch report.

### Browser input verification

[The report correction](https://github.com/oz-coden/Simpludify/commit/fda291750d7e790d50b9a6788e2a4c0d22e39ce6) passed the quality check and 16 other jobs. One of 518 browser cases failed in [desktop shard 3](https://github.com/oz-coden/Simpludify/actions/runs/51916810327/job/160514611183). The recorded Prism Raid trace shows that both touch buttons were still pressed when the test stepped the engine after sending CDP `touchCancel`. The result retained Move and Sprint and advanced by 4.4 units. Both `aria-pressed` flags changed to false in the following DOM snapshot. A separate local probe of 60 touch pairs saw no stuck input after both pointer cancellations.

The six browser fixtures sending touch cancellation now share [cancelTouches](../../tests/helpers/touch.ts). It observes distinct DOM touch pointer cancellations in the page before control returns to the test. The barrier is independent of game state. The movement test still samples one simulation step and now also asserts both axes and both pressed flags. No simulation step, delay, retry or input correction is added by the helper.

Local external package validation initially used offline-only mode, which blocked the fixture's own loopback registry. The same tarballs passed `npm run test:packages -- --packed` with the local registry available, including Core-only Node, transitive Core resolution, public type checks, development and production Web consumers and disposal.

TypeScript and all 18 local cases passed on desktop and narrow Chromium with `CHROMIUM_PATH=/tmp/chromium npm run test:browser` filtered to the six affected specs and `--grep 'real Shift|real touch and keyboard|real simultaneous touch|CDP simultaneous touches|real crossing touch|CDP touch transfers'`. The [branch workflow](https://github.com/oz-coden/Simpludify/actions/workflows/ci.yml?query=branch%3Arefactor%2Fengine-boundaries) reruns the full suite with these test-only changes. The measured runtime and packages remain at `544f9b7`.
