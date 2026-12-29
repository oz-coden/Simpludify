<div id="implementation-status"></div>

# Development roadmap

This roadmap starts from **Simpludify 0.11.0**. Priorities describe proposals. Release dates and API names remain open. For current behavior, see [limits](limitations.md), [API contracts](api.md) and [package versions](compatibility.md).

## Product direction and planning rules

- Prioritize code-first game creation: application code defines gameplay and UI; the engine manages input, presentation, lifecycle, and host-specific details. Avoid requiring a visual editor, handwritten HTML, or platform-specific code for standard use cases.
- Keep **Core host-independent** and retain the Core/Web separation. Platform-specific audio, rendering, file I/O, networking, and packaging must have explicit adapters and resource ownership. Avoid unnecessary per-frame cross-process work.
- Extend existing Action, Scene, Actor/Component, Canvas UI, Tilemap, and CollisionWorld contracts instead of introducing parallel frameworks or breaking them without migration plans.
- Prefer stable, small building blocks with sensible defaults and documented escape hatches. Large subsystems must be driven by runnable example games, tests, and measured constraints.
- Ship optional capabilities as independent modules where doing so keeps the default runtime lightweight. Do not make networking, heavyweight physics, or desktop/mobile hosts mandatory dependencies.
- Each milestone needs API documentation, lifecycle/error handling, representative headless/browser acceptance tests, cleanup tests, and realistic limitations. Experimental support is not a verified platform guarantee.

## Forward roadmap

Priority labels reflect importance, not necessarily development order. Work in the same tier can be delivered incrementally; dependencies and actual game requirements decide sequencing.

| Priority          | Area                                            | Planned outcomes                                                                                                                                             | Key design/verification questions                                                                                                     |
| ----------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| High              | **Audio**                                       | Evaluate streaming against game requirements                                                                                                                 | Unlock/autoplay policies, host adapter, scene/actor ownership, simultaneous voices and cleanup                                        |
| High              | **Save and Load**                               | Validate migrations, recovery from damaged saves and storage adapters in games                                                                               | Keep this distinct from input Replay and generic Engine snapshots; make storage backend optional                                      |
| High              | **Assets**                                      | Evaluate manifests and larger loading batches against real games                                                                                             | Resource leases, overlapping scenes, cancellation, eviction and safe URLs; build on existing renderer image sharing                   |
| High              | **Scene lifecycle and composition**             | Support overlays/modal scenes and composable transition policies                                                                                             | Input focus, pause/update/render policy, async readiness, scene ownership, suspension and failure rollback                            |
| High              | **Canvas UI components**                        | Reusable modal dialogs, confirmation/alert flows, overlays, focus trapping/restoration and composable settings/menu patterns                                 | Canvas/native focus and accessibility, pointer ownership, cancellation, stacking and nested dialogs                                   |
| High              | **Particles and effects**                       | Lightweight particle emitters and common visual effects with explicit lifetime/performance controls                                                          | Efficient batching/pooling, scene cleanup, renderer independence and deterministic-vs-visual timing                                   |
| High              | **Camera system**                               | Camera shake, transitions, bounds/follow improvements, and eventually multi-camera/multi-viewport where supported by use cases                               | Projection/pointer conversion, UI anchoring, resize/DPR and simultaneous views                                                        |
| High / staged     | **Networking**                                  | Exercise the existing links and sessions in games before expanding synchronization                                                                           | Server/P2P separation, authority, security, bandwidth, ordering, reconnects and deterministic limitations; no hosted service implied  |
| Medium            | **Advanced state machines**                     | Typed, reusable hierarchical states/transitions, guards, actions, and lifecycle hooks for gameplay and AI                                                    | Integration with Scene/Component lifetime, timed/async transitions and testability; do not impose on simple games                     |
| Medium / research | **Physics extension**                           | Keep existing lightweight Trigger/Solid position correction; evaluate external 2D rigid-body libraries for gravity, forces, joints, friction and restitution | Optional adapter rather than mandatory rewrite; coordinate/scale conversion, ownership, collision events, fast-body CCD and licensing |
| Deferred          | **Input configuration UI and complex bindings** | Eventually offer reusable rebind screens, key chords, sequences and advanced capture                                                                         | Defer until existing binding/capture semantics, conflict policy, and UI interaction are mature; avoid premature parallel abstractions |
| High / staged     | **Desktop packaging (Electron / Tauri)**        | Package an existing Web game as a desktop app, then progress incrementally toward supported distribution                                                     | Sandbox, CSP, permissions, input/IME, shutdown, binary size, memory and startup time                                                  |
| Deferred          | **Native mobile packaging**                     | Investigate Android/iOS packaging and device acceptance separately from desktop                                                                              | Touch, IME, app lifecycle, signing and store requirements                                                                             |
| Evaluate later    | **Variable-height virtualization**              | Evaluate variable heights beyond the existing fixed-height CanvasVirtualList                                                                                 | Focus, scroll state, stable identity and accessibility contracts                                                                      |

