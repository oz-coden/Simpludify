# Shared game services and browser presentation

## Development checkpoint

Baseline: `refactor/engine-boundaries` at `a6ae9cc`. The public release remains 0.4.0. Core and Web target 0.5.0 in source to avoid changing published archives. Seven independent ES2022 packages target 0.1.0. No publication or integration into main is part of this checkpoint.

The package manifests, exact pins, starter, Core exports, SDK graph and both package guides now cover pathfinding, simulation, history, validation, persistence, network and session. Separating routing from collision policy and sessions from transport keeps game rules in consumers. Web owns display lifecycle, safe-area styling and live speed. See [contracts](../en/specs/packages.md) and [regressions](../../tests/unit/game-services.test.ts).

`npm ci` completed. Formatting checks initially flagged the expanded dependency tables. After formatting, `npm run check` passed. The focused game-services suite passed 12 tests after activating the test scene before driving a fixed clock. Full tests, distribution checks, site, consumer and browser results are pending at this checkpoint.

## Package registration and verification

The first full unit run on `9152490` exposed the 0.4.0 bootstrap assumption that only Core and Web existed. Registration now protects every name in the reviewed npm catalog and limits new reservations to the seven explicit additions. No registry changes were made. `npm run check` and `npm test -- --maxWorkers=3` then passed (83 files, 1,006 tests). The web build and site build/check with base /Simpludify/ passed (108 documents, 7,241 references, 117 standalone examples). The first packed consumer run exhausted the temporary filesystem. A separate scratch directory is being used for the retry.
