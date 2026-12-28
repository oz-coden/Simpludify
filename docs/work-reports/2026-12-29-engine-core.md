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

## Documentation and packaging review

[PR 30](https://github.com/oz-coden/Simpludify/pull/30) · [migration checkpoint](https://github.com/oz-coden/Simpludify/commit/fb3b69ac582ae13ea9fb02fe126cee0d26a88886).

In an isolated source copy, `npm run version:patch -- grid` followed by offline npm ci, packing and packed testing produced a different integrity value only for Grid 0.2.1. All 26 other archives were identical. This simulated a version change without a code edit. Changes to public declarations can still require dependent releases.

The first migrated site passed the project-base browser smoke test. Building both baseline and migrated sites confirmed all 176 existing Playground IDs, pages and anchors matched. The follow-up adds one Core-only example per language, checks Core and Runtime ZIP dependencies, fixes the duplicated Web row in both installation guides and distinguishes optional SDK functionality from minimal Core in contracts and examples. Existing user drafts and shared source are preserved as written. Old aggregate imports require migration. Exported ZIPs reference the source versions and require those versions to be published for registry installation.

## Integration and final checks

[PR 30](https://github.com/oz-coden/Simpludify/pull/30) was squash-merged as [6ab6956c09b6ebaefbe0ed03471a384df5b13818](https://github.com/oz-coden/Simpludify/commit/6ab6956c09b6ebaefbe0ed03471a384df5b13818). Its tree matches [the tested branch](https://github.com/oz-coden/Simpludify/commit/4c5b80f68f1a833707f9cf21496a3be08ebf983f).

- [Branch CI](https://github.com/oz-coden/Simpludify/actions/runs/52364175580) passed. [PR CI](https://github.com/oz-coden/Simpludify/actions/runs/52364182363) initially timed out waiting for command focus in Run To Exit at game.spec.ts:353. The same pinned fixture (8716165ce225df39aeb4db696651d4e5557c1a60) passed three desktop repetitions locally without retries. The failed job passed on rerun unchanged. The intermittent timeout's cause remains unconfirmed.
- [Main CI](https://github.com/oz-coden/Simpludify/actions/runs/52366328279) passed all 20 jobs including Windows and Linux packaging, both documentation bases, browser shards, consumer builds and tests, Pages deployment and live checks. The deployed ci-source.txt matched the integration SHA. No npm release was made.
- Final local root-base site verification covered 110 HTML pages, 7,561 links and assets, 133 standalone examples and 178 Playground entries. Chromium ran all 178. No prior page IDs or example anchors disappeared. Checked ZIP source and dependency metadata for all 178 entries. One Core, one Runtime and one Web export passed npm install, type checking and Vite production builds using locally staged SDK archives for unpublished versions.
