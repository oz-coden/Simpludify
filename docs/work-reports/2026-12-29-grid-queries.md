# Grid queries

Baseline main e7f8e33d3a7fc2d8715bba5cb43ae7d370cc6b0d. Branch feat/grid-queries.

The Grid implementation in packages/grid/src/grid.ts adds tryGet for optional reads and some, every and find for synchronous searches. Strict reads retain GRID_BOUNDS. The predicate adapter maps dense array indices to grid coordinates without exposing storage. Array short-circuiting preserves matches on undefined and returns the original matching value even if a predicate replaces that cell. Grid stays independent of the renderer and engine. No dependency or release changes.

Updated tests/unit/grid.test.ts, the English and Japanese API references and Grid guides, the changelog and this report index. At the first checkpoint, the targeted Grid suite passed 63 tests. Full checks and CI pending.
