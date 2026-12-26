# Network delivery and snapshot ownership

Baseline 57bb5fc on refactor/engine-boundaries, main 398eb3d. This source candidate targets Network 0.1.2 with Core and Web 0.5.2 due to exact dependency pins. The registry guides retain published 0.5.1 installation commands.

## Delivery contract

In packages/network/src/index.ts, a throwing receive listener previously skipped later listeners and cleared already queued replies. The endpoint now drains the FIFO before reporting synchronous errors. A single failure retains its identity and multiple failures use AggregateError in delivery order. Closing still cancels delivery. A registration number bounds each ordered Map iteration without a listener-array copy. An old unsubscribe handle cannot remove a later registration of the same function. Large reply chains compact consumed slots. English and Japanese package specifications document these rules.

Two new game-services tests failed on the baseline. After the fix, 37 targeted tests passed across game-services and sdk-compatibility. Biome initially flagged an inline assignment in the error collector. The collector now uses a separate statement.

## State ownership

The [Run To Exit consumer](https://github.com/oz-coden/Run-To-Exit/commit/c3b43b9daee019be2404f7efc2b52a707f00ad06) splits its simulation and edits only touched records. SnapshotHistory retains committed values, CommandSession owns authoritative revisions and each application defines valid changes. The game's internal DraftList relies on immutable nested values and stable array slots. A general SDK contract would also need rules for insertion, deletion and ownership. Keep the helper local until another consumer can validate these assumptions. No new runtime dependency or state package is required.

Full checks and consumer CI are pending. No publication is part of this checkpoint.
