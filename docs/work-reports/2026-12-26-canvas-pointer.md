# Canvas presentation and pointer ownership

Baseline [7c88aff](https://github.com/oz-coden/Simpludify/commit/7c88aff609d49dda16b0ddf983725d568a49a5fb) on `refactor/engine-boundaries`, following the [engine review](2026-12-26-engine-boundaries.md). Integration SHA is not applicable to this work branch.

## Review and design

- The old router could leave a hold and capture active after a failing final move. A move that cancelled itself could leave the ID suppressed after physical release. Reentrant callbacks could finish a replacement capture, send an old hover move into a new world, or activate a retained outgoing button. Key delivery accepted unrelated nodes, and a failed attachment could disconnect valid input. Seven new tests in [pointer-routing.test.ts](../../tests/unit/pointer-routing.test.ts) failed on the baseline while its 14 existing tests passed.
- [PointerRouting](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/interaction/pointer-routing.ts) now uses one map of captures. A tagged receiver in [pointer-gesture](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/interaction/pointer-gesture.ts) represents a world, Canvas, virtual or scroll target. Locks are derived from live captures. Both completion and cancellation detach the same subscriptions and release the exact press token. [ScrollPath and ScrollDrag](https://github.com/oz-coden/Simpludify/blob/1cbd1befb92bc587b964a764db4e998884e0c6bf/packages/core/src/interaction/pointer-scroll.ts) own drag arbitration, bar geometry and momentum. PointerPresses and PointerHover track their own contributions. ScenePointer owns the event channel. The original hit supplies the scroll path without a duplicate tree search.
- [CanvasVisual](../../packages/web/src/canvas-visual.ts) coordinates measurement, invalidation, synchronization and disposal. [CanvasFrame](../../packages/web/src/canvas-frame.ts) derives shared presentation order, geometry and occlusion from a single walk. CanvasTextMeasure owns the measurement cache. [CanvasPaint](../../packages/web/src/canvas-paint.ts) owns Pixi objects, GPU cleanup and cache leases. [CanvasMirror](../../packages/web/src/canvas-mirror.ts) owns DOM order and focus. CanvasButtonMirror and native editors own their event listeners. Window events previously reached staged UIs. Fully covering an editor disabled it until its own revision changed. The mirror now listens only after mount and computes availability even when only a cover moves.
- Module validation and tests enforce import direction. The Canvas benchmark imports pointer events from the package entry point. Renderer probes follow the paint adapter. English and Japanese architecture and Canvas contracts describe the new ownership rules.

## API and tradeoffs

Use `PointerRouting.reset()` for reuse. `dispose()` rejects later attachment. Key presses require an available interactive node in the attached UI with automatic pointer events. Public pointer types and event tokens remain available through the package root. No new dependencies. Lock checks scan simultaneous captures instead of maintaining three secondary maps. Native clipping reuses an ordered cover array but still considers later covers for each editor. The frame retains node references for synchronous consumption only.

## Checkpoint

- TypeScript project and Core-only checks passed. The module validator found 81 Core and 38 Web modules and no runtime cycles.
- Focused Vitest run across nine suites passed 150 tests, including the seven baseline failures, identity and disposal checks, headless Canvas frames and import boundaries.
- Full checks, production builds, browser fixtures, package consumers, benchmarks and hosted CI were pending at this checkpoint. No integration or publication was performed.

## First validation pass

[Implementation 36eca1a](https://github.com/oz-coden/Simpludify/commit/36eca1a286016ee87180796219abf5c4aadaa986) added 2,000 package lines and removed 1,520 across 18 files. The two coordinators changed from 812 to 476 lines (PointerRouting) and from 856 to 102 (CanvasVisual). The net increase covers separate types, lifetime management, dispatch guards and independent adapters.

- Linux, Node 24.24.0, npm 11.21.3. `npm ci --no-audit --no-fund --fetch-retries=1 --fetch-timeout=20000` installed 113 packages. `npm test -- --maxWorkers=2` passed 938 tests in 73 files. `npm run build -- --target web` and `npm run test:build` passed. The production smoke test covered 1440×900 and 390×844 under `/Simpludify/`.
- Chromium 158 via `CHROMIUM_PATH` ran 24 focused `npm run test:browser` cases in canvas-native.spec.ts, all passing. Six cases covered mounting, window blur, labels, removal, overlap and host collapse across two widths and WebGL/Canvas2D. Copying just the new tests onto a clean archive of the baseline confirmed both failures in desktop WebGL. The old editor stayed disabled after uncovering and window blur cleared the staged UI's logical focus.
- A local deterministic 50,000-operation input probe (seed 1234567) mixed six pointer IDs, Enter, Space, enable/disable, releases and reattachment across three retained Scenes. Every step matched independent sets of held pointers and keys. The three controls emitted 4,762, 4,748 and 4,402 alternating hold edges. Terminal disposal left zero holds, hovers, captures, suppressed IDs or routing subscriptions. This probe was supplementary to the committed regression tests.
- `npm run check` and the [first CI quality job](https://github.com/oz-coden/Simpludify/actions/runs/51902738014/job/160469747680) rejected type import ordering in virtual-control.ts and virtual-input.ts. The two imports were sorted. Local `npm run check` then passed, with 12 informational diagnostics and 161 locked dependency notices verified. The remaining jobs of this superseded run are not counted. Full CI and dedicated Canvas workloads are pending on the corrected branch.

## Verification of the corrected implementation

[6d5c0b6](https://github.com/oz-coden/Simpludify/commit/6d5c0b68e64321faaa5b09933376f3b7dc59c812) contains the two type-import moves and the checkpoint above. [Changes since the engine review](https://github.com/oz-coden/Simpludify/compare/7c88aff609d49dda16b0ddf983725d568a49a5fb...6d5c0b68e64321faaa5b09933376f3b7dc59c812).

### Canvas workloads

Ran `node --expose-gc scripts/benchmark-canvas-ui.mjs <output>` three times on each revision with the same dependencies and no concurrent local builds or tests. The first pair ran the candidate before the baseline. The next two pairs alternated order. Each run used ten warmups and 100 recorded samples. Times below are the median of the three per-run medians for a down, five moves and up in the headless model. The fixture clicks one button in a wrapping row and counts the emitted click separately from the seven input samples.

| Buttons | Node visits before | Node visits after | Before (ms) | After (ms) |
| ------- | ------------------ | ----------------- | ----------- | ---------- |
| 10      | 99                 | 88                | 0.058       | 0.050      |
| 100     | 909                | 808               | 0.158       | 0.141      |
| 1,000   | 9,009              | 8,008             | 1.098       | 0.893      |
| 5,000   | 45,009             | 40,008            | 5.676       | 5.057      |

Reusing the initial hit reduced the number of tree searches from nine to eight in every case. Timing ranges overlap for several sizes. These results do not establish a general speedup. The Node workload also exercised depths 16, 32 and 64 and 100 Scene disposal cycles per run.

`CHROMIUM_PATH=/tmp/chromium node scripts/benchmark-canvas-ui-browser.mjs <output>` passed all eight renderer/size combinations on the candidate. Idle updates added zero layouts and zero synchronizations. Each gesture made eight hit tests. WebGL and Canvas2D each completed 30 round trips with 100 buttons. Each removal restored the tracked Pixi counters to their baseline and left zero presentations, mirrors and pointer captures. Terminal input source counts were zero.

V8 used heap after forced collection increased by about 0.3 MB over each 30-cycle browser probe. A separate local probe tracked weak references during 100 more round trips on each renderer. Each UI contained 100 buttons, a focused text input and a select. The probe sampled the UI, a button model, the two editor models, visual, paint adapter, mirror, measurement cache, DOM root and three DOM controls. No sampled object remained reachable after forced collection every 25 cycles. The first probe setup used the wrong select argument shape and was corrected before recording. This checks selected JavaScript objects and renderer counters. It does not measure total GPU or native memory.

### Hosted validation and test correction

[The second workflow](https://github.com/oz-coden/Simpludify/actions/runs/51903053300) passed the quality job (938 tests), four production examples, both site bases, package and starter checks on Linux/Windows and the 66 Run To Exit checks. One [desktop WebGL test](https://github.com/oz-coden/Simpludify/actions/runs/51903053300/job/160470881743) timed out on an asynchronous state read. The Playwright trace shows focus was already on Entry 12. The first evaluation returned the expected scroll offset 350 after 8.736 seconds, beyond the 5-second polling deadline. The trace does not isolate the cause of the delay. Four local repeats passed with the original assertion.

[The portable sample fixture](../../tests/browser/portable-ui.spec.ts) now keeps its original module binding and samples logical focus, scroll offset and row bounds within the last manually driven frame. It separately checks native focus and compares the resize layout count against its immediate baseline. No timeout was raised. The type check passed. A new full run and local browser verification remain pending at this checkpoint.

## Final verification

The second run finished with 509 of 510 browser tests passing. The only failure was the state-read timeout above. [16ba366](https://github.com/oz-coden/Simpludify/commit/16ba3662f09319e5cf437069174d4361c9f0d87c) changed the portable UI fixture and this report only. Local `npm run test:browser -- tests/browser/portable-ui.spec.ts` passed all eight desktop/narrow WebGL and Canvas2D cases with Chromium 158. `npm run check` and `git diff --check` passed.

[CI on 16ba366](https://github.com/oz-coden/Simpludify/actions/runs/51903817085) passed all 18 applicable jobs. Deployment and published-site verification were skipped on this branch. CI used Playwright's pinned Chromium 156. The following counts come from its logs and exclude local reruns.

- `npm ci`, `npm run check`, `npm test` (938 tests across 73 files), `npm run bench`, `npm run bench:practical` and `npm run bench:response` passed.
- `npm run test:browser` passed all 510 cases across six shards, 255 each for desktop and narrow viewports. [The formerly failing WebGL case](https://github.com/oz-coden/Simpludify/actions/runs/51903817085/job/160473204633) passed with the additional geometry and logical focus assertions.
- `npm run test:build`, `npm run test:build:game` and production smoke checks for Canvas UI and Tween passed at both viewport sizes under `/Simpludify/`.
- Packed SDK and independent starter checks passed on Linux and Windows. The external Run To Exit consumer passed 66 cases across compact, Canvas2D, narrow and desktop runs with the existing consumer migration fixture.
- `npm run site:build`, `npm run site:check` and `npm run test:site` passed for `/` and `/Simpludify/`. Each base covered 104 HTML documents, 6,675 links or assets and 111 standalone examples.

The checked scope covers Chromium, simulated input and software rendering. Physical touch devices, OS-level IME interaction, other browser engines and hardware GPU measurements were outside this pass. Large lists still use full-tree hit tests and layout. No new package or main integration was performed. Integration SHA remains inapplicable.
