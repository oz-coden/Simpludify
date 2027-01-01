# Changelog

All notable changes to the Simpludify SDK are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

## [0.12.0] - 2027-01-01

[Published versions and verification](docs/work-reports/2027-01-01-v0.12.0-publication.md)

- Pathfinding adds deterministic unit-cost grid routes with reusable search storage.
- Collision World adds sampled visibility polygons and per-observer caching.
- Web supports Game and scene render callbacks. On-demand rendering skips unchanged worlds when all virtual controls are hidden.
- Runtime 0.3.0 re-exports the portable additions and uses Core 0.12.0. Web 0.12.0 includes Runtime 0.3.0.

## [0.11.1] - 2026-12-29

[Published versions and verification](docs/work-reports/2026-12-29-v0.11.1-publication.md)

- Dependency minimums keep the new scene, tween and crossing APIs available when updating a locked installation.
- Web event-driven games can request timed updates per scene. Running tweens wake their own clock, so a final display animation can finish after simulation stops.
- Web hosts accept a CSS `--s-min-height` on their parent. Set it to `0` for compact boards or omit it to keep the `20rem` default.
- Pointer, Runtime and Web add `axisCrossings` for ordered one-dimensional crossings with optional timestamps.
- Web adds `endAt` to stop audio at a fixed buffer position across seeks, pauses and playback rates.
- Web adds `RenderMode.EventDriven` for static games. Game sleeps between events, groups input into zero-time steps and supports explicit redraws through `requestRender()`.

## [0.11.0] - 2026-12-29

[Published versions and verification](docs/work-reports/2026-12-29-v0.11.0-publication.md)

- Core runs a minimal simulation with fixed stepping and plugin lifetimes. Switch aggregate imports from Core 0.10 to Runtime for input, randomness, replay and the full portable SDK. Browser games retain the Web entry.
- Web adds `waveformPeaks` for decoded buffers and `AudioPlayback.position` and `seek(seconds)` for playback controls.
- Pointer adds `pointerCrossings` to estimate where and when one pointer segment crossed a set of horizontal or vertical lines.
- Compatible package updates can ship independently. SDK dependencies support stable caret ranges and historical exact pins.
- Tilemaps copy structural grid sources. GridView reads fixed-size sources directly on refresh. Use `refreshAt` and `refreshCells` for known edits.
- CollisionWorld selects a sweep axis per capture. Headless benchmarks check candidate and cell-read budgets and support local timing comparisons.
- PixiRenderer skips redundant display writes and culls fully offscreen Renderables. Web preserves internal module boundaries so bundlers can drop unused rendering code.
- Paused first steps activate the scene before input. Playback requires simulation version 2. The storage format remains 2. Closing playback during catch-up stops further replay steps.
- The internal execution driver contract moved from Scene to Core. Plugins infer the concrete engine type and cannot step during installation.
- Web asset declarations no longer load PixiJS types when checking an SDK consumer with exact optional properties.
- Playground ZIPs use TypeScript import metadata for dependencies and demo assets.

## [0.10.0] - 2026-12-29

- Grid adds `tryGet` for optional reads and `some`, `every` and `find` for short-circuit searches in row-major order.

## [0.9.0] - 2026-12-29

- Graphics adds Box and Circle visual presets. Tilemap adds GridView for finite grid placement, picking and refresh.
- Web adds optional on-demand presentation with automatic world change detection and game.requestRender(). Simulation and input continue. The default is continuous.

## [0.8.0] - 2026-12-28

- Web adds fixed `AudioPlayOptions.playbackRate` with pitch, timeline and pause support. Clip offsets and durations count buffer seconds. Delays and fades retain their original units.

- Spatial adds `TileGeometry.diamond` and `DiamondProjection` for diamond grids, fractional positioning, cell picking and clipped visibility queries. The tile geometry lab includes a Diamond mode. Exhaustive checks over `TileGeometryKind` should include the new `"diamond"` case.

- Core and Web target 0.8.0, Spatial 0.2.0, Input 0.2.1 and Pointer 0.1.3. Eight other dependent packages target 0.1.2. The other 14 packages retain their published versions.

## [0.7.0] - 2026-12-27

