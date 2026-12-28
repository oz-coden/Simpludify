# Portable engine and independent package updates

Baseline: main at 064773d2e201dd92bb40ffe6b7d9126824953fd0. Branch: refactor/engine-core.

Core now owns synchronous execution, scene transitions, fixed steps and resource lifetimes. Runtime provides standard input, random streams, snapshots, replay and the aggregate portable API. Web continues to expose Game. Tilemaps copy structural grid sources across installations. The release planner keeps compatible lower bounds and requires selection of consumers when a range stops matching. The compatibility catalog handles historical exact dependencies and new caret ranges.

Checkpoint: the Grid patch dry run selected only Grid. The first check found import ordering and formatting issues during migration. Full validation and guide migration pending. No registry publication. Moving aggregate imports from Core to Runtime is a breaking change.

## Validation

[Initial checkpoint](https://github.com/oz-coden/Simpludify/commit/8ac29726d2013895c0a8dfc6ce0ed0f615e3aec9) · [initial CI](https://github.com/oz-coden/Simpludify/actions/runs/52362748792). The first revision had formatting failures, unmigrated documentation snippets and an incorrect package name in an npm bootstrap fixture. Restored the historical fixture and migrated the English and Japanese examples, keeping published Playground IDs.

- `npm run check`, `npm test` (1,075 tests across 88 files) and `npm run build -- --target web` passed locally.
- `npm run pack:packages` and `npm run test:packages -- --packed` passed with Chromium. Core installed only Core, Foundation, Scene and Time. Standard Runtime ran in Node. A clean Web install passed development and production browser checks.
- `npm run site:build -- --base /Simpludify/` and `npm run site:check` passed (110 HTML documents, 131 standalone examples, 176 Playground entries).
- `node scripts/publish-packages.mjs` (dry run) found 11 identical releases and 16 unpublished packages. This one-time migration changes dependency metadata. No tag or publication. CLI previews selected only Grid for a patch, blocked a Grid minor alone, and selected Grid, Tilemap, Collision World, Runtime and Web with --dependents.
- Core aggregate imports must migrate to Runtime. The smaller Core install does not shrink the full browser renderer. Historical packages retain their original dependency contracts. A compatible range permits a newer patch but an existing lockfile may retain an older one.

See the branch checks for cross-platform, browser, consumer and root-base coverage. Integration pending.
