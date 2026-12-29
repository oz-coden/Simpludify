# Game, Scenes and runtime

[API index](../api.md) · Startup, events, timers, retention and headless execution

Use `@simpludify/runtime` for portable input. [Typed Action input](../specs/action-input.md) defines logical buttons/axes, key bindings, source composition and input boundaries. `@simpludify/web` re-exports Runtime and supplies Game, PixiRenderer, browser input, DOM UI and scoped default CSS. All mode objects export corresponding union types. Check [compatibility](../compatibility.md) for published versions.

`@simpludify/core` runs scenes, actors, components, timers and fixed steps. Its only SDK dependencies are Foundation, Scene and Time. Use `createHeadlessEngine()` or `new Engine()` for a minimal simulation. The optional `input` port belongs to the engine and is disposed with it.

For the portable APIs previously exported by Core 0.10, change the direct dependency and imports to `@simpludify/runtime`. Its `createDefaultEngine({ seed: 42 })` and `new Engine({ seed: 42 })` add input, seeded random streams and detailed snapshots. Replay uses this standard engine. Browser games keep `new Game()` from `@simpludify/web`.

Call `engine.use(install)` before the first step. Each synchronous installer receives the engine and returns a cleanup callback. Disposal runs callbacks once in reverse installation order.

Stepping during installation is rejected. Even when initially paused, the first step activates the Scene before input. A resume action can then run updates and timers on that step. An `onDeactivate` hook added during deactivation first runs on the next deactivation.

## Minimal game and defaults

```ts verify
import {
  Action,
  Character,
  defineActions,
  Game,
  KeyboardBindings,
} from "@simpludify/web";

const parent = document.querySelector<HTMLElement>("#app");
if (!parent) throw new Error("Missing #app");
const game = new Game({ parent });
const Actions = defineActions({ Move: Action.axis2D() });
const controls = game.actions(Actions, { Move: KeyboardBindings.WASD });
game.add(Character({ movement: controls.reader(Actions.Move) }));
await game.run();
```

