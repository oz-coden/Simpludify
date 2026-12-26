# Shared game services and browser presentation

## Development checkpoint

Baseline: `refactor/engine-boundaries` at `a6ae9cc`. The public release remains 0.4.0. Core and Web target 0.5.0 in source to avoid changing published archives. Seven independent ES2022 packages target 0.1.0. No publication or integration into main is part of this checkpoint.

The package manifests, exact pins, starter, Core exports, SDK graph and both package guides now cover pathfinding, simulation, history, validation, persistence, network and session. Separating routing from collision policy and sessions from transport keeps game rules in consumers. Web owns display lifecycle, safe-area styling and live speed. See [contracts](../en/specs/packages.md) and [regressions](../../tests/unit/game-services.test.ts).

`npm ci` completed. Formatting checks initially flagged the expanded dependency tables. After formatting, `npm run check` passed. The focused game-services suite passed 12 tests after activating the test scene before driving a fixed clock. Full tests, distribution checks, site, consumer and browser results are pending at this checkpoint.

## Package registration and verification

The first full unit run on `9152490` exposed the 0.4.0 bootstrap assumption that only Core and Web existed. Registration now protects every name in the reviewed npm catalog and limits new reservations to the seven explicit additions. No registry changes were made. `npm run check` and `npm test -- --maxWorkers=3` then passed (83 files, 1,006 tests). The web build and site build/check with base /Simpludify/ passed (108 documents, 7,241 references, 117 standalone examples). The first packed consumer run exhausted the temporary filesystem. A separate scratch directory is being used for the retry.

## Verified source and distribution

- [SDK changes, 9152490](https://github.com/oz-coden/Simpludify/commit/9152490b7cc6d50846baf0d75e07919872bb0ffe) and [registration fix, f8f616b](https://github.com/oz-coden/Simpludify/commit/f8f616b2fd0da4e120da6cd8a28ae0ad8d67ccf9) are on the work branch. The second commit changes registration tooling, tests and reporting only.
- [CI on f8f616b](https://github.com/oz-coden/Simpludify/actions/runs/51960225175) passed all 18 applicable jobs. The six browser shards ran 259 desktop and 259 narrow tests. The separately pinned SDK consumer ran 66 tests. Production smoke tests, both documentation bases and package validation on Linux and Windows passed. Deployment jobs were skipped.
- The local `npm run test:packages` retry passed with a workspace-backed temporary directory, including external Vite development and production builds. `npm run build -- --target web` passed. Final documentation changes distinguish the released SDK from the preview and add two verified examples in both languages. The first version check after editing the README mistook the source preview for the release because the earlier label had a leading v. The release heading now supplies the numeric version directly. The subsequent `npm run check`, `npm run site:build -- --base /Simpludify/` and `npm run site:check` passed with 108 documents, 7,245 references and 121 typechecked examples. Running the four new snippets against installed archives yielded cell 2, previous cell 1, then an accepted and a stale command in each language.
- Additional local differential checks used 150 seeded directed graphs of 5–14 nodes with nonnegative integer weights, including disconnected pairs and zero weights. BFS, Dijkstra and A* agreed with all-pairs Floyd–Warshall costs on 45,792 searches. The ring agreed with an array reference on 95,000 operations over capacities 1–19. These were one-off local checks, separate from the permanent unit suite.

## Run To Exit integration

[Consumer changes, 760bee4](https://github.com/oz-coden/Run-To-Exit/commit/760bee4a97cf19de0b9d216a95e8dd8fcd2bb21b) extend the `feat/simpludify-0.4.0-landscape` baseline `c000602`. The game installs nine development archives built from 9152490 and 18 published modules with one physical entry per name. It consumes exported artifacts only. The browser uses the Web display APIs and CSS, an independent StepClock, validated local draft saves and bounded rollback. The puzzle keeps movement priority, simultaneous conflicts and device timing. Static terrain and device maps are indexed per run. Movement destinations, occupancy and due signals are grouped per step. Append-only log views avoid copying and filtering the complete trace on each step.

The initial replay assertions counted only successful steps. They now count the initial frame as well, with conflicts kept outside the timeline. The current implementation keeps 201 frames including the present one and truncates log views on rewind. Logs still grow with manual play. Local type checking, 43 unit tests, the production build and eight focused WebGL/Canvas2D browser checks passed.

On Node 24.24.0, a seeded differential run of 1,000 plans (six commands per person, up to 20 steps each) matched states, conflicts and logs across 6,764 attempts. A local single-stage microbenchmark measured only stepping with one actor waiting indefinitely for a closed door to open. After one warmup per implementation, 15 alternating runs yielded the following medians.

| Steps | Baseline (ms) | New (ms) |
| ----- | ------------: | -------: |
| 200   |          3.40 |     3.10 |
| 2,000 |         73.01 |    30.46 |

The longer case exceeds normal autoplay's 200-step stop. The measurements include different history retention and exclude rendering, input, startup and storage. They do not predict frame rates or gains for other games.

Two in-process links exercise seat assignment, stale requests, duplicate handling, invalidation of approval on edits, reconnect snapshots and a nine-step replay. A separate loopback check used two native Node WebSockets through a local relay to verify snapshot receipt, a valid edit and peer shutdown. No remote server, account authentication or online game UI was deployed. Physical phones, OS rotation policies, browser chrome and nonzero hardware insets still need device testing.

[Run To Exit CI](https://github.com/oz-coden/Run-To-Exit/actions/runs/51960917651) passed 14 browser tests in each of six projects (desktop, 320 px and 390 px with WebGL or Canvas2D), 84 total. Each job rebuilt the SDK from the pinned source, installed the game from its lockfile, typechecked, ran the unit suite and built the production site. Deployment was skipped.

A separate Chromium check used `Emulation.setSafeAreaInsetsOverride` on the production game at 844 × 390 CSS pixels. Left/right/bottom insets of 44/12/21 produced a game rectangle at x=44 of size 788 × 369. Reversing the side insets moved the rectangle to x=12 without changing its size. Clearing the insets restored 844 × 390 at x=0. This checks CSS layout under emulation and leaves physical device behavior unverified.

## Final checks and scope

A separate local desktop WebGL run passed all 14 game tests with retries disabled. The final `npm run test:site` for the updated documentation passed in Chromium at 1440 × 900 and 390 × 844 with no reported failures. This includes sample lifecycle checks, startup failure handling and Canvas fallback. The documentation-only follow-up records these results and does not alter either tested SDK archive set.

Both changes remain on work branches. There is no main integration SHA, new npm release, release tag or production deployment. The package versions in the preview are development targets.
