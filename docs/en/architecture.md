# Architecture

This guide covers **Simpludify 0.11.0**. Check [compatibility](compatibility.md) for published package versions. See [packages](specs/packages.md) and the [independent game guide](npm.md).

In the 0.11 source tree, `@simpludify/core` runs scenes, actors, components, timers and fixed steps. Its only SDK dependencies are Foundation, Scene and Time. Use `createHeadlessEngine()` or `new Engine()` for a minimal simulation. The optional `input` port belongs to the engine and is disposed with it.

For the portable APIs previously exported by Core 0.10, change the direct dependency and imports to `@simpludify/runtime`. Its `createDefaultEngine({ seed: 42 })` and `new Engine({ seed: 42 })` add input, seeded random streams and detailed snapshots. Replay uses this standard engine. Browser games keep `new Game()` from `@simpludify/web`.

Call `engine.use(install)` before the first step. Each synchronous installer receives the engine and returns a cleanup callback. Disposal runs callbacks once in reverse installation order.

Core owns the synchronous scene lifecycle. Runtime assembles portable features. Web owns browser integration.

## Responsibilities and boundaries

| Concept                          | Responsibility                                                                                | Ownership                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Core Engine                      | Activation, stepping, pause and plugin cleanup                                                | Current and retained scenes, input port                             |
| Runtime Engine                   | Active Scene, frozen frame input, explicit stepping, seeded randomness, diagnostics/snapshots | One current Scene                                                   |
| Scene                            | Synchronous lifecycle, Actor membership, update callbacks, local events and simulation timers | Actors and registered cleanup                                       |
| Actor                            | Identity, membership, enable state, Component composition                                     | Components and registered cleanup                                   |
| Component                        | One reusable behavior or data capability                                                      | One Actor; its own subscriptions/cleanup                            |
| EventBus                         | Optional typed synchronous notifications                                                      | Explicit bus owner; optional subscription owners                    |
| Camera / coordinate functions    | World-to-screen projection and its inverse                                                    | Plain Core data; no renderer/DOM knowledge                          |
| Grid                             | Fixed dense integer-indexed 2D data and rectangular traversal                                 | Plain values/references; no Scene ownership or automatic disposal   |
| Web Game                         | Assemble browser services and coordinate activation                                           | Engine, renderer, host element and shutdown                         |
| Navigation                       | Serialize transitions and reuse retained sessions                                             | Factory registry, request queue and candidate                       |
| SceneSession                     | Keep state for the lifetime of a Scene                                                        | Setup signal, UI models, pointer and virtual controls               |
| ScenePresentation                | Stage, mount and remove one display                                                           | Prepared world, DOM overlay, Canvas and virtual input presentations |
| GameClock / GameView / GameInput | Pace simulation, project coordinates and bind devices independently                           | Frame request and playback / viewport bindings / input adapters     |
| PixiRenderer                     | Scene presentation and dynamic Renderable reconciliation                                      | Containers, display objects, image textures and pending image loads |
| DOM UI                           | Native label/button/panel layout, focus, selective text updates                               | One mounted scene overlay                                           |

Core compiles with ES2022 libraries and no DOM or Node ambient types. The Runtime renderer contract accepts Scenes and coordinate transforms. The TypeScript dependency check in `npm run check` rejects external Core imports, unapproved Web dependencies and runtime cycles within each package. Web services cannot import Game. The adapter contract in `renderer-port.ts` allows presentation code to call optional features without importing Pixi. Game selects the default renderer and supplies the services at construction.

The asset directory owns shared entries, cache eviction and resource replacement. Each load gets its own retry budget and deadline from `asset-policy.ts`. Joining callers share the active attempt. A Scene scope owns its handles and progress subscriptions.

## Scene lifecycle

A Scene begins **Preparing**, covering construction and application setup. Its synchronous states are:

| State     | Meaning                                                   | Legal successor    |
| --------- | --------------------------------------------------------- | ------------------ |
| Preparing | Actors/components/resources may be configured; no updates | Ready, Disposed    |
| Ready     | The caller has declared preparation complete; no updates  | Active, Disposed   |
| Active    | Eligible for Engine steps                                 | Inactive, Disposed |
| Inactive  | Offscreen and unstepped. Retained scenes keep owned state | Active, Disposed   |
| Disposed  | Terminal, owned resources released                        | none               |

