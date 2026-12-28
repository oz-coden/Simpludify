# Grid queries

Baseline main e7f8e33d3a7fc2d8715bba5cb43ae7d370cc6b0d. Branch feat/grid-queries.

The Grid implementation in packages/grid/src/grid.ts adds tryGet for optional reads and some, every and find for synchronous searches. Strict reads retain GRID_BOUNDS. The predicate adapter maps dense array indices to grid coordinates without exposing storage. Array short-circuiting preserves matches on undefined and returns the original matching value even if a predicate replaces that cell. Grid stays independent of the renderer and engine. No dependency or release changes.

Updated tests/unit/grid.test.ts, the English and Japanese API references and Grid guides, the changelog and this report index. At the first checkpoint, the targeted Grid suite passed 63 tests. Full checks and CI pending.

[First checkpoint](https://github.com/oz-coden/Simpludify/commit/419eb8d872951ad9f71b7eb595fc01193b922b7b) and [initial CI](https://github.com/oz-coden/Simpludify/actions/runs/52350849338) exposed two integration issues. A private adapter returning a callback changed TypeScript assignability for existing Grid consumers. Moving the adapter to module scope restored compatibility and a compile-time widening case guards it. The new examples needed an explicit Playground key, now queries in both languages. The first local site build failed before writing a manifest, so the following site checks could not run successfully. Local npm ci --offline and the corrected npm run check passed. Full validation repeated on the corrected source.

## Release candidate

[Corrected source](https://github.com/oz-coden/Simpludify/commit/c29dfe88f91bf4592204275bc9c6b16dce9e763b) passed all 1,071 local unit tests, the production Web build, packing 27 packages, and site build, link and browser checks at /Simpludify/ (110 pages, 7,557 references, 131 standalone snippets and 176 Playground entries). In a disposable Reversi checkout, tryGet and some reduced Board from 55 to 52 nonblank lines. Four rule tests, type checking, build and every/find checks passed. The [integration run](https://github.com/oz-coden/Simpludify/actions/runs/52351094532) hit a five-second timeout waiting for command focus in the desktop consumer. A retry uses the same build.

The release plan selects Grid 0.2.0 for the new methods, Core and Web 0.10.0 for their re-exports, and dependency updates to Tilemap 0.2.1 and Collision World 0.1.4. The other 22 package versions stay fixed. Updated package metadata, lock, starter, versioned guides and changelog. Release verification pending.
