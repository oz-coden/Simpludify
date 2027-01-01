# Platform limits and implemented scope

**Simpludify 0.12.0** targets browser games and portable simulations. Confirm [published versions](compatibility.md) before using source features with npm. The [roadmap](roadmap.md) tracks proposed work.

## Implemented features

| Area                                      | Available now                                                                | Boundary                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [Runtime](api/runtime.md)                 | Scene retention, timers and fixed steps                                      | Removal destroys an Actor or Component. The application owns pooling.    |
| [Replay](specs/replay.md)                 | Play a recorded input stream on a fresh engine                               | One Scene, no arbitrary state restore or cross-scene rewind              |
| [Rendering](api/rendering.md)             | Sprites, shapes, camera follow and display tweens                            | One camera and viewport. Images can fail after a logical Actor is ready. |
| [Boards](api/grid.md)                     | Finite grids, partial refresh, square, diamond, triangle and hex coordinates | Polygon picking does not generate polygon Colliders.                     |
| [Audio](api/audio.md)                     | Buffered sounds, scheduled playback, waveforms and seeking                   | Audio is decoded in memory. Browsers can require a user gesture.         |
| [Saves and networking](specs/packages.md) | Versioned JSON, message links, permissions and revisions                     | Games choose what to save, authenticate users and operate servers.       |

## Collision and runtime constraints

Position correction is bounded iterative depenetration, not a full rigid-body physics simulator. There is no restitution, friction, gravity, torque, angular dynamics, continuous collision detection (CCD), or moving-platform velocity transfer. Fast-moving objects can tunnel through thin geometry. Crowds, narrow gaps, or deep interpenetration may leave residual penetration; inspect `world.responseDiagnostics.unresolved`. One Collider per Actor is supported.

Runtime exceptions during updates do not roll back mutated state. Removing an Actor or Component destroys it permanently; entity pooling is outside the runtime. Reactivation requires an opt-in retained Scene. Snapshots are diagnostic inspections, not save-state formats for custom Component state.

## Unimplemented and unverified scope

| Area                                | Current status                                                |
| ----------------------------------- | ------------------------------------------------------------- |
| Infinite maps & streaming           | Unimplemented. Tilemaps are bounded rectangular grids         |
| Safari, Firefox, iOS/Android        | Unverified in automated CI. Automated tests target Chromium   |
| WebGL context loss recovery         | Unhandled / unverified                                        |
| Native desktop / mobile apps        | Unimplemented. No official Electron, Tauri, or native wrapper |
| Streaming audio and asset manifests | No built-in streaming player or manifest loader               |
| Compound shapes                     | No automatic shape approximation.                             |

## Canvas UI and devices

[Canvas UI](specs/canvas-ui.md) supports fixed-height virtual lists and native focus mirrors. [Text editing](specs/text-input-design.md) delegates input to native controls. OS IME candidate windows, physical mobile keyboards and assistive technology remain unverified. [Gamepads](specs/gamepads.md) may require a secure context, user activation and browser permission. Device indices are temporary. Synthetic fixtures cannot certify drivers, reconnects or vibration.

## Performance interpretation and benchmarks

[Benchmark records](../benchmarks/performance.md) give workload, revision and environment. Compare matching scenes, renderers and devices. Software-rendered frame intervals do not predict mobile GPU time. A bounded heap sample cannot establish leak freedom or cover multi-hour native and GPU memory use.