`Scene.markReady()` is a synchronous readiness declaration. Core neither loads assets nor awaits browser promises. Web factories must leave markReady/Engine.activate to the host. `Engine.activate` accepts a Preparing scene for headless convenience and declares it ready; browser code calls markReady only after asynchronous preparation succeeds. An Engine's initial default Scene remains Preparing until explicit activation or the first headless step. Initial default activation preserves already injected input; replacing a Scene clears input.

An Engine claims a Scene exclusively. An active same-instance activation is a no-op. Replacing it deactivates the old instance and disposes it by default. `Engine.activate(next, { previous: "retain" })` keeps an active outgoing instance for the same Engine to resume. Web uses `GameOptions.sceneRetention` and per-factory `retention` to select this behavior. An already active retained Scene is reused, while a disposable factory creates a fresh instance. Register activation hooks before activation. These are logic hooks; await Web run/changeScene before querying mounted UI layout.

Before commit, invalid state/ownership errors leave the current Scene unchanged. At commit, Engine installs the new active Scene, then resets input and runs old deactivation, optional old disposal, and new activation callbacks. All lifecycle cleanup callbacks run even if others fail. Callback failures are aggregated after commit; the new Scene remains active. Synchronous nested Engine activation/stepping is rejected to avoid half-applied transitions. Disposing during a callback is allowed and terminates further updates, including during implicit first-step activation before elapsed time is advanced.

Direct disposal of an active Scene is terminal, not an implicit navigation action. Subsequent Engine steps reject until another Scene is activated. In Web applications navigate through Game; Game must coordinate its presentation and Core together.

## Web scene transaction

1. `Game.run` initializes the renderer and resolves one startup Promise after initial assets, Core activation, UI attachment and first render. Repeated calls share it. Navigation requires awaiting startup.
2. `changeScene(id)` serializes requests. Consecutive identical pending IDs share a Promise; they do not enqueue another reload. After completion or an intervening ID, a disposable factory creates a fresh instance and a retained factory resumes the same Scene. A failed request does not poison the queue.
3. A staged Scene and its AbortSignal belong to the transaction. User setup may be asynchronous. The old active Scene continues updating while it waits.
4. Pixi prepares the staged Scene and resolves its initial visual resources. DOM UI is built detached. Preparation failure disposes a newly created candidate and aborts its signal. A retained candidate stays available for another attempt. The active Scene and presentation remain intact.
5. Core commits the synchronous activation. Web then installs the matching presentation and overlay. Old visual/UI cleanup runs at the transition even if the old Scene is retained. The browser presentation is rebuilt on return. Lifecycle-hook errors are reported while the committed Scene remains active. Disposing the incoming Scene during activation is a terminal presentation failure and disposes the Web Game.
6. Game disposal rejects active/queued navigation promptly, even if user setup never resolves. It aborts scene signals, disposes the staged, active and retained Scenes, cancels the one frame chain, removes input/resize listeners and owned DOM, and disposes the renderer. Late prepared resources are immediately disposed. Arbitrary user promises cannot be forcibly stopped; use the provided signal and register cleanup before awaiting.

A retained Scene reuses its session on each visit. Each visit gets a fresh presentation and a separate readiness wait. Disposing a staged Scene aborts setup and preparation with `SCENE_DISPOSED`. Unmounting ends any pending `whenReady()` call on that presentation with `GAME_DISPOSED`. Activation hooks can change viewport or mask settings safely. Drawing waits until the matching presentation is installed.

Each host and presentation registers releases as resources are acquired. Construction rollback and ordinary disposal both release in reverse order. A failure such as a throwing frame cancellation is reported through the logger and remaining cleanup still runs.

After startup, an activation hook can enqueue a new navigation request. It must handle the returned Promise separately from the synchronous hook. An error installing or first rendering an already committed presentation rejects navigation and disposes the host.

