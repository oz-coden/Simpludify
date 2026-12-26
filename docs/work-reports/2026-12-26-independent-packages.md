# Independent package versions and replay contracts

Baseline [fa55b0a](https://github.com/oz-coden/Simpludify/commit/fa55b0ae53bfa5eb3d444bd3df4179b707959e68) on `refactor/engine-boundaries`.

## Implementation checkpoint

The [package guide](../en/specs/packages.md) lists 20 public packages. Grid and Random each export their own error with a stable code so they can run without Foundation. Time owns timers, easing and numeric tweens. Spatial owns transforms, coordinate conversion, camera and tile geometry. Character composes public components. A structural axis2d source keeps Motion independent of Input and Graphics. Collision World uses the rules in Colliders. Core and Web remain aggregate imports.

Each package manifest owns its version. Core and Web target 0.4.0 and the other 18 packages target 0.1.0. The release tag identifies one tested set. The version planner updates exact pins and patch versions in reverse dependencies. A Grid dry run affected only Grid, Tilemap, Collision World, Core and Web. The CLI, tarball checks, starter, registry validation, Pages and publication checks use per-package versions.

Core exposes its version as ENGINE_VERSION. Runtime stores replay format 2 and simulation revision 1 separately. Format 1 is rejected. Deterministic playback still requires matching game code, inputs, initial state and random algorithm. See [Replay](../en/specs/replay.md).

The first source type check caught an axis3d reader matching the structural direction interface. The explicit axis2d discriminator restored that constraint. Both TypeScript projects and the architecture validator passed. Full tests and distribution validation are pending. No npm release or main integration has taken place.
