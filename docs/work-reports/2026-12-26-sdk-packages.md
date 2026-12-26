# Modular SDK and code-first starter

Source baseline [1cbd1be](https://github.com/oz-coden/Simpludify/commit/1cbd1befb92bc587b964a764db4e998884e0c6bf) on `refactor/engine-boundaries`. The development version is 0.4.0. This work creates no tag, npm publication or deployment.

## Structural checkpoint

Moved the headless implementation out of the Core entry into focused workspaces. The entry re-exports the portable SDK. Web composes the public entry and imports individual lower-level contracts for its host services. Scene tracks input identity without importing any device implementation. Pointer arbitration, which needs both input and UI, belongs in a separate adapter. Colliders and tile data are below the collision world. Gameplay has a dependency-free entry and an optional composition entry.

`scripts/sdk-packages.mjs` defines the dependency graph and publication allowlist. The SDK validators, build, archive, consumer, versioning and release paths use this graph. The starter uses current source and file dependencies. The development workspace has no dependency on a previously published Simpludify version.

The initial source and ES-only type checks and the module graph validator passed during restructuring. Clean installs, packaged consumers, gameplay integration, documentation, examples, full tests, browser checks and CI are pending at this checkpoint.