Actors created by activation hooks are runtime additions; use whenReady to await their images after activation. Renderer/render failures after commit are runtime failures, not rollback guarantees. Update exceptions abort the remaining step without rolling back already mutated state. Core clears its reentrancy guard so a headless caller can handle the failure. Background update/render exceptions reach the diagnostic observer and stop/dispose the Web Game. User code should handle rejections from run/changeScene/whenReady.

## Actor and Component ownership

An Actor is Detached, Attached to exactly one Scene, or terminally Disposed. Explicit IDs must be unique within a Scene; omitted IDs are allocated deterministically by that Scene (`actor-1`, ...). Removing an Actor destroys it; transfer/pooling is not implicit. Explicit IDs can be reused after removal; generated IDs are monotonic within the Scene.

Components attach to exactly one Actor and cannot be reused after destruction. Actor.add requires dependencies to have been added first. Requirements are structural presence constraints, not a general scheduler or automatic factory. Missing/duplicate requirements, dependency cycles, instance sharing and removal of a required dependency are diagnosed. Structural add/remove calls from onAttach are rejected so failed attachment can roll back without orphan dependents; onAttach can read dependencies and register resources. The Actor destroys components in reverse attachment order, which also disposes dependents before dependencies under the dependency-first addition rule. Dependencies remain readable during dependent cleanup/onDestroy; each Component is removed from lookup after its destruction. The Actor is already disposed and rejects structural mutation or new resources.

Transform and Renderable are passive data. Motion owns movement and caches its required Transform. ActionMovement applies its explicitly injected Axis2D ActionReader and scale to Motion.direction during Update. Motion integrates direction × its mutable speed during Integrate, after every command-producing Update Component. Character is a composition preset with these components; Engine does not import or update Character. Custom Components can be entirely nonvisual.

An Actor's enabled flag gates all its updates and visibility. A Component's enabled flag gates its own update; Renderable.enabled additionally gates its visual. Disabling a passive Transform does not disable dependent behavior. ActionMovement clears its direction when disabled/removed. Structural dependencies remain available even when disabled.

## Update consistency

Each Engine step performs:

1. Validate delta and complete initial activation if needed. Capture Actor/Component/timer eligibility and every active logical Action frame from the collected device/logical contributions.
2. Deliver logical onPressed controls, including while paused. New Actors/Components/timers wait for the next step; writes affect the next input boundary.
3. Run Input-phase components for all captured Actors, in Scene insertion order and Component insertion order.
4. Run Update-phase components in the same ordering. Custom movement policies and ActionMovement produce commands here.
5. Run Integrate components (including Motion), then LateUpdate components for clamps, firing and position-dependent cleanup before collision.
6. Run registered post-update hooks, including the optional Scene-owned CollisionWorld.
7. Advance captured simulation Tweens, then active scene simulation timers and Scene update callbacks.
8. Return to the host, which reconciles changed render structure and draws current state.

Membership/component changes are immediately visible to lookup APIs. New Actors and new Components start updating on the **next** step. Removing/disabling Actors or Components prevents subsequent execution immediately; old snapshots are checked for disposal/membership. An Actor disabled at step start remains ineligible until the next step even if enabled mid-step. Changes cannot invalidate iteration or cause double updates. There is no configurable system graph or archetype storage. Requirements do not reorder peers. Use one direction writer per Motion; replace ActionMovement with a custom Update Component rather than depending on two writers overwriting each other. Input-phase scale policies precede the standard Update adapter. [Movement contracts](./specs/movement.md) explain the phase migration and ownership.

Action values are recomputed when contributions or bindings change, then captured once per step. ActionMovement writes into Motion's existing vector without allocating a direction per Actor per frame. There is no second raw-key frame or key-to-movement path. At each step boundary the Scene captures changed Actors' plans and eligibility once. Unchanged Actors reuse their captured state. `UpdateRoster` holds the phase lists. Input, Update, Integrate and LateUpdate dispatch only to Actors with work in that phase, preserving Scene order. A change to phase membership rebuilds the lists on the next step. Adding or removing another Component in an already occupied phase updates the Actor's own plan. Passive edits still advance the public Scene revision. ComponentIndex records component membership at attachment and removal. A candidate query snapshots only matching Actors, ordered by their original Scene insertion. Pixi looks up the three visual types separately. UpdateRoster reads only Actors with updates. Late attachments retain Scene order, including depth ties. Frame contexts are reused; do not retain a context for future frames. Snapshot exports intentionally allocate copies for inspection.