- Time 0.2.0 adds immutable `TimeMapping` segments for projecting timestamps across clocks. Rate changes preserve local time at the boundary.
- Input 0.2.0 preserves optional seconds on live logical Button transitions, including contributions from multiple devices. Existing replay frames keep their format.
- Web 0.7.0 adds scheduled audio segments, optional linear fades, a first-schedule promise and a playback timeline. Position survives disabling a loop before pausing. An unavailable output timestamp falls back to the paired device and browser clocks.
- Core and Web target 0.7.0. Twelve dependent packages have new patch versions for exact dependency pins. Eleven packages retain their existing versions.

## [0.6.0] - 2026-12-27

- UI 0.2.0 adds an independent accessible name to Canvas buttons and hold buttons. Web updates the native control in place. String captions keep their existing behavior.
- Web 0.6.0 adds `AssetScope.createPcm()` for generated audio. It copies normalized planar samples directly into a scoped audio buffer and uses the existing playback, volume, unlock and disposal paths.
- Pointer 0.1.1, Core 0.6.0 and Web 0.6.0 pin the updated UI dependency. The other 23 package versions are unchanged.

## [0.5.2] - 2026-12-27

- Network 0.1.2 preserves queued messages after synchronous subscriber failures. Delivery skips removed listeners and defers new subscriptions until the next frame without copying the listener list. Core and Web 0.5.2 pin the updated dependency.

## [0.5.1] - 2026-12-27

### Reliability and performance

- Core and Web are available at 0.5.1. Network, Session and Simulation are available at 0.1.1. The other 22 packages retain their exact versions.
- Network queues reentrant frames per recipient. All close listeners and peer cleanup run before errors propagate.
- Web re-enables fullscreen controls without waiting for optional orientation locks. A superseded request cannot release a newer lock.
- StepClock compensates fractional frame accumulation and snaps near integer tick boundaries.
- CommandSession shares an isolated draft between the pure permission predicate and the update rule. Accepted commands use two copier calls. The authority retains an isolated copy of the rule result.

## [0.5.0] - 2026-12-27

### Shared game services

- Core and Web are available at 0.5.0. Seven standalone packages start at 0.1.0. The other 18 packages retain their published versions and exact dependency pins.
- Search ordered graphs with BFS, Dijkstra or A* using `@simpludify/pathfinding`. Use `@simpludify/simulation` for discrete ticks and `@simpludify/history` for bounded snapshots and undo/redo.
- Validate stored or received data with `@simpludify/validation`. Read and write versioned JSON with explicit migrations using `@simpludify/persistence`.
- `@simpludify/network` supports in-process links and open text sockets. `@simpludify/session` tracks participation, authorization and revisioned state. Applications own identity, connection establishment and private state projections.
- Web adds opt-in fullscreen and orientation requests, responsive layout notifications, safe-area styling and live simulation speed. See the [package contracts and examples](docs/en/specs/packages.md).

## [0.4.0] - 2026-12-26

### Modular SDK

- Core and Web are available at 0.4.0. The other 18 packages start at 0.1.0 and have independent versions. Each dependency specifies its exact required version.
- Grid and Random are standalone packages. Catch `GridError` and `RandomError` for validation and disposal failures in those APIs. Existing diagnostic codes are preserved.
- **Breaking** — Replay format 2 stores a simulation revision separately from the storage format. Playback rejects format 1 and incompatible simulation revisions. `ENGINE_VERSION` identifies Core and no longer controls playback.
- Split simulation, UI, input routing, rendering data, terrain, collisions and host services into [independent packages](docs/en/specs/packages.md). Core and Web provide convenience entry points.
- Added bounded integer values, demand-driven cooldowns and a consumption preset. Signal Run and Prism Raid use simulation-clock deadlines for hit immunity.
- `npm run create` generates a Vite project with matching local archives. Add `--packages gameplay,animation` for an ESM project with only the selected modules and their dependencies. Run `npm install` in the new project and commit its lockfile and `.sdk/` together.

### Changed

- Rendering and contact registration skip unrelated structural edits. Raycasts and contact reconciliation reuse ordered Collider and Tilemap layer membership while reading current geometry and flags.
- Scene reuses unchanged step snapshots and dispatches each component phase only to participating Actors. Passive structural changes retain the current phase rosters.
- Canvas UI indexes pointer and Tab queries in paint order, projects changed subtrees and shares scoped updates between Pixi and the accessibility mirror. Text changes with numeric width and height skip Flex. `clear()` detaches the current children as a batch before callbacks.
- **Breaking** — remove `GameOptions.onError`. Subscribe to `game.logger` before startup and inspect the diagnostic's `level`, `source`, `fatal` and `cause`. Continue to handle rejected promises at the call site.
- Web renderer factories now return `WebRendererPort`. A plain `RendererPort` remains sufficient for world rendering. Custom adapters can implement Canvas UI, virtual controls and world masks independently. Missing optional features report `RENDERER_CAPABILITY`.
- Excluding a Tilemap's placement Actor from a raycast also excludes its terrain.
- Use `PointerRouting.reset()` to detach and rebind. Disposal is terminal. Keyboard contributions are scoped to interactive controls in the active Canvas UI.