### Near-term execution sequence (proposed)

This sequence turns the priority table into incremental work. **It does not commit features to specific version numbers or release dates.** Each deliverable requires tests and representative game acceptance before release.

1. **Improve CI reliability and throughput:** preserve Windows/Linux, external consumer, browser and published-site checks while measuring Playwright dependency setup and investigating flaky live virtual-input assertions. Do not use retries as a substitute for fixing a root cause.
2. **Exercise the Audio and Assets APIs in a game:** use music, sound effects, a loading screen and resource ownership across scene changes.
3. **Validate Save/Load, retained scenes and Canvas UI together:** exercise versioned game progress, pause/resume, settings and confirmation dialogs in concrete gameplay.
4. **Prototype desktop packaging:** build the same Web game with Electron and Tauri in small, separately evaluated prototypes; verify clean startup/shutdown and compare distribution size, memory and startup performance before promising supported targets.
5. **Validate first-time developer adoption:** test onboarding from published npm packages and guides, and consider an opt-in showcase for games made with Simpludify. Do not introduce undisclosed usage telemetry.

Audio and Assets integration remains a priority; CI, onboarding and desktop feasibility investigations can proceed in parallel. Keep existing particle, camera and networking plans and revisit order based on actual game needs.

### CI and SDK consumer validation

Keep external package and browser checks representative as the SDK evolves. See [distribution checks](npm-publishing.md) for current coverage.

The [registry acceptance workflow](npm-publishing.md) verifies the exact published version separately. The [CI work report](../work-reports/2026-11-09-ci-sdk-candidates.md) records the coverage, execution times and the limits of CI download attribution.

### High-priority workstreams

#### Audio and asset infrastructure

- Use buffered playback, category volume and explicit preloading. Version 0.7.0 adds scheduled clips and optional linear fades. Version 0.8.0 adds a fixed playback rate per voice. Evaluate streaming and manifests when a game needs them.
- Decide which resources are application-wide versus Scene-owned. Verify cancellation, overlapping Scene lifetimes, repeated loads, failures and disposal. Avoid unbounded implicit caching.

#### Persistent game state

- Test game-defined restores with the existing versioned JSON helpers. Do not claim universal Component serialization or arbitrary mid-step state restoration.
- Separate logical state encoding from browser/desktop/mobile persistence providers. Include schema validation, corrupted-data behavior, migrations and atomicity expectations.
- Keep input Replay focused on reproducibility from a compatible initial game; do not market it as Save/Load. Prove save/reload with a game featuring multiple Scenes and changed assets/settings.

#### Retained Scenes, overlays and modal UI

- Build on retained Scene navigation to evaluate overlays and modal composition.
- Specify stacking/composition, topmost input ownership, Gamepad/keyboard routing, world pointers, screen-space UI, and scene-local resources. Provide deterministic behavior for focus and for failed asynchronous transitions.
- Build modal/dialog components on the Canvas UI primitives; support confirm/cancel results, keyboard and controller interaction, focus restoration and nested overlays. Prefer one consistent overlay model over an unrelated DOM-only modal system.
- Treat the API names in this roadmap as proposals, not implemented exports; verify sample-game usage before freezing them.

#### Particles, camera and gameplay control

- Start particles with common presets/configurable emitters, per-emitter budgets and lifecycle-scoped cleanup; keep simulation-heavy particle interactions distinct from cheap visual effects.
- Expand camera follow, shake and transitions before introducing simultaneous viewports; test World/Screen conversions and each viewport's UI/input boundary.
- Explore an optional hierarchical state-machine module for actors, enemies, menus and staged encounters. Support explicit transition guards and cleanup, and demonstrate it in an actual enemy/wave sample.

#### Networking as an optional capability