Pause suspends subsequent simulation phases (including contacts/timers), while logical Action capture/onPressed controls, Web presentation and DOM controls continue. A resume in an input callback permits simulation using that step's delta; pause from a Component takes effect on the following step. A state change clears input and Web resets its timestamp. Scene navigation remains available; scenes explicitly resume when appropriate.

InputSystem owns keyboard/mouse-device contributions and the Engine input boundary. KeyboardSource and MouseSource represent device state only; it has no direction, raw game frame or implicit scripted writer. ActionController resolves bindings and combines those keys with its logical ActionSources; only it owns logical held values, pending Button edges and captured Action frames. Device and logical source handles share one internal ownership/release implementation. No movement Component reads physical keys. ActionReader explicitly injects a read-only, kind-typed Scene dependency into Components, and ActionMovement rejects cross-Scene references. Multiple readers do not consume an Action's edges. Browser input accepts only active Action bindings and preserves text/native UI input. Source disposal releases that contribution only; a global clear flushes every contribution and pending edge. See [the unified input contract](./specs/action-input.md).

`Engine.step` is uncapped and deterministic for fixed controlled inputs, steps, seed, and user code. Web uses variable RAF delta with a default 0.05-second cap, drops excess stalled time, clears keys when hidden and resets the timestamp on resume. External time/randomness, asynchronous asset ordering and GPU output are not deterministic guarantees.

## Contacts and position correction

Collider owns geometry, layer/mask filtering and an explicit Trigger/Solid response policy. CollisionBody separately owns static/dynamic correction weight and mass; it does not own velocity integration. Motion integrates intent into Transform, and the optional Scene-owned CollisionWorld corrects positions afterward. Body-less Solids are fixed. Existing Collider defaults remain Trigger.

The existing circle/oriented-box narrow phase now returns minimum translation normals and penetration depth. It lives in collision-geometry; collision-response contains weighted translation only. CollisionWorld owns placement indexes, the broad-phase sweep and solver passes. ContactPairs tracks observations, deterministic delivery, snapshots and per-recipient history. Raycasts read live Scene membership independently of the last pass. Both paths check the same TilemapLayer ownership and enable flags. All eligible geometry is validated before the first correction; per-pair geometry is refreshed during bounded sequential correction. Repeated scans discover overlaps caused by earlier corrections. The final scan captures Trigger contacts at corrected positions, while Solid contacts retain encounters from response iterations. Only then are contact events delivered, before simulation Tweens, timers/Scene.onUpdate. Query snapshots permit ordinary game logic without subscriptions.

