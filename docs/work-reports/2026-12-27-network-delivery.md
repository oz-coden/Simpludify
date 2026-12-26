# Network delivery and snapshot ownership

Baseline 57bb5fc on refactor/engine-boundaries, main 398eb3d. This source candidate targets Network 0.1.2 with Core and Web 0.5.2 due to exact dependency pins. The registry guides retain published 0.5.1 installation commands.

## Delivery contract

In packages/network/src/index.ts, a throwing receive listener previously skipped later listeners and cleared already queued replies. The endpoint now drains the FIFO before reporting synchronous errors. A single failure retains its identity and multiple failures use AggregateError in delivery order. Closing still cancels delivery. A registration number bounds each ordered Map iteration without a listener-array copy. An old unsubscribe handle cannot remove a later registration of the same function. Large reply chains compact consumed slots. English and Japanese package specifications document these rules.

Two new game-services tests failed on the baseline. After the fix, 37 targeted tests passed across game-services and sdk-compatibility. Biome initially flagged an inline assignment in the error collector. The collector now uses a separate statement.

## State ownership

The [Run To Exit consumer](https://github.com/oz-coden/Run-To-Exit/commit/c3b43b9daee019be2404f7efc2b52a707f00ad06) splits its simulation and edits only touched records. SnapshotHistory retains committed values, CommandSession owns authoritative revisions and each application defines valid changes. The game's internal DraftList relies on immutable nested values and stable array slots. A general SDK contract would also need rules for insertion, deletion and ownership. Keep the helper local until another consumer can validate these assumptions. No new runtime dependency or state package is required.

## Verification

[92f3ec8](https://github.com/oz-coden/Simpludify/commit/92f3ec8dc5ac06ed93b6a9e18b9725fe801ac7a8) passed npm ci, npm run check, npm test -- --maxWorkers=3 (1,026 tests in 83 files), npm run build -- --target web and npm run test:packages (11 groups). Local tarball SHA-512 integrity values matched the registry catalog for all 24 unchanged packages. Both source and compiled Network delivered 5,001 frames to the second listener in order despite 51 exceptions in the first. An injected text socket also delivered a queued reply and a subsequent message after a single failure.

[SDK branch CI](https://github.com/oz-coden/Simpludify/actions/runs/51982062236) completed 18 jobs successfully, including package checks on Linux and Windows, both site bases, 518 engine browser cases and 84 Run To Exit cases with candidate archives. The [same game revision](https://github.com/oz-coden/Run-To-Exit/actions/runs/51981960611) passed 52 unit and 84 browser tests against the published SDK. Browser runs required no retries. The game retained 1,224 distinct person and door records across 201 sparse snapshots instead of 205,824. See the [game report](https://github.com/oz-coden/Run-To-Exit/blob/feat/simpludify-0.4.0-landscape/docs/work-reports/2026-12-27-world-updates.md) for the workload and remaining reference-copy costs.

The two main-only deployment jobs were skipped. Physical device behavior was not tested. The work remains on the branch without main integration, a new tag or npm publication.