Click or Tab into the game host to use movement keys. Game does not autofocus. Without parent, the host is appended to document.body; give the parent/page a height for full-screen layout. Default host CSS is 100% width/height with a 20rem minimum height. Engine-owned buttons consume activation/navigation keys and permit unrelated gameplay bindings; native text/number/select editing owns its keys and clears browser movement. Tab navigates UI/page order. See [keyboard priority and focus](../specs/canvas-ui.md#keyboard-and-accessibility-scope). Call game.dispose when removing it.

For a compact board in the **unreleased source build**, give the parent a height or an aspect ratio and set `--s-min-height: 0` on it. For example, `#board { width: 100%; aspect-ratio: 10 / 7; --s-min-height: 0; }` allows a 300 px wide board to be 210 px tall even with large text. The host follows the parent's content box. Logical resolution, aspect fitting and pixel density remain independent. Without a height or aspect ratio, removing the minimum can collapse the host.

| Game option    | Default                       | Meaning                                                                              |
| -------------- | ----------------------------- | ------------------------------------------------------------------------------------ |
| parent         | document.body                 | Existing parent; only the Game-owned child is removed                                |
| resolution     | `{ width: 800, height: 450 }` | Positive nominal logical view extent                                                 |
| aspect         | Aspect.Fit                    | Fit / Fill / Adaptive world presentation                                             |
| camera         | `new Camera()`                | Mutable x/y world origin and positive zoom                                           |
| viewport       | full host                     | Explicit host-local CSS-pixel rectangle, including x/y offset                        |
| pixelRatio     | min(devicePixelRatio, 2)      | Positive physical backing-buffer density; independent of world units                 |
| theme          | Theme.Dark                    | Dark or Light semantic tokens                                                        |
| tokens         | no overrides                  | Partial background/surface/text/muted/accent/font overrides                          |
| seed           | automatic                     | Optional validated uint32 initial seed                                               |
| maxDelta       | 0.05 seconds                  | Elapsed time cap before applying speed in variable-step mode                         |
| speed          | 1                             | Positive live simulation multiplier. Presentation and replay use separate clocks.    |
| fixedStep      | omitted (variable)            | Pass `{}` for 1/60 s per step, at most 8 steps and 0.25 s of incoming time per frame |
| renderMode     | `RenderMode.Continuous`       | [Render modes](grid.md) include continuous, on-demand and event-driven (unreleased)  |
| sceneRetention | `"dispose"`                   | Each Scene registration can override this with `retention`                           |
| assets         | `cacheEntries: 16`            | [Idle resource capacity](audio.md). With 0, the last release evicts the resource.    |
| renderer       | PixiRenderer factory          | Receives the owned HTMLElement and returns a WebRendererPort                         |
| frames         | RAF driver                    | FrameDriver request/cancel; callbacks must be asynchronous                           |
| logging        | `{ console: true }`           | Configures the Console sink independently of diagnostic subscriptions                |

`Game.gamepads` is the owned GamepadInput adapter. `bind(controller,{index,bindings?,deadZone?,mapping?})` returns a controller-owned GamepadSource with enabled/clear/dispose, assign and rebind. Device snapshots and onChange expose browser facts separately from inferred button labels. See the [gamepad API](../specs/gamepads.md). `ActionSource.enabled`, `KeyboardSource.enabled` and per-controller `keyboardEnabled` gate existing input paths without replacing readers/Actors. See [source contracts](../specs/action-input.md#source-gating-and-gamepads).

Game.add(actor) returns the same Actor and works both before run and during execution. Game.remove(actorOrId) destroys a member of the current Scene and returns whether it existed. During preparation of another Scene these methods still target the current Scene; use the staged context's add/scene for the candidate.

Game.scene(id, setup) registers a unique factory. `Game<'menu' | 'play'>` restricts IDs at compile time. The factory receives a `SceneContext`. Access the Scene and assets with `scene`, `assets` and `signal`. Use `add`, `ui` and `canvasUI` for content, `actions`, `pointer` and `virtualInput` for input, and `tweens` or `presentationTweens` for animation. Lifecycle hooks are `onUpdate`, `onActivate`, `onDeactivate` and `onDispose`. Async setup is allowed; use signal for cancellable work and register cleanup before awaiting. run(id?) returns a shared startup Promise; await it before changeScene. changeScene(id) returns a readiness Promise, coalesces consecutive identical pending requests, queues different IDs and creates a fresh Scene after a completed reload by default. A registration can opt into retention. Before-commit setup/asset failures preserve the current scene. Lifecycle callback errors are reported after commit while retaining the new scene. Game.dispose is synchronous and idempotent; it promptly rejects outstanding navigation.

`Game.bindViewport(ui, node): () => void` binds the mounted Game-owned Canvas UI's dedicated layout region to the world viewport. It applies resolved bounds × UI scale in CSS pixels before drawing and pointer conversion, independent of DPR and logical resolution. The existing aspect/camera projection remains in effect. One binding per UI; replacement is safe and the returned unbind is idempotent. UI/region disposal unbinds. Staged UI does not affect the current Scene. `setViewport` maintains the manual fallback restored on unbind. Hidden/disabled/zero-size regions clip world paint/input completely; conversions in that empty region have no visible-world meaning. Use an unscrolled dedicated slot; this is not an arbitrary nested mask. See the [integration lab](../../../examples/sdk-integration/README.md).

`game.dispose()` immediately detaches the host, stops input and frame scheduling, and releases owned Pixi resources. WebGL2 can issue its final context-loss request later. `await game.disposeAsync()` starts the same idempotent cleanup and also awaits the renderer's optional `whenReleased()` hook. The default renderer includes late initialization and the release request. This is not a physical GPU memory measurement. The WebGL2 adapter polls a fence with a zero timeout and yields between polls. Missing fences, failed waits or a ten-second polling deadline fall back to requesting loss. Browser throttling and the driver can delay completion. WebGL1 and Canvas2D use Pixi's ordinary teardown.

Game.whenReady synchronizes the captured current presentation, follows its latest observed requests and renders prepared state before resolving. Superseded/removed requests stop blocking; current failures reject promptly even with unrelated unfinished loads. Old displays survive runtime failures. Unmounting rejects the captured wait with `GAME_DISPOSED`, even if the Scene is retained. Disposing a candidate during setup or renderer preparation rejects its transition with `SCENE_DISPOSED` and unblocks the next request. This does not await independent navigation or future assignments. See [live rendering](../specs/rendering.md).

`fixedStep?: { step?, maxSteps?, maxFrameDelta? }` opts Web into bounded fixed stepping; variable stepping remains the default. `Game.playReplay(data, { scene, controllers, expectedMetadata? })` configures playback in the initial Scene factory, before the fresh Engine's first step; `stopReplay()` releases it. See the [complete contract and examples](../specs/replay.md).

## Scenes, events and timers

<!-- playground: 4 -->
```ts
import { Actor, defineEvent, Scene } from "@simpludify/runtime";
const Damage = defineEvent<{ amount: number }>("Damage");
const scene = new Scene("arena");
const actor = scene.add(new Actor());
const off = scene.events.on(Damage, ({ amount }) => console.log(amount), actor);
scene.events.emit(Damage, { amount: 2 });
off(); // also automatic when actor is destroyed
scene.after(1, () => console.log("one simulation second"), actor);
```

Scene state is Preparing → Ready → Active → Inactive → Disposed. markReady is synchronous; Engine.activate can mark a Preparing headless scene ready for convenience. Engine.step activates its default scene before the first update. Engine replacement disposes the old instance by default. Pass `{ previous: "retain" }` to `Engine.activate` to keep the outgoing instance for reactivation by the same Engine. A disposed Scene is terminal. Register onActivate before activation; UI layout is available after awaiting Web run/changeScene. onActivate/onDeactivate/onPostUpdate/onUpdate/onDispose register callbacks and return unregister functions; unregister does not invoke cleanup. Resource acquisition on disposed owners or inactive Scenes being discarded throws. Retained inactive Scenes can acquire owned resources. Initial default activation preserves synthetic input, and replacement clears it.

Scene.events, Actor.events and Component.events are lazy local buses. `new EventBus()` and `new Lifetime()` are available for explicitly application-owned scopes; dispose them yourself. `bus.on(token, handler, owner?)` returns idempotent unsubscribe. Disposing either the bus or optional owner removes the subscription. Same-name event tokens remain distinct. emit is synchronous and registration-ordered; additions during delivery wait for the next emit, while removal takes effect immediately. Different tokens can nest; the same token cannot recursively dispatch on the same bus. All eligible handlers run; failures are thrown as AggregateError. Promise-returning handlers produce EVENT_ASYNC_HANDLER; their rejections are consumed and the emitter receives an aggregate error. Own async work explicitly outside synchronous delivery.

scene.after(delay, callback, owner?) permits finite nonnegative seconds; zero fires next step. scene.every(interval, callback, owner?) requires positive seconds. Both return cancellation functions, run only on active scene steps and cancel with the scene/optional owner. Timer eligibility is captured at the Engine.step boundary before Action callbacks and all Scene update phases: timers registered during any update phase, contact delivery, timer callback or Scene.onUpdate first advance on the following step. Repeated timers fire at most once per step, dropping missed repetitions while preserving the fractional remainder of their scheduled interval. Actor/Component disable does not pause owner timers.

## Retained scenes

A Game defaults to disposing the outgoing Scene. Use `new Game({ sceneRetention: "retain" })` to keep registered Scenes by default. Override the policy for an individual factory with `game.scene(id, setup, { retention: "dispose" })` or `"retain"`.

When a retained Scene is inactive, its Actors, simulation timers, tweens, subscriptions and Asset scope remain owned. Its simulation, presentation and ordinary input stop, while pending Asset loads can complete. Returning to it runs activation hooks again and rebuilds the browser presentation from the same Scene models. Navigation to the already active retained Scene completes without restarting it. The default disposal policy still creates a fresh instance on each completed request. Game disposal releases every retained Scene.

## Headless execution

<!-- playground: 7 -->
```ts verify
import {
  Action,
  ActionController,
  Character,
  defineActions,
  Engine,
} from "@simpludify/runtime";
const engine = new Engine({ seed: 42 });
const Actions = defineActions({ Move: Action.axis2D() });
const controls = new ActionController(Actions, {
  scene: engine.scene,
  input: engine.input,
});
engine.scene.add(Character({ movement: controls.reader(Actions.Move) }));
const automatic = controls.createSource();
automatic.set(Actions.Move, { x: 1, y: 0 });
engine.step(1 / 60);
console.log(engine.snapshot().actors);
engine.dispose();
```

Engine.step takes finite nonnegative seconds without a cap. It captures all active ActionControllers before delivering any onPressed callbacks. UpdateContext supplies delta and scene; input dependencies are explicitly injected rather than read from a global raw frame. Read ActionController.value/button/events or inject a kind-typed reader into a Component. [Action input](../specs/action-input.md) defines buttons, axes, composition, binding changes, ownership and boundary semantics.

Engine.pause/resume and Web Game.pause/resume are idempotent. Paused steps capture Action input and dispatch onPressed controls but skip simulation unless resumed at that boundary. State changes clear held contributions and pending edges. Game continues rendering/DOM UI and resets its frame timestamp. Scene replacement clears input; disposal releases controllers and sources. Engine.random is an owned RandomManager with an actual initial seed and named independent streams. See [Random / Replay / fixed steps](../specs/replay.md). Engine.snapshot copies scene state, elapsed time, PRNG state, device-key diagnostics and generic Actor/Transform state. Logical state is available from controls.snapshot(); neither snapshot is a restorable custom-Component save format.

### Device adapters and text input

Game automatically owns one BrowserInput, routing focused physical KeyboardEvent.code values to **active Action bindings only**. Native controls/contenteditable and IME composition are excluded; blur/hiding/focus changes release the browser's contribution. No Actor/controller scan or independent raw movement reader remains. Touch and AI use controls.createSource(), never synthetic keyboard keys.

InputSystem.createKeyboardSource(owner?) is for implementing a keyboard adapter or testing physical bindings. It accepts only validated KeyCode values, is independently disposable and cannot read game state. InputSystem.snapshot() reports physical-key diagnostics; sourceCount counts device and logical handles. There is no implicit scripted source. InputSystem.clear() silently flushes all sources and pending edges while preserving live handles. InputSystem.keyDown and registration/capture methods are internal routing, not another gameplay input API. Do not attach a second BrowserInput to a Game; it already owns the adapter. Custom keys are ordinary Button Actions with bindings.

Text and IME commits use native input/textarea value, input and composition events, rather than KeyCode. See the working [typing recipe and current limitations](../specs/action-input.md#text-and-typing-games). Canvas text editing keeps logical draft/selection/composition contracts in Runtime and delegates native editing/IME to the Host. See [native editing contracts and verification limits](../specs/text-input-design.md).
