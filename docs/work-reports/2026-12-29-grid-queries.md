# Grid queries

Baseline main e7f8e33d3a7fc2d8715bba5cb43ae7d370cc6b0d. Branch feat/grid-queries.

The Grid implementation in packages/grid/src/grid.ts adds tryGet for optional reads and some, every and find for synchronous searches. Strict reads retain GRID_BOUNDS. The predicate adapter maps dense array indices to grid coordinates without exposing storage. Array short-circuiting preserves matches on undefined and returns the original matching value even if a predicate replaces that cell. Grid stays independent of the renderer and engine. No dependency or release changes.

Updated tests/unit/grid.test.ts, the English and Japanese API references and Grid guides, the changelog and this report index. At the first checkpoint, the targeted Grid suite passed 63 tests. Full checks and CI pending.

[First checkpoint](https://github.com/oz-coden/Simpludify/commit/419eb8d872951ad9f71b7eb595fc01193b922b7b) and [initial CI](https://github.com/oz-coden/Simpludify/actions/runs/52350849338) exposed two integration issues. A private adapter returning a callback changed TypeScript assignability for existing Grid consumers. Moving the adapter to module scope restored compatibility and a compile-time widening case guards it. The new examples needed an explicit Playground key, now queries in both languages. The first local site build failed before writing a manifest, so the following site checks could not run successfully. Local npm ci --offline and the corrected npm run check passed. Full validation repeated on the corrected source.

## Release candidate

[Corrected source](https://github.com/oz-coden/Simpludify/commit/c29dfe88f91bf4592204275bc9c6b16dce9e763b) passed all 1,071 local unit tests, the production Web build, packing 27 packages, and site build, link and browser checks at /Simpludify/ (110 pages, 7,557 references, 131 standalone snippets and 176 Playground entries). In a disposable Reversi checkout, tryGet and some reduced Board from 55 to 52 nonblank lines. Four rule tests, type checking, build and every/find checks passed. The [integration run](https://github.com/oz-coden/Simpludify/actions/runs/52351094532) hit a five-second timeout waiting for command focus in the desktop consumer. A retry uses the same build.

The release plan selects Grid 0.2.0 for the new methods, Core and Web 0.10.0 for their re-exports, and dependency updates to Tilemap 0.2.1 and Collision World 0.1.4. The other 22 package versions stay fixed. Updated package metadata, lock, starter, versioned guides and changelog. Release verification pending.

## Integration and publication

The desktop consumer retry at c29dfe8 timed out again at tests/e2e/game.spec.ts:353 waiting for command focus. The release candidate passed the same pinned Run To Exit case in three local desktop repetitions and in both GitHub runs without changes to focus handling, test conditions or Grid source. The earlier failure remains unexplained.

[Release source 4c2083a](https://github.com/oz-coden/Simpludify/commit/4c2083a749a931459e195a2a8b761a077c4fb4a2) fast-forwarded to main after [18 branch jobs](https://github.com/oz-coden/Simpludify/actions/runs/52352643772) passed. All [20 main jobs](https://github.com/oz-coden/Simpludify/actions/runs/52353899810) passed, including deployment and live-site verification. Local npm ci, check, 1,071 unit tests, Web build, pack:packages and the publication dry run passed. Five new archives were expected and 22 were identical.

[Tag creation](https://github.com/oz-coden/Simpludify/actions/runs/52355829110) verified v0.10.0 at the integration SHA. [Publication and registry acceptance](https://github.com/oz-coden/Simpludify/actions/runs/52356013338) passed all three jobs. The five latest versions matched the plan and the local SHA-512 integrity values. A fresh public npm installation passed query checks through Grid and Core in Node and through Web in Chromium. The compatibility refresh with --expect-published verified 104 stable manifests across 27 SDK names. Updated installation instructions and the compatibility snapshot. Downstream application dependencies are unchanged.
