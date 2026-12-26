# Canvas traversal and incremental updates

Baseline [804856e](https://github.com/oz-coden/Simpludify/commit/804856e3d25f06dfcaaa7197fae3419f63188972) on `refactor/engine-boundaries`, following [Canvas presentation and pointer ownership](2026-12-26-canvas-pointer.md). No main integration SHA applies to this work branch.

## Findings and design

- A pointer sample scanned the full eligible tree, including later siblings even after finding a hit. Tab rebuilt the list of reachable controls on every step. [CanvasIndex](../../packages/core/src/ui/canvas-index.ts) records declaration order, focus positions and post-subtree scrollbars. [CanvasBoundsIndex](../../packages/core/src/ui/canvas-bounds-index.ts) groups eight consecutive items at each level, preserving order through overlap and unclipped overflow. Core owns the pointer index. Web owns a separate index over the later rectangles that can obscure native editors. Both keep exact clipping and eligibility checks.
- [CanvasUI](../../packages/core/src/ui/canvas-ui.ts) lazily builds the index on the first in-viewport pick or Tab traversal after reflow. Geometry changes invalidate it. Offset-only updates visit the outermost changed subtrees and refit their ranges, including ancestor offsets. Dynamic availability and clip flags are read at query time. The index is released on disposal.
- [CanvasNode](../../packages/core/src/ui/canvas-node.ts) and the editor and select subclasses now carry explicit mutation kinds. Editor overrides previously lost the offset-change flag. Input-only scroll commands still revoke captures. Text edits with numeric width and height leave Flex geometry unchanged. Clearing a list now detaches one snapshot before callbacks, preventing repeated sibling-array copies. Pending siblings cannot be reclaimed and children added during cleanup survive.
- [CanvasVisual](../../packages/web/src/canvas-visual.ts) batches changes. [CanvasFrames](../../packages/web/src/canvas-frame.ts) uses inherited state from the last sync and resolves the same boxes for [CanvasPaint](../../packages/web/src/canvas-paint.ts) and [CanvasMirror](../../packages/web/src/canvas-mirror.ts). Patches skip global order, cleanup and metric pruning. Full reconciliation remains available for layer, cache, editor generation and occlusion changes. Native clipping consumes ordered intersections. The renderer maintains counts without scanning every display or button for diagnostics.
- The internal owner notification contract changed. Additive diagnostics separate index construction and refitting, pointer queries, focus candidates, projected nodes and boxes delivered to both Web adapters. English and Japanese API, architecture, Canvas and scrolling docs describe the semantics. The model and browser workloads record cold gestures and index work separately.

## Checkpoint

- Project and Core-only TypeScript checks passed. Module validation reported 83 Core and 38 Web modules, with no runtime cycles.
- Focused Vitest coverage passed 185 tests across 10 files. The exhaustive paint-order oracle compared 2,640 points in 11 states. Separate 5,000-item tests cover refits, Tab order and later editor covers. An initial test incorrectly compared the child's doubly clipped height to the parent's raw fractional height. It now requires exact equality to a complete frame resolution including its signature.
- Added a browser fixture for real pixels, DOM identity, no-op commands and visits on a 104-node screen. Full local validation, browser execution, benchmarks, package consumers and CI are pending at this checkpoint.

## Bounds on the optimization

Building the index costs linear time and storage. Dense overlapping bounds and long runs of inaccessible controls can still require linear work. Root reflow still resolves Flex globally. Offscreen children of a moving scroller retain projected coordinates and mirrors. A root scroller can therefore touch every descendant. Changed native occlusion, cache visibility or ordering can require a complete Web frame. These counters measure CPU traversal and do not describe GPU cost.
