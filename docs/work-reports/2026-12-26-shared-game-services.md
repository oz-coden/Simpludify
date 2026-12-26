# Shared game services and browser presentation

## Development checkpoint

Baseline: `refactor/engine-boundaries` at `a6ae9cc`. The public release remains 0.4.0. Core and Web target 0.5.0 in source to avoid changing published archives. Seven independent ES2022 packages target 0.1.0. No publication or integration into main is part of this checkpoint.

The package manifests, exact pins, starter, Core exports, SDK graph and both package guides now cover pathfinding, simulation, history, validation, persistence, network and session. Separating routing from collision policy and sessions from transport keeps game rules in consumers. Web owns display lifecycle, safe-area styling and live speed. See [contracts](../en/specs/packages.md) and [regressions](../../tests/unit/game-services.test.ts).

`npm ci` completed. Formatting checks initially flagged the expanded dependency tables. After formatting, `npm run check` passed. The focused game-services suite passed 12 tests after activating the test scene before driving a fixed clock. Full tests, distribution checks, site, consumer and browser results are pending at this checkpoint.