### Fixed

- Apply presentation offsets to text inputs, number inputs and selects even when no other layout change occurs.
- Capture asset retry settings before loading, observe rejected retry events immediately and deliver the initial loading state to new progress subscribers after a gap.
- Disabled or detached Tilemap layers stop participating in contacts and raycasts. Detached layers release their collision indexes on the next pass.
- Reject steps on a disposed Scene even while paused, before sampling input or advancing the step count.
- Cancel outstanding setup and preparation waits when the candidate is disposed. Unmounting a presentation also ends its readiness waits, including for retained Scenes.
- Release acquired resources on partial startup and keep releasing them if a cleanup callback throws. Prevent duplicate startup and drawing the outgoing Scene during activation.
- Cancel a failed final pointer move and release its hold. Prevent stale hover, clicks and releases from crossing Scene or capture boundaries. Preserve the current route if a replacement cannot subscribe.
- Keep staged Canvas presentations isolated from window blur. Restore native editing when an overlapping control moves or becomes transparent.

## [0.3.0] - 2026-11-13

[GitHub Release](https://github.com/oz-coden/Simpludify/releases/tag/v0.3.0) · [Publication record](docs/work-reports/2026-11-13-v0.3.0-world-queries.md#publication)

### Added

- Query the nearest or all intersections with Colliders and collision tiles through `CollisionWorld.raycast()` and `raycastAll()`.
- Clip Scene world visuals to rectangles, circles and simple polygons with `Game.setWorldMask()` on WebGL and Canvas2D.
- Read the most recent physical input kind through `Game.lastInputDevice` for optional game-specific prompts.

## [0.2.1] - 2026-11-11

This patch preserves the v0.2.0 public API. See the [GitHub Release](https://github.com/oz-coden/Simpludify/releases/tag/v0.2.1) and [publication record](docs/work-reports/2026-11-10-v0.2.0-independent-review.md#v021-publication) for verification details.

### Fixed

- Explicit asset reloads supersede background retries, validate options and report failures to the caller. Concurrent owners can share a reload without interrupting one another.
- Tilemaps replace stale textures when a managed atlas changes, including while layers are hidden or disabled.
- Consecutive diagnostic deduplication preserves distinct errors with inherited names or messages and avoids calling custom getters.
- Asset fallback observers and diagnostics receive a consistent `ASSET_TIMEOUT` error that preserves the original cause.
- Looping playback of a zero-duration audio buffer finishes cleanly and releases its playback slot.
- `Game.setFont()` refreshes Canvas UI when the default font changes or finishes loading, including with a manual frame driver.

## [0.2.0] - 2026-11-10

Release details and verification: [GitHub Release v0.2.0](https://github.com/oz-coden/Simpludify/releases/tag/v0.2.0) · [Publication Record](docs/work-reports/2026-11-10-v0.2.0-assets-audio-logger.md)

### Added

- Scoped Image, JSON, AudioBuffer and FontFace loading in Web, with shared resources, progress, retries and media fallbacks.
- Independent audio playback and hierarchical groups, plus a Game-wide font for Canvas and DOM UI.
- Opt-in Scene retention with resumed simulation state and rebuilt browser presentation.
- A Core Logger with structured diagnostics, and separate Console controls in Web.

### Changed

- `GameOptions.onError` is deprecated. Use `game.logger.subscribe()` for structured diagnostics. See the [v0.2.0 migration guide](docs/en/migrate-0.2.0.md).

- The default Scene disposal policy, `game.changeScene()` and URL-based image loading remain compatible with v0.1.7.

### Fixed

- Asset progress subscribers receive ordered updates during reentrant loads. Recovery notifications clear the previous error.
- Managed atlas replacements validate live Tilemap frame requirements before changing the current image.
- Pending audio selects the current buffer at first playback. Started voices retain their buffer through pause, resume and reload.
- A Scene disposed by its activation hook causes the transition to reject and the Game to dispose its retained Scenes.

## [0.1.7] - 2026-11-10

Release details and verification: [GitHub Release v0.1.7](https://github.com/oz-coden/Simpludify/releases/tag/v0.1.7) · [Publication Record](docs/work-reports/2026-11-10-v0.1.7-publication.md)

### Changed

- Renamed `Game.goTo(id)` to `Game.changeScene(id)` without a compatibility alias.
- Consecutive pending requests for the same scene share a Promise. Requests separated by another scene retain their queue positions.
- Unified documentation under `docs/ja/` and `docs/en/`, with benchmarks in `docs/benchmarks/` and the original specification in `docs/archive/`.
- Refocused the README on quick start, key concepts, and live examples. Installation and publishing guides use commands and version placeholders that apply across releases.

### Fixed

- Fixed scene activation and disposal edge cases, including rejected transitions and failed visual attachment cleanup.
- Fixed tilemap and geometry tilemap layer replacement, coexistence, ordering, and resource lease handling.
- Fixed gamepad button binding normalization and conflict detection.
- Guarded Canvas UI wheel and pointer handling for zero-sized hosts.
- Validated scene registration arguments and normalized tile coordinates at negative zero.

### Added

- **Build-time Syntax Highlighting (Shiki)**: Added syntax highlighting to the official documentation site generated during `site:build`. Supports TypeScript, JavaScript, JSON, HTML, CSS, Bash, PowerShell, YAML, Diff, and Markdown with zero client-side JavaScript or external CDN requirements.
- **Dual-Theme Code Blocks**: Syntax highlighting connects seamlessly with light and dark themes using CSS custom properties (`--shiki-light`, `--shiki-dark`) and includes an accessible copy-to-clipboard button.
- **Bilingual Navigation Separation**: The documentation site now separates Japanese and English navigation. The English sidebar shows only English guides and records; the Japanese sidebar includes an explicit fallback section for untranslated technical documents.
- **Language Continuity & Fallback Banners**: Preserves active language when navigating via the brand logo, header, or footer. Added bilingual fallback banners for unpaired technical records with safe return links.
- **User-Facing Changelog**: Created this `CHANGELOG.md` consolidating release history across all published SDK versions.

---

## [0.1.6] - 2026-11-05

Release details and verification: [GitHub Release v0.1.6](https://github.com/oz-coden/Simpludify/releases/tag/v0.1.6) · [Publication Record](docs/work-reports/2026-11-05-v0.1.6-publication.md)

### Added

- **Physical Input Bindings**: Added physical device bindings for keyboards (`KeyboardBindings`), mice (`MouseBindings`), and gamepads (`GamepadBindings`), unified under `UnifiedBindings`.
- **Single-Input Capture API**: Added `captureNextInput` and `InputCaptureListener` to record the next user action from keyboard, mouse, or gamepad for interactive key-configuration screens without third-party libraries.
- **Binding Persistence & Serialization**: Added `serializeBindings` and `deserializeBindings` (schema v1) for storing and restoring custom player control mappings as JSON.
- **Runtime Reconfiguration**: Added `InputBindingsController` supporting live binding updates, reset to defaults, and device-specific diagnostics.
- **Input Bindings Lab**: Added interactive `input-bindings` sample (`examples/input-bindings/`) demonstrating runtime rebinding, single-input capture, and JSON export/import.

### Changed

- Action controller seamlessly resolves physical bindings alongside legacy action bindings with zero breaking changes for existing setups.

---

## [0.1.5] - 2026-11-04

Release details and verification: [GitHub Release v0.1.5](https://github.com/oz-coden/Simpludify/releases/tag/v0.1.5) · [Publication Record](docs/work-reports/2026-11-04-v0.1.5-publication.md)

### Added

- **Virtual Sticks**: Added `VirtualStick` component supporting three positioning policies:
  - `fixed`: Remains at a fixed screen coordinate.
  - `floating`: Appears at the touch point within an activation zone.
  - `follow`: Dynamically slides along with pointer movement when dragged past stick boundaries.
- **Directional Virtual Buttons**: Added `VirtualButton` with support for optional 4-way and 8-way directional swipe gestures, hold states, and customizable visual styling.
- **Multi-Touch Pointer Routing**: Dedicated pointer-ID ownership preventing cross-talk between multiple simultaneous touches, with configurable screen activation zones.
- **Programmatic Input Handoff**: Added programmatic coordinate mapping and clean input release on touch cancel or scene change.
- **Virtual Input Lab**: Added interactive `virtual-input` sample (`examples/virtual-input/`) for testing mobile on-screen controls.

---

## [0.1.4] - 2026-11-03

Release details and verification: [GitHub Release v0.1.4](https://github.com/oz-coden/Simpludify/releases/tag/v0.1.4) · [Publication Record](docs/work-reports/2026-11-03-v0.1.4-publication.md)

### Added

- **Unified Action Input**: Introduced `ActionController`, `ActionSource`, and `ActionReader` to cleanly decouple physical device events from game simulation logic.
- **Standard Gamepad Integration**: Added first-class Gamepad API support with `GamepadInput`, `GamepadSource`, `GamepadBindings`, and helper utilities like `gamepadButtonLabel`.
- **Multi-Source Input & Local Multiplayer**: Added input source gating, allowing multiple players or autonomous programs to control separate actors independently (e.g. Player 1 on keyboard/WASD, Player 2 on gamepad).
- **Two-Player Lab**: Added interactive `unified-input` sample (`examples/unified-input/`).

### Fixed

- **Security Hardening**:
  - Sanitized input handling and prevented CSS/style injection in UI labels.
  - Added strict path traversal and symlink escape boundaries in local static preview server (`scripts/path-boundary.mjs`).

---

## [0.1.3] - 2026-11-03

Release details and verification: [GitHub Release v0.1.3](https://github.com/oz-coden/Simpludify/releases/tag/v0.1.3) · [Publication Record](docs/work-reports/2026-11-03-v0.1.3-publication.md)

### Added

- **Accessible Canvas UI**:
  - Added hidden DOM mirrors for readable text output.
  - Added configurable semantic heading levels (`h1`–`h6`) on Canvas labels.
  - Added ARIA-like status and alert live regions for assistive technologies.
- **Keyboard Input Hints**: Added portable `inputMode: "numeric" | "decimal"` hints to Canvas `TextInput` and `NumberInput` for mobile keyboards.
- **Render Optimizations**: Added internal caching for visible scroll views and GPU texture pooling with automatic reclamation on disposal.

### Fixed

- **Focus Resolution**: Resolved focus tracking issues when Canvas control geometry updates dynamically or when repeat focus is granted.
- **Disposal Safety**: Prevented invalidation leaks and retained texture references during scene replacement.

---

## [0.1.2] - 2026-11-02

Release details and verification: [GitHub Release v0.1.2](https://github.com/oz-coden/Simpludify/releases/tag/v0.1.2) · [Publication Record](docs/work-reports/2026-11-02-v0.1.2-publication.md)

### Added

- **First Official npm Publication**: First public release of `@simpludify/core` and `@simpludify/web` published to npm registry via GitHub Actions Trusted Publishing (OIDC) with SLSA v1 provenance.
- **Viewport Binding API**: Added `bindViewport` to `Game` and `Engine` to separate fixed HUD/UI viewports from dynamic world camera viewports.
- **Independent Vite Starter**: Created standalone npm/Vite starter template at `templates/npm-vite`.
- **Registry Consumer Validation**: Added automated external package validation test suite (`npm run test:packages:registry`).

---

## [0.1.1] - 2026-11-02

Release details and verification: [Git tag v0.1.1](https://github.com/oz-coden/Simpludify/releases/tag/v0.1.1)

### Fixed

- **Windows Packaging**: Fixed cross-platform path handling for npm packaging in `scripts/pack-packages.mjs`.

### Changed

- Synchronized package metadata and aligned engine versioning across workspaces.

---

## [0.1.0] - 2026-11-02

Release details and verification: [Publication Record](docs/work-reports/2026-11-01-npm-packaging.md)

### Added

- **Modular Monorepo Packaging**: Initial modular packaging of Simpludify as dual packages:
  - `@simpludify/core`: Platform-independent 2D engine simulation, actor/component model, spatial mathematics, tilemaps, collision solver, and deterministic tweens and timers.
  - `@simpludify/web`: Browser runtime with PixiJS 2D rendering (WebGL/Canvas2D), DOM UI overlay, Canvas UI, and input adapters.
- **CLI Tooling**: Added noninteractive command-line tool (`scripts/cli.mjs`) supporting `dev`, `check`, `test`, `build`, `pack:packages`, and `test:packages`.
- **Documentation Site**: Added static documentation generator (`scripts/site-build.mjs`) integrating Markdown guides and interactive sample galleries.
