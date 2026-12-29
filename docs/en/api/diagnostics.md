# Diagnostics and extensions

[API index](../api.md) · Log subscriptions, renderer ports and error handling

Since v0.4.0, subscribe to `game.logger` before startup in place of `GameOptions.onError`. See the [migration guide](../migrate-0.2.0.md) for earlier changes to assets, scene retention and diagnostics.

## Logger and diagnostics

`game.logger` provides `debug`, `info`, `warn` and `error`. Pass `logging: { console: false }` to `new Game()` to disable the Console sink. `minimumLevel` limits the sink to that level and above, and `deduplicate: false` shows every repeated entry. The default sink suppresses consecutive comparable entries with the same level, message and diagnostic data.

`game.logger.subscribe(handler, owner?)` receives every top-level diagnostic regardless of those settings. It returns an unsubscribe function and can follow a `LifetimeOwner`. Diagnostic callbacks must return promptly. Errors from callbacks and synchronous recursive logging are isolated. The logger retains no history.

Engine diagnostics can include `code`, `source`, `fatal`, `details` and the original `cause`. A fatal Game diagnostic indicates a terminal Game failure. Recoverable reports include failures returned to the caller while the current Scene remains active. Logging at error level leaves execution policy to the caller. Engine Console and alert output use safe summaries. The source tree removes `GameOptions.onError`. Subscribe before startup and handle rejections from `run()`, `changeScene()` and `whenReady()` at their call sites. The following subscription also receives preparation errors. Filter on `source` if those are handled separately.

```ts verify
import { Game } from "@simpludify/web";

const game = new Game({ logging: { console: false } });
game.logger.subscribe((entry) => {
  if (entry.level === "error")
    console.error(entry.source, entry.cause ?? entry.message);
});
await game.run();
```

## Renderer ports, diagnostics and migration

RendererPort exposes init(), prepare(scene), resize(cssWidth, cssHeight, dpr) and dispose(). PreparedScene exposes render(view), optional ready() and dispose(). Rendering reads live state; custom adapters must handle cancellation, structural changes and idempotent cleanup. PixiRenderer shares images by resolved URL within the Renderer; Visuals retain independent appearance and pending/committed leases. Final release aborts loading or destroys the shared Texture/TextureSource. Diagnostics returns presentations, visuals, textures, imageReferences, imageEntries and pendingImages on demand; pendingImages counts unique underlying loads, not waiting Visuals. See [sharing, URL identity and readiness](../specs/rendering.md).

`WebRendererPort` extends the Runtime contract with optional presentation methods and `whenReleased()` for asynchronous release completion. Implement `prepareCanvasUI(ui, routing)` for Canvas UI and `prepareVirtualInput(input)` for visible virtual controls. Each returns a presentation disposed on unmount. Canvas layout uses host-local CSS pixels. Implement `setWorldMask(scene, regions?)` to accept validated copies of regions and preserve the setting across Scene retention. A missing capability raises `RENDERER_CAPABILITY` when requested.

EngineError carries code/message/details and toJSON. Ownership/state diagnostics include ACTOR_OWNERSHIP, DUPLICATE_ACTOR, COMPONENT_OWNERSHIP, COMPONENT_MISSING, COMPONENT_DUPLICATE, COMPONENT_CYCLE, COMPONENT_REQUIRED, COMPONENT_PHASE, SCENE_STATE, SCENE_OWNERSHIP, TRANSITION_REENTRANT, STEP_REENTRANT and EVENT_REENTRANT. Disposed scopes reject new resource acquisition. User errors remain ordinary Errors/AggregateErrors. See architecture for commit-time error semantics.

This experimental revision intentionally removes obsolete storage APIs:

| Previous API                                          | Current API / reason                                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| CharacterState plain object                           | CharacterActor composition preset; custom objects use Actor + Components                   |
| Scene.characters / Scene.seal                         | Scene.actors with dynamic membership; no sealed roster                                     |
| Character direct keys/speed/size/color/sprite fields  | inject an ActionReader; get/require Motion or Renderable; x/y convenience accessors remain |
| snapshot().characters                                 | snapshot().actors with optional transform                                                  |
| GameOptions.world                                     | resolution + aspect + camera + viewport, separated by responsibility                       |
| viewTransform / WorldView                             | createViewTransform with explicit logical resolution, camera and viewport                  |
| Renderer.prepare(characterList), resize(...worldView) | prepare(scene), resize(cssWidth,cssHeight,dpr), render(view)                               |

This experimental revision also removes InputState, InputSource, InputReader, KeyMap/KeyMaps, Movement and KeyboardController. Character now accepts an explicit Axis2D ActionReader. UpdateContext no longer contains raw input. See `examples/composition` for a runnable game exercising custom Components, typed events, scoped timers/listeners, spawning, removal and Camera zoom.