Removals/disables suppress later delivery, destroyed recipients receive nothing, and Scene/world disposal clears without synthetic exits. Response is committed before callbacks; callback failures do not roll positions back. A bounded iteration count cannot solve all stacks, narrow gaps or interlocking bodies. This is positional depenetration, not a force/impulse/angular physics simulator; discrete tunneling remains possible. See [API contracts](api/collision.md#trigger-and-solid-contacts) for ordering, pair combinations, mutation and numeric limits.

CollisionWorld chooses X or Y at each geometry capture. For each axis it divides the sum of projected AABB lengths (each extended by contact tolerance) by the total span plus tolerance. It sorts once on the lower ratio, preferring X on ties. The narrow phase keeps the original X ordering and the solver and events keep discovery order. Outliers can mislead the estimate and dense scenes can still require quadratic work. Trigger-only worlds skip response iterations. See the [broad-phase comparison](../benchmarks/performance.md).

CameraFollow is a host-independent world-space helper with zoom-aware bounds and optional exponential smoothing. Applications call it after response, normally from Scene.onUpdate. It does not add renderer/Scene dependencies or special Engine behavior. Signal Run updates tracking immediately on zoom changes to keep rendered and converted pointer coordinates coherent.

## Events, timers and cleanup

Events are optional typed tokens with identity independent of their debugging name. Delivery is synchronous and registration-ordered. A dispatch snapshots listeners: additions wait until the next dispatch; unsubscriptions/disposal take effect immediately. Different events may nest depth-first. Recursively emitting the same token on the same bus is rejected. Every eligible handler runs despite errors; failures are aggregated and rethrown to the emitter. Promise-returning handlers are diagnosed with EVENT_ASYNC_HANDLER; their rejections are consumed to prevent an unhandled rejection, and delivery continues. Async tasks must be explicitly owned outside the handler.

Scene/Actor/Component local buses are allocated lazily. Local bus disposal removes every listener. A subscription on any external bus can name a Scene/Actor/Component as its owner; manual unsubscription removes the ownership callback too. There is no global Game bus because no current use case requires global routing; applications may explicitly own an EventBus or Lifetime.

Scene.after/every use simulation seconds, never host timers. They run only when their Scene steps. Repeating timers deliver at most once per step, drop missed repetitions and preserve the fractional interval remainder; zero-delay one-shots fire on the next step. Timer eligibility is captured before logical Action callbacks and all Scene update phases. Timers added during components, contacts, timers or Scene callbacks wait until the next step. Actor/Component ownership optionally cancels timers on destruction; enable/disable does not pause timers. Timer handler failures are aggregated after other due callbacks run.

Disposal is idempotent. All registered cleanup runs even after failures. Scene disposal cancels both Tween clocks, timers and its event bus, destroys Actors/components, then runs Scene cleanup in reverse registration order. Actors run owned cleanup, close their bus and destroy Components in reverse attachment order. Components release their owned subscriptions/bus and invoke onDestroy. A cleanup registration returns a function that unregisters it; that function does not invoke cleanup.

## Coordinates, Camera, Viewport and DPI

WorldPoint is a location in game units. ScreenPoint is a host-local CSS-pixel location. Viewport is an offset rectangle in that host. LogicalResolution is the nominal view extent (800×450 by default), independent of canvas backing pixels. PhysicalPoint is a DPR-scaled screen location; physical pixels are owned by the renderer.

Camera.x/y specify the nominal visible extent's top-left world coordinate; zoom is centered on that extent. Default Camera (0,0,1) reproduces the original view. Fit uses the smaller viewport/logical scale with centered bars; Fill uses the larger scale and clips; Adaptive uses viewport CSS dimensions as logical extent. Zoom multiplies scale without moving the clip rectangle. DOM UI reflows over the whole host and is unaffected by Camera or world aspect.

Pure createViewTransform/worldToScreen/screenToWorld functions provide an invertible mapping. Fit clips to the fitted logical rectangle, while Fill/Adaptive clip to the viewport. Game.pointerToWorld converts client coordinates into host-local screen coordinates before applying the inverse, accounting for the host's bounding rectangle scaling. Outside points are still convertible; containsScreenPoint checks visible bounds when required.

The Web renderer defaults to min(devicePixelRatio, 2), configurable by pixelRatio. It detects ratio changes and resizes backing buffers independently of logical resolution and Camera. A single Camera/Viewport is implemented; projection values and renderer contracts do not rely on process-global camera state.

## Presentation resources

Pixi presentations reconcile membership when a Renderable, TilemapLayer or GeometryTilemapLayer joins or leaves a Scene. CollisionWorld tracks Collider and TilemapLayer membership independently. Each Renderable has an independent validated revision for display state and immutable source descriptions. Transform/enable/visibility/opacity/depth are read each render; relevant changes alone rebuild ordering. Equal depths preserve Actor insertion order. Changed shape geometry/fill redraws existing Graphics, image replacement reuses Sprite, and unchanged geometry is not rebuilt. Tint/layout changes do not reload images.

PixiRenderer projects the padded view clip into world space once per draw. Renderables fully outside that region skip visible display updates. Rotated objects use conservative bounds. Re-entry applies the current transform and opacity. The renderer still scans membership and maintains image loading, readiness and ownership. The Web package preserves internal modules for tree shaking, so a named Grid import can omit PixiJS in a production bundle. The entry still imports the Web stylesheet.

The asset store needs image dimensions and a release contract. The renderer checks for a native Pixi texture when cropping a frame or assigning a sprite. Public Web declarations therefore do not pull in the PixiJS declaration graph.

Visuals distinguish requested source/generation, committed display, and independently acquired image lease. Pending replacements retain the previous image or shape. Supersession cancels obsolete consumers; generation, current-source and lifecycle checks reject late results. Runtime failures retain the old display without stopping logical updates. Ready follows latest synchronized requests, rejects current errors without waiting for unrelated loads, and wakes on removal/disposal. Failed staged preparation disposes the candidate and retains the active Scene. [Live rendering](./specs/rendering.md) specifies defaults, waits and migration.

Actor/Component disposal cancels its pending use and releases its display/image lease; Scene and Game dispose staged/active presentations. A Renderer-local live-reference cache coalesces resolved image URLs across Visuals and overlapping Scene presentations. Each consumer has an idempotent lease; only final release aborts a pending load or destroys the shared Texture/TextureSource. Pending replacements retain independent committed old-image leases. Failed entries are evicted; late abandoned results release themselves without affecting newer entries. Images bypass Pixi's global cache. Diagnostics distinguish Visuals, pending/committed references, unique entries/loads and owned Texture objects, not GPU bytes. Graphics contexts and clipping masks are explicitly destroyed; another live Game's resources remain independent.


DOM UI continues to use native Flexbox/Grid, textContent, focusable buttons and selective label subscriptions. The overlay has pointer-events disabled in empty space; visible controls/panels opt in. Canvas UI uses a Runtime model and bounded Flex subset; no layout runtime dependency, telemetry or mandatory editor is introduced.

UI construction is transactional: a partial mount releases prior subscriptions and listeners before rethrowing. Unmount aborts button tasks and releases held pointer/keyboard controls. Late asynchronous UI or renderer cleanup failures reach the observer without preventing other teardown. A render failure after presentation commit disposes the Game; before-commit setup failures preserve the previous presentation.

## Official site and future transport

The official site is build tooling, not an engine dependency: existing Vite plus build-time Markdown conversion emits static pages and independently built sample documents. Sample bootstrapping owns pagehide/disposal and startup diagnostics outside Runtime. Japanese and English consumer guides have paired routes. API/lifecycle contracts are distinguished from internal implementation/performance records.

Code-first means coherent, understandable and maintainable composition, not shortest syntax. High-level defaults and low-level access coexist, and typed events remain optional. Blockfall expresses its grid rules with ordinary game logic rather than mandatory physical Colliders. Prism Raid uses circle Triggers beneath Triangle visuals; enemy patterns, firing, damage and waves remain game-owned Components and state. Circle/box approximations are sufficient where game feel permits; exact contours are not a requirement.

Static hosting is independent from network capability. Standalone samples need no external game service after delivery. Future transport, simulation location and state authority must be separate decisions; P2P, player-hosted and dedicated-server designs are candidates, not implemented APIs. DOM-free simulation must remain reusable without committing to a transport.

## Controlled execution

Engine owns a standalone RandomManager. Exact named streams derive seeds independently of lookup order; Scene replacement retains consumption and Engine disposal closes every handle. Random snapshots inspect seed/state/calls and do not restore arbitrary game state.

ReplayRecorder/ReplayPlayer attach one optional execution driver. With no driver, Engine does not capture replay frames or random snapshots. Capture occurs after all Action frames are frozen and before any input callback, preserving Button transitions and pause controls. Playback supplies validated logical frames at that same boundary and excludes live contributions. Controller IDs disambiguate repeated Action names. Initial support requires a fresh Engine and one Scene; unsupported replacement is rejected before commit. Data persistence remains outside Runtime.

FixedStepRunner is a small host-time accumulator; Web can opt into it while preserving variable RAF stepping. Replay pacing consumes recorded deltas with bounded work and never discards recorded steps. Neither helper is a universal determinism, interpolation or save-state system. [Random / Replay contracts](./specs/replay.md) describe ownership, pause boundaries, limits and reproducibility conditions.

## Sprite frames and playback

SpriteSheet contains only immutable image/frame metadata; SpriteAnimation copies clip definitions and owns one Actor playback cursor in LateUpdate. It writes Renderable.source while playing and preserves other appearance properties. Web resolves decoded image bounds and caches crop Texture views in the existing SharedImages entry; the final image lease destroys views before releasing their shared base source. Source-generation, retained-display and readiness semantics remain unchanged. [Sprite contracts](./specs/sprites.md) define timing, failure and manual-source interaction.

## Tilemap placements

Tilemap.place(scene) uses an internal Actor and passive TilemapLayer to reuse ownership while preserving a separate map.get(x,y) API. Data is a copied private Grid; presentations subscribe to cell invalidation and remove subscriptions/resources with their existing lifetimes. A dedicated tilemap-visual module owns only visible-cell Sprites and a sheet lease. Draw groups share Renderable ordering; inverse ViewTransform.clip supplies culling. [Design comparison](../archive/tilemap-design.md) records ownership/rendering alternatives. Optional [Tilemap collision](./specs/tilemap-collision.md) is synchronous Runtime data, queried by the existing CollisionWorld. Actor and tile pairs share policy/filter, narrow phase, response, observation, ordered delivery and lifetime machinery. Separate typed public event families preserve Actor Contact without target branching. Equal-policy neighbor features suppress internal tile response seams; there is no new Scene registry or collision scheduler.

## Canvas UI host integration

UI emits a targeted semantic change for button names. Web applies it to the matching native mirror. Web also owns the conversion of PCM into a scoped AudioBuffer. Neither native controls nor browser audio types cross into Runtime.

Canvas UI is a Runtime-owned logical tree, not Actors or Components. A Scene or plain Lifetime owns its synchronous state. The Game stages one root alongside DOM UI and visual preparation; the Pixi presentation mounts above the world at commit. A Runtime PointerRouting instance owns gestures; one DOM capture-phase adapter supplies browser input, with a ScenePointer world bus and Canvas node buses. Down fixes the receiver; invalidated gesture IDs remain suppressed through physical release. Independent ActionSources remain the only standard logical gameplay path. Native button mirrors provide scoped focus/keyboard semantics without duplicating pointer dispatch. Runtime RendererPort has no DOM/UI type dependency. [Canvas contracts](./specs/canvas-ui.md) specify the Flex subset, dirty root invalidation and resource lifetime.

Each mounted `CanvasVisual` coordinates layout invalidation and lifetime. `CanvasTextMeasure` supplies the bounded width cache used by layout. `CanvasFrames` resolves a full or subtree-only `CanvasFrame` containing logical boxes, clipping, inherited presentation state, content order and post-subtree scrollbar layers. `CanvasPaint` owns the Pixi subtree and texture cache. `CanvasMirror` owns browser listeners, focus traversal, semantic buttons and native editors. Each consumes the same frame and releases its own resources. A staged presentation has no host listeners.

Runtime records input order and groups rectangles while arranging the UI. `CanvasVirtualList` owns only a fixed-height window of row trees. Its packed bounds skip ranges of rectangles while preserving paint order. Tests for a candidate still apply its current ancestor clips and input state. The Web mirror uses an independent instance of the same rectangle index for the later surfaces that can cover a native editor. A node mutation describes its scope. Input-only commands can release captures without dirtying either renderer. Ordinary geometry changes preserve order. A fixed-size parent can isolate layout. Movement refits the affected ranges. A change in membership rebuilds the order.

`PointerRouting` owns a single active capture per pointer ID. The receiver is a world channel, Canvas press, virtual target or scroll drag. A Canvas press can transfer to a scroller on its original hit path. The capture identity survives that transfer. Independent hold and hover state allow simultaneous pointers and keyboard contributions. Release checks identity after user callbacks, including a synchronous change of Scene or reuse of an ID.

## Core modules and additional Hosts

[Core modules and Host contracts](host-boundary.md) describes the checked internal dependencies, portable UI state/layout/input flow, cancellation migration, renderer/Host/target distinction and concrete Host implementation steps. [Work reports](../work-reports/README.md) preserve implementation and verification checkpoints.

Canvas Checkbox/Slider use a small optional control port and typed value-node foundation within the existing UI tree. Runtime owns immediate values, notifications, range validation, focus and pointer arbitration; Web owns paint/font metrics and native ARIA mirrors. Select/TextInput/NumberInput reuse the value foundation with generation-checked native sessions and separate accepted values/drafts. Web owns native popup/caret/selection/clipboard/composition presentation; idle text and control backgrounds remain Canvas-rendered. [Canvas controls](./specs/canvas-controls.md) and [native editing contracts](./specs/text-input-design.md) define implemented scope and OS IME verification limits.

## Numeric animation clocks

Generic Tween/Easing lives in `@simpludify/time` and depends only on diagnostics/Lifetime. Scene owns lazy simulation and presentation schedulers. Simulation eligibility is captured before input and advances after contacts, before timers. Web feeds presentation seconds once per visible capped frame, including Engine pause; resize/layout does not advance clocks. Display time is independent of fixed/replay simulation. Actor adapters grant Renderable-only capabilities; UI adapters grant projected translation/opacity or Slider value/display capabilities. Canonical target/key claims span clocks, and synchronous lifetime/invalidation cleanup precedes callbacks. See [Tween contracts](./specs/tween.md).

## Polygon tilings

[TileGeometry](./specs/tile-geometry.md) computes immutable local tilings without storage or ownership. GeometryTilemap copies Grid color data and places one passive Actor/Component, reusing Scene lifetime and renderer depth ordering. Its Web Graphics presentation subscribes to changed indices and retains visible cells only. Existing textured Tilemap and optional collision indexing remain separate; no polygon physics, texture-mask ownership or new scheduler is introduced.

A Web `Game.bindViewport(ui, node)` binding connects a dedicated resolved Canvas layout slot to the world projection. The Game reads UI geometry before world rendering and pointer conversion; Core layout still has no knowledge of cameras or browser viewports. UI units become host CSS pixels via UI scale, while DPR remains presentation-only. UI/node lifetime releases the binding, staged bindings do not affect the active presentation, and empty regions produce a zero world clip with a finite internal transform. This API has been published since v0.1.2.

Web GamepadInput registers a DOM-free InputAdapter port with InputSystem. Each live input boundary samples devices before freezing all Action frames; Replay skips live adapters. Adapter reset joins the existing silent pause/resume/Scene clear, while individual Source gating preserves ordinary release edges. Gamepad bindings contribute through existing ActionSources; no player/Controller hierarchy or transport enters Runtime.

## Virtual pointer devices

A ScenePointer may own one VirtualInput target provider. It supplies portable VirtualStick/VirtualButton models behind Canvas UI and before world routing. PointerRouting remains the single capture map: UI targets retain their existing scroll/control semantics, while virtual targets keep their down-time identity until release/cancel. Models use controller-owned ActionSources and register the existing InputAdapter reset port. There is no second gameplay Controller or DOM event layer.

Activation geometry resolves in host CSS-pixel viewport space; built-in overlap checks and conservative custom bounds reject same-priority ambiguity before committing a new layout. Core holds values/elapsed presentation time and declares screen-space paint state. Web Game resolves layout-bound viewports, advances holds on its presentation clock and owns a Pixi virtual-input presentation below Canvas UI. Visibility does not gate source writes. Input/lifetime interruption clears contributions and suppresses old physical IDs. Custom RendererPorts can implement the optional prepareVirtualInput presentation capability; Core lifecycle and renderer ports remain host independent.


## Common bindings and capture

ActionController retains the configuration/composition path. Optional mouse/gamepad data extends ActionBinding; Web gamepad sources follow it or retain explicit legacy bindings. Existing PointerRouting owns mouse gestures; bindings observe world masks only. Portable InputCapture owns session state, result and lifetime. The Game-owned observer neutral-arms keys/buttons, shares the pad poll and gates live adapters. Scene/input reset cancels sessions; explicit program Source values remain available. See [contracts](./specs/input-bindings.md).

## Clock boundaries

Source timestamps belong to the live input adapter. Controller composition preserves the time of each logical Button change through capture. The portable Action frame intentionally omits device time. TimeMapping performs a pure, affine conversion between explicitly sampled clocks. The browser host owns the Web Audio sample, source scheduling and cleanup. Audio time advances independently of capped simulation steps, so simulation pause and voice pause remain separate operations.