- Exercise disconnects and recovery with the [existing message and session APIs](specs/packages.md).
- Test real multiplayer use cases to choose state replication, RPC/events, authority and interpolation strategies rather than assuming one universal synchronization model.
- Consider prediction/rollback only with evidence that simulation determinism, replay compatibility and networking constraints permit it. Do not assume existing fixed-step and Replay capabilities guarantee lockstep or rollback safety.
- Document security boundaries, user-controlled identifiers and host requirements. Core must remain usable completely offline.

### Platform and physics expansion

- **Physics:** retain current lightweight Collider/CollisionWorld for simple games. Evaluate a separately installable external rigid-body implementation only when a game needs rich forces/joints/CCD. Avoid silently mixing two solvers or giving contradictory contact ownership; define interoperability and migration before selecting a library.
- **Electron/Tauri:** investigate both rather than committing exclusively to Electron. Keep bundled Web game code portable, use minimal native bridges, deny unnecessary permissions, enforce safe content policies, and verify clean process shutdown. Benchmark bundle size, runtime memory and startup under comparable conditions.
- **Mobile:** investigate Android and iOS with the corresponding host/packaging work, including touch, soft keyboards/IME, lifecycle suspension, orientation, performance and store constraints. A working Web build alone does not certify native mobile support.
- New renderer/host implementations should reuse Core definitions. Platform-specific modules may be released independently from the core engine.

### Deferred, optional and out of scope

- **Visual GUI editor:** not an active roadmap item. Reconsider only after substantial future major/minor evolution and demonstrated demand (potentially ten or more such releases away); this is not a scheduled version promise. Code-first authoring remains the default.
- **Built-in 3D:** not planned. The engine remains 2D-focused; independent community modules may experiment with 3D without making it a core commitment.
- **Advanced key configuration:** key chords, sequences, standard rebind UI and richer capture are intentionally postponed while binding semantics mature. Existing physical bindings, single-input capture and JSON configuration remain supported.
- Variable-height virtualization remains open. Fixed-height lists are available through `CanvasVirtualList`.
- **Full CSS/DOM parity, mandatory generic ECS rewrite, custom GPU renderer, cross-language SDK, and universal multiplayer stack:** not required for the current product direction.

### Milestone selection and acceptance

1. Select a small vertical slice with a concrete game use case, maintain existing APIs by default, and document lifecycle and failure semantics before implementation.
2. Implement Core contracts independently of Host services; expose optional platform adapters where necessary.
3. Validate a complete gameplay scenario, not only isolated API tests. Include browser tests, headless tests where appropriate, disposal/reentry and errors.
4. Record benchmark environment and limitations; add a release checklist for supported browsers/devices/targets.
5. Update this roadmap from evidence. Do not mark a planned capability shipped until both implementation and suitable validation exist.

## Near-term engineering and quality gates

Product priorities appear in the forward roadmap above. Independent engineering work remains necessary throughout feature delivery:

1. Extend measured disposal cycles into a real-time soak with dynamic images, native/GPU memory tracking and controlled hardware; profile the known continuous resize/font workload.
2. Validate device and browser behavior beyond synthetic Chromium fixtures, including focus/IME, touch, gamepad reconnects, context loss and restoration.
3. Exercise newly introduced modules under Scene replacement, cancellation, asset failure, pause/resume, repeated mount/dispose and external npm consumer builds.
4. Plan secure desktop packaging and Windows executable smoke tests when the platform workstream begins. For Electron, disable Node integration in content, enable isolation/sandbox, restrict navigation and permissions, and minimize preload capabilities. Evaluate Tauri's distinct security model separately.
5. Review packaging licenses, startup time, runtime/installed size, offline operation and process cleanup before claiming any new platform as supported.

Before comparative performance claims, implement equivalent Godot/Phaser workloads on controlled hardware and preserve versions and raw results.

## Related guides

- <a id="included"></a>[Current package capabilities](specs/packages.md) and [release history](../../CHANGELOG.md)
- <a id="pending-and-limits"></a>[Platform limits and validation scope](limitations.md)
- <a id="controlled-execution"></a>[Randomness, replay and fixed steps](specs/replay.md)
- <a id="optional-tilemap-collision"></a>[Terrain collision](specs/tilemap-collision.md)
- <a id="canvas-ui-and-pointer-input"></a>[Canvas UI and pointer input](specs/canvas-ui.md)
- <a id="scene-api-and-ui-follow-up-notes"></a>[Retained scenes](scenes-ui.md), [controls](specs/canvas-controls.md) and [native editing](specs/text-input-design.md)
- <a id="tile-geometry"></a>[Tile geometry](specs/tile-geometry.md)
