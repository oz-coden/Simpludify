# Rendering and cameras

[API index](../api.md) · Projection, sprites, tweens and masks

## Camera and coordinate spaces

<!-- playground: 6 -->
```ts
import {
  Camera,
  createViewTransform,
  worldPoint,
  worldToScreen,
  screenToWorld,
} from "@simpludify/runtime";
const camera = new Camera({ x: 100, y: 50, zoom: 2 });
const view = createViewTransform({
  viewport: { x: 20, y: 30, width: 800, height: 450 },
  resolution: { width: 800, height: 450 },
  camera,
});
const screen = worldToScreen(view, worldPoint(500, 275));
const world = screenToWorld(view, screen);
```

WorldPoint, ScreenPoint and PhysicalPoint carry a space tag so accidental cross-space calls fail typechecking. worldPoint/screenPoint construct finite coordinates. Screen units are host-local CSS pixels; Viewport x/y offset is included. LogicalResolution is a nominal extent, not a backing-buffer dimension. Camera x/y are the nominal view's top-left world coordinates; zoom is centered on that extent. Camera defaults to (0,0,1) and rejects nonfinite positions/nonpositive zoom.

Aspect.Fit preserves ratio with centered bars and clips to the fitted rectangle. Fill preserves ratio and crops to the viewport. Adaptive uses the viewport CSS size as logical extent. containsScreenPoint(view, point) checks visible clip bounds. screenToPhysical(point, dpr) scales only presentation pixels; DPR never belongs in world/screen conversion.

Game.camera is mutable. Game.view returns the current cached projection; worldToScreen/screenToWorld methods use it. Game.pointerToWorld({clientX,clientY}) accounts for host bounds/scaling and returns WorldPoint. It converts outside points too; call containsScreenPoint if clicks in bars must be ignored. Game.setViewport(rect) selects a fixed CSS rectangle; setViewport() restores full-host tracking. The overlay remains responsive across the whole host and is unaffected by Camera. Custom fixed CSS positioning can clip independently.

### CameraFollow

`new CameraFollow(camera, { resolution?, bounds?, responsiveness? })` supplies optional world-space tracking. resolution defaults to 800×450; bounds is an optional world rectangle; responsiveness defaults to 0 (immediate). `follow.update(target, seconds)` follows a finite x/y point and rejects negative/nonfinite time. Call it after response, for example from Scene.onUpdate, so it tracks the corrected position. It owns no subscriptions, Scene or host resources. Match resolution to the Game's logical extent; Adaptive layouts must supply their actual logical extent.

The view's center follows the target, clamped using camera.zoom so visible edges remain within bounds when possible. If the world is smaller than the visible extent, it is centered. Positive responsiveness uses exponential smoothing per simulation second, with no per-frame target allocation. Zero snaps even for a zero-duration update. On zoom changes, update the follower immediately if pointer conversion must use the newly clamped camera before the next simulation step. Pixel ratio is never part of tracking. Signal Run demonstrates bounded zoom/follow using the public API.

## SpriteSheet and SpriteAnimation

[Sprite contracts and examples](../specs/sprites.md) define grid/named/rectangular image sources, simulation-time playback, Renderable source ownership, deferred bounds checking and shared crop/source cleanup. Both APIs are exported by Runtime and Web. SpriteAnimation requires Renderable, runs in LateUpdate, and does not add host timers or an asynchronous Core lifecycle.

## Tween and display animation

[Numeric Tween reference](../specs/tween.md) defines Tween, Easing, TweenScheduler, Playback, Scene/Game clocks, actorTween, canvasTween and sliderTween. All are exported by Runtime and Web. Renderable draw offsets, relative rotation/scale and Canvas presentation are independent of world physics and Flex layout. Existing SpriteAnimation remains the source/frame player. Custom Hosts supply explicit display seconds through Scene.advancePresentation; Web supplies them automatically.

## World-space rendering masks and input activity

`game.setWorldMask(regions, scene?)` clips world visuals to the union of rectangles, circles and simple polygons. The Pixi WebGL and Canvas2D renderers use the same camera projection for the world and mask. Coordinates remain in world units across camera moves, zoom, resizing and DPR changes. An empty array hides the world. Call `game.setWorldMask()` to restore normal rendering. Pass the Scene from its factory when configuring a staged Scene.

```ts verify
import {
  Actor,
  Game,
  Renderable,
  Transform,
  type WorldMaskRegion,
} from "@simpludify/web";

const game = new Game<"arena">();
game.scene("arena", ({ scene, add }) => {
  const terrain = add(new Actor());
  terrain.add(new Transform({ x: 200, y: 150 }));
  terrain.add(new Renderable({ width: 400, height: 300, color: 0x638ce6 }));
  const regions: WorldMaskRegion[] = [
    { kind: "circle", x: 140, y: 140, radius: 65 },
    { kind: "rectangle", x: 220, y: 95, width: 100, height: 90 },
    {
      kind: "polygon",
      points: [
        { x: 315, y: 215 },
        { x: 390, y: 245 },
        { x: 330, y: 280 },
      ],
    },
  ];
  game.setWorldMask(regions, scene);
});
await game.run("arena");
console.log(game.lastInputDevice ?? "No input yet");
```

Game validates and copies the region data before passing it to the renderer. Set a fresh mask when its shape changes. The mask affects world visuals including Tilemaps. It leaves the background, DOM and Canvas UI, hit testing and simulation alone. Retained Scenes keep their mask settings. Simple polygons can be concave. Use non-self-intersecting outlines without holes. The API provides a binary intersection with the viewport and a union within it. Per-layer, inverse and soft masks are outside this API.

`game.lastInputDevice` is a read-only value of type `ActiveInputDevice | undefined`. It starts unset. Accepted bound keydowns record `"keyboard"`. A routed mouse press or scroll records `"mouse"`, as does movement of at least eight logical screen pixels on the focused world surface. An accepted touch gesture start records `"touch"`. Release, cancel and touch motion do not switch devices. A neutral-armed, enabled gamepad binding records `"gamepad"` on a button activation or when an axis reaches 0.12 after its binding dead zone. A sustained actuation does not repeatedly claim the device. Focus loss and disconnection clear held input while retaining the last observation. Inactive bindings, key repeat, text editing, program Action sources and replay do not report activity. Read the value wherever the game chooses its own input prompts.

## Render callbacks

`game.onBeforeRender(callback)` runs before projection and the on-demand check. Use it to adjust the viewport or camera. `game.onAfterRender(view => …)` runs after a submitted draw with the same view. It does not wait for GPU completion. Both return an unsubscribe function. A changed viewport during a callback cannot recursively draw. Use `requestRender()` for later changes.

Scene setup offers the same methods on its context. Order is Game before, active scene before, draw, active scene after, Game after. Retained scenes suspend callbacks while inactive. Disposal removes them. Registrations join the next invocation of their phase and removal takes effect immediately. Hooks are synchronous, can run at startup or resize, and do not correspond one-to-one to simulation steps. Exceptions propagate to the surrounding startup, frame or explicit render operation.
