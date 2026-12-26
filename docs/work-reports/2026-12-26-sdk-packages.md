# Modular SDK and code-first starter

Source baseline [1cbd1be](https://github.com/oz-coden/Simpludify/commit/1cbd1befb92bc587b964a764db4e998884e0c6bf) on `refactor/engine-boundaries`. The development version is 0.4.0. This work creates no tag, npm publication or deployment.

## Structural checkpoint

Moved the headless implementation out of the Core entry into focused workspaces. The entry re-exports the portable SDK. Web composes the public entry and imports individual lower-level contracts for its host services. Scene tracks input identity without importing any device implementation. Pointer arbitration, which needs both input and UI, belongs in a separate adapter. Colliders and tile data are below the collision world. Gameplay has a dependency-free entry and an optional composition entry.

`scripts/sdk-packages.mjs` defines the dependency graph and publication allowlist. The SDK validators, build, archive, consumer, versioning and release paths use this graph. The starter uses current source and file dependencies. The development workspace has no dependency on a previously published Simpludify version.

The initial source and ES-only type checks and the module graph validator passed during restructuring. Clean installs, packaged consumers, gameplay integration, documentation, examples, full tests, browser checks and CI are pending at this checkpoint.

## Distribution and examples checkpoint

[Structural commit](https://github.com/oz-coden/Simpludify/commit/c298c4ab380716d9202a6eb3646510141e6be607) · [CI](https://github.com/oz-coden/Simpludify/actions/runs/51924024052).

Signal Run and Prism Raid share integer balances and a one-second hit deadline. A breach uses the same balance without starting or consulting the deadline. A repeated subtraction probe had left a positive residue after 30 × 1/30 or 120 × 1/120 seconds. Absolute clock samples rounded to microseconds avoid that extra step. The game owns the clock and the outcome of a hit.

Clean offline install, source check, 975 unit tests and both Web production smoke builds passed locally. The initial archive test assumed every entry had a source map. Core only re-exports external modules and emits no mappings. The corrected test checks that exact entry shape and retains map checks for executable modules. Npm also attempted registry resolution for nested local archives. Root overrides now point to the same local tarballs. Package and starter tests passed after these changes, including the deliberate missing-notice failure. The pinned Run To Exit fixture used this SDK for typechecking, 35 tests and a production build. Browser matrix and documentation validation are pending.

## Documentation and integration checkpoint

[Distribution commit](https://github.com/oz-coden/Simpludify/commit/ab3a8415d12708c81fdde4ba61bcbb80d32864c1) · [CI](https://github.com/oz-coden/Simpludify/actions/runs/51924471425).

The six browser shards, production builds, quality, Windows and Linux package validation, SDK candidate and all Run To Exit jobs passed. Both site builds stopped on links to former implementation paths. Links in historical reports now point to the corresponding files at the baseline commit. The local project-base build and check then passed for 106 pages and 115 TypeScript snippets.

The [package contract](../en/specs/packages.md) and its [Japanese edition](../ja/specs/packages.md) document all 15 entries. The guide version and dependency tables are checked by `scripts/sdk-docs.mjs`. Pages navigation shows the workspace version. The README, starter guide, roadmap, architecture, publishing steps, API and sample code distinguish the source SDK from the previous npm release. The Quick Start explicitly attaches the game to the full-height mount and binds character movement to the Game's Action controller.

`npm run create -- ../my-game` in a clean destination followed by `npm install`, `npm run check` and `npm run build -- --base /my-game/` passed. `npm run test:starter -- --packed` extracted the HTML and TypeScript printed in both getting-started guides, bundled them against the installed candidate and verified on-screen output and keyboard movement in Chromium at 1280 × 720 and 390 × 844. A separate external installation of Gameplay and Animation resolved just five SDK packages, with no Web, Core, UI, runtime or PixiJS. The final CI and site checks are pending.

[Guide checkpoint](https://github.com/oz-coden/Simpludify/commit/3507ec66f08d99626f1c6f6d278966179a766ef4) · [CI](https://github.com/oz-coden/Simpludify/actions/runs/51925771850). Local checking identified Markdown formatting errors. Biome formatted the examples and tables, and the table check now tolerates column padding. `npm run check` passed, including ES-only typechecking, the dependency graph, guide checks and 161 locked dependency notices. In an isolated checkout, `npm run version:sdk -- 0.4.1` and the reverse change synchronized the guides while preserving the published 0.3.0 install example. No version was published.

## Selective installation

[Formatted guide checkpoint](https://github.com/oz-coden/Simpludify/commit/f38beddf5ca83e7b68bedc4d107e8e89f02a9de7) · [CI](https://github.com/oz-coden/Simpludify/actions/runs/51925926610). Both site bases passed in Actions, including browser checks. Local builds for `/` and `/Simpludify/` verified 106 documents, 6,927 references and 115 snippets each at that revision. A duplicate local browser run hit the 30-second setup limit in the gamepad reconnect fixture. It passed in isolation at the same limit. The duplicate local browser and site runs were stopped, with the sharded browser suite and both complete site suites covered in Actions.

The CLI now accepts `npm run create -- ../logic --packages gameplay,animation`. The dependency graph drives selection in `pack-packages.mjs`, `create-project.mjs` and `sdk-candidate.mjs`. The resulting ESM project installed and reinstalled offline, and a Node import returned the expected value. Its five packages are Gameplay, Animation, Foundation, Scene and Graphics. With no selection the CLI generates the complete Vite game. The Canvas list example imports only UI, which depends on Foundation. The package specifications cover selective installation and replay clock ownership.

A local run with all negative CLI invocations grouped in one unit test exceeded its five-second budget. The four new invalid selections are now individually reported tests, with the original timeout. Packaging and full-suite revalidation follow this checkpoint.

The revised unit suite passed all 979 tests across 78 files with `npm test -- --maxWorkers=3`.

## Final verification

[Implementation e608584](https://github.com/oz-coden/Simpludify/commit/e6085848085f607300f65c5fa6ebb0db4af729d1) · [Actions run](https://github.com/oz-coden/Simpludify/actions/runs/51926569387). All 18 validation jobs passed. The previous workflow was superseded after 17 jobs passed.

- `npm run check` and `npm test -- --maxWorkers=3` passed. The three completion probes in `scripts/check-*-completions.mjs` verified sprite names, tile and contact fields, Actions, UI styles and pointer fields.
- `npm run create -- ../my-game --json`, a clean project install, type check and subpath production build passed. The Web project includes all SDK archives. `npm run test:packages -- --packed` and `npm run test:starter -- --packed` passed on Linux, including the two Quick Start viewports, NodeNext declarations, development server, production subpath, automatic CSS and notices.
- All 14 portable entry points were separately staged with `createProject` into new directories. Each passed `npm install --offline --ignore-scripts`, exact dependency-set checks, strict ES2022-only NodeNext type checking and a Node ESM import. The Linux archives totaled 4,055 bytes for Gameplay, 88,299 bytes for Gameplay with Animation and 497,087 bytes for all SDK packages. These are npm archive sizes, excluding external dependencies. They do not measure browser transfer size or frame performance.
- A temporary export of this revision survived a version change and reversal with all 808 files byte-identical. Deliberately stale Japanese and English guide data, a starter pinned to 0.1.6 and a package cycle each failed validation.
- `npm run site:build` with `--base /` and `--base /Simpludify/`, followed by `npm run site:check`, passed for 106 HTML documents, 6,931 links and assets, and 115 standalone TypeScript snippets per base. Chromium at widths 320, 390, 768, 900 and 1366 verified the version, selected-package example, language navigation, all 15 rows and absence of page overflow. The Japanese page title was shortened after visual review.
- `tests/unit/gameplay.test.ts` verified the same one-second deadline at 30, 60 and 120 Hz. After 10,000 deadlines were started, 120 simulation steps caused no extra clock reads. Reading one deadline caused one additional read. The probe counts reads. It provides no timing comparison.
- Actions confirmed 979 unit tests and 518 browser tests (259 desktop, 259 narrow) with zero failures. Windows and Linux passed the package and starter checks. Both Pages base jobs passed the complete site smoke and live sample checks. The external Run To Exit fixture passed 35 unit tests and 66 browser tests across four jobs (11 desktop, 11 narrow, 11 compact and 33 Canvas2D). Its source is pinned for reproducibility. The isolated build uses the current candidate SDK. The fixture's published SDK version does not drive regular CI.
- The final documentation pass shortened the Japanese heading, verified that it fits one line at 390 pixels, and reconfirmed both package tables at five widths. The verification record and heading are the only changes after the tested implementation.

## Scope and release state

The package versions are synchronized at 0.4.0 for development. The Web entry installs the entire SDK and PixiJS. Narrower installations use specific modules. Application rules, clocks, persistence and externally authored artwork remain application responsibilities. Published 0.3.0 installation instructions refer to the older Core and Web release. There is no compatibility layer for previous internal paths.

The changes are on `refactor/engine-boundaries`. There is no main integration SHA, public Pages deployment, tag, registry publication or published-package acceptance result for this revision. The new package names require registry setup before release. Browser coverage uses Chromium, including simulated narrow viewports. Physical mobile devices and other browser engines were outside this verification.
