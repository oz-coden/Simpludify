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
