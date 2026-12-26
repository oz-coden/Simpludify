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
