# Canvas presentation and pointer ownership

Baseline [7c88aff](https://github.com/oz-coden/Simpludify/commit/7c88aff609d49dda16b0ddf983725d568a49a5fb) on `refactor/engine-boundaries`, following the [engine review](2026-12-26-engine-boundaries.md). Integration SHA is not applicable to this work branch.

## Review and design

- The old router could leave a hold and capture active after a failing final move. A move that cancelled itself could leave the ID suppressed after physical release. Reentrant callbacks could finish a replacement capture, send an old hover move into a new world, or activate a retained outgoing button. Key delivery accepted unrelated nodes, and a failed attachment could disconnect valid input. Seven new tests in [pointer-routing.test.ts](../../tests/unit/pointer-routing.test.ts) failed on the baseline while its 14 existing tests passed.
- [PointerRouting](../../packages/core/src/interaction/pointer-routing.ts) now uses one map of captures. A tagged receiver in [pointer-gesture](../../packages/core/src/interaction/pointer-gesture.ts) represents a world, Canvas, virtual or scroll target. Locks are derived from live captures. Both completion and cancellation detach the same subscriptions and release the exact press token. [ScrollPath and ScrollDrag](../../packages/core/src/interaction/pointer-scroll.ts) own drag arbitration, bar geometry and momentum. PointerPresses and PointerHover track their own contributions. ScenePointer owns the event channel. The original hit supplies the scroll path without a duplicate tree search.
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
