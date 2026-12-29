# Assets, audio and timing

[API index](../api.md) · Loading, seeking, waveforms, timed input and generated sounds

To play your first sound, start with the [button example](#play-a-generated-sound-from-an-icon-button). It generates a short click in memory and needs no file. For a recording, load an audio asset, await its readiness, then call `game.audio.play` from a user action. Keep the returned voice to inspect or change playback. [Timed input](#clock-mapping-and-timed-input) covers synchronizing controls with playback.

## Assets

`game.assets.load({ kind, url })` returns a stable handle immediately. Await `handle.ready` for the first usable result. Image handles expose `source` for `Renderable` and `source.url` for `SpriteSheet`. Use the `assets` scope provided by a Scene setup to tie ownership to that Scene. `game.assets.scope()` creates an explicitly disposable scope with the same API. Each scope returns one handle per kind and resolved URL. Different scopes share the resource, and each can release its handle independently. `handle.release()` releases one handle and `scope.dispose()` releases the scope. URLs are resolved against the Game’s initial document base URL. Explicit loads accept HTTP(S), data and blob URLs.

```ts
const hero = assets.load({ kind: "image", url: "./hero.png" });
await hero.ready;
actor.add(new Renderable({ source: hero.source }));
```

Configure `new Game({ assets: { cacheEntries, fallback } })` to control idle cache capacity and the custom image, audio and font fallback URLs. The default is 16, and 0 releases the last idle reference immediately. Visuals also hold their own references. Image load failures use the configured `assets.fallback.image` or an internal checkerboard. A JSON request rejects when no usable result exists. A recovered image updates visuals using the managed source, and a replacement that invalidates an in-use atlas frame is rejected before changing the current image. In the default renderer, an implicit URL and an explicit handle can share the initial image. Use the managed source for fallback and replacement notifications.

`handle.reload()` requests a replacement while keeping the current usable result. To retry an ordinary failure once, use `retry.once: "immediate"`, `{ delayMs }` or `{ until: promise }`. `retry.network` accepts zero to five extra attempts after network failures and HTTP 408, 429 or 5xx. The default load deadline is 30 seconds, including retry waits. Options are captured at the start of each request. An early rejection of the retry event is observed immediately and becomes the load failure only if that retry is needed. Joining work keeps the active request policy. An explicit reload replaces an ordinary load or background retry. Concurrent explicit reloads share the active reload. A usable fallback can resolve `ready` while retries continue. `ready` is the initial Promise for that handle. After a failure, await `reload()` to observe the new attempt. Subscribe with `handle.onChange(handler)` to follow committed generations. `value`, `status`, `error` and `loading` describe the current state.

Use `assets.progress`, `assets.onProgress(handler)` and `handle.progress` for loading UI. The game scope counts active assets across its scopes and counts each shared asset once. A scope can represent an independent batch. Completed entries include terminal failures and usable fallbacks. The loading count includes background retries. `onProgress` returns an unsubscribe callback.

## Audio and fonts

Use `game.assets.createPcm(source)` or a Scene's `context.assets.createPcm(source)` for generated effects. A `PcmSource` has an integer `sampleRate` from 8,000 to 96,000 Hz and `channels` containing 1–32 nonempty Float32Array buffers of equal length in playback order. Samples must be finite values in [−1, 1]. Invalid input throws `INVALID_VALUE` synchronously. Registration copies the samples so callers can reuse their arrays.

Each call returns a distinct, ready `AssetHandle<"audio">`. Its `url` is an opaque ID. `reload()` rejects with `INVALID_VALUE`. Playback retains its own reference. The last release skips the idle cache. Normal browser audio unlock rules still apply.

Audio and fonts use the same Asset scopes and handles. Load `kind: "audio"` for both music and effects. `game.audio.play(handle, options)` returns an independent playback with `pause()`, `resume()`, `stop()`, `volume`, `loop`, `state` and a `finished` Promise. A playback retains its own use of the decoded buffer. Set `owner: scene` or another lifetime to stop that playback on disposal. The Game owns playback by default. A retained Scene can keep playing while inactive.

```ts
const theme = game.assets.load({ kind: "audio", url: "./theme.ogg" });
const music = game.audio.play(theme, { group: "music", loop: true });
game.audio.group("music").volume = 0.6;
```

The `master` group controls all playback. `music` and `effects` are built in. Create a custom group with `game.audio.group(name, { parent, volume, maxVoices })`. Voice and group gain multiply. The default allows overlap. A group limit counts its live voices and descendants, including queued and paused voices. `play` also accepts an asset-wide `maxVoices` cap for the new request. When a cap is exceeded, the oldest matching playback finishes as `"replaced"`. `finished` resolves to `"ended"`, `"stopped"`, `"replaced"` or `"failed"`.

Playback requested before the browser allows sound remains pending. A trusted pointer or keyboard gesture on the Game attempts to resume the context. Call `game.audio.unlock()` from an external trusted control to resume it there. A missing audio asset can use a custom fallback URL or the built-in silence. Each playback selects the current buffer when it first starts. It keeps that buffer through pause and resume.

A `kind: "font"` Asset loads and registers a browser FontFace. Await the handle to use its font-family stack in Canvas node styles. `game.setFont(handle)` makes the font the default for the Game's DOM and Canvas UI and holds its own reference. Explicit node font families override it. Call `game.setFont()` to restore the Game theme font. Font failures use the configured font fallback or the browser's system font stack. Registration is removed when the final reference and its idle cache entry are released.

## Waveforms and playback controls

Web exports `waveformPeaks(buffer, bins, { offset?, duration?, channel? })`. Pass a decoded `AudioBuffer` from a ready audio handle. Each element of the new `Float32Array` is the largest absolute sample in one consecutive bucket. The default considers every channel independently. Select a zero-based channel to isolate it. Values keep the original scale, including peaks above 1. Compute the overview once per buffer or selection.

`bins` is a positive safe integer. The result has at most one bucket per selected frame. Offset defaults to 0 buffer seconds. The optional positive duration ends the selection at `offset + duration`, exclusive. Frame start times outside the buffer contribute nothing. An empty selection gives an empty array. Invalid options and nonfinite selected samples throw `INVALID_VALUE`.

`voice.position` reads the current buffer position in seconds on the audio device clock. It holds during delay and pause, wraps on loops and freezes at termination. Before buffer selection it reports the requested position capped by any fixed endpoint. Use `voice.timeline` for timestamped input and unwrapped time.

`voice.seek(seconds)` takes a finite, nonnegative buffer position. Invalid values throw `INVALID_VALUE` before any change. A playing voice reschedules the same buffer with a new source node. Pending and paused voices remember the target until scheduling. When scheduling, the current loop setting determines whether an offset at or beyond the end wraps or finishes the voice. A seek cannot restart a clip after the device reaches its end, even if its end notification is still queued. A seek preserves ownership, speed, remaining delay and the duration budget already consumed. Fades follow elapsed playing time and the updated end. Read a fresh `voice.timeline` after seeking. It starts a new segment anchored at the requested unwrapped position. The original `scheduled` promise still refers to the first schedule.

**Fixed playback endpoint (unreleased).** Use `game.audio.play(handle, { offset: 10, endAt: 15 })` to start at buffer second 10 and stop at 15 or the end of the buffer, whichever comes first. With a long enough buffer, seeking back to 12 leaves three buffer seconds to play, or six seconds at half speed. The initial offset allows earlier seeks. Seeking to or past the endpoint finishes the voice when scheduled and freezes its position at the endpoint.

`duration` counts cumulative buffer seconds played across seeks. Choose one of `endAt` and `duration` or omit both. `endAt` must be finite and greater than `offset` (default 0). Combining it with `duration` or looping, including setting `voice.loop = true` later, throws `INVALID_VALUE` before changing playback.

## Clock mapping and timed input

`TimeMapping` from Time, Core, Runtime and Web converts seconds on one clock to seconds on another. Construct it with `{ sourceTime, localTime, rate? }`. All numbers must be finite. The rate defaults to 1. `map.at(t)` returns `localTime + (t - sourceTime) * rate`, including times before the anchor. `map.withRate(t, rate)` returns a new immutable segment continuous at t. Zero freezes time and negative rates reverse it. Retain older segments when converting events from before a rate change. Neither mapping changes a simulation, an audio node or the system clock.

<!-- playground: clock-mapping -->

```ts verify
import { TimeMapping } from "@simpludify/runtime";

const animation = new TimeMapping({ sourceTime: 10, localTime: 0 });
const slow = animation.withRate(12, 0.5);
const frozen = slow.withRate(14, 0);
console.log(slow.at(13), frozen.at(20)); // 2.5, 3
```

The existing `controls.events` list exposes optional `time` on each Button transition. Web keyboard, mouse and virtual button events use monotonic seconds from `event.timeStamp / 1000`. Keyboard, mouse and Action sources accept a finite timestamp as the third argument to `set`. Use the same clock origin for all inputs you compare. Edges keep delivery order, even if timestamps tie or arrive out of order. Only a change to the combined Button state emits an edge. A press shared by two sources keeps the first press and final release times. The controller captures these events once per step. Source clearing, untimed adapters and replay may omit the time. `frame()` keeps its original portable format. Record a separate local timeline for replay logic that requires sub-frame precision.

With a ready audio handle, call `game.audio.play(handle, { offset: 1.5, delay: 0.25, duration: 2 })`. The offset and delay default to zero and must be finite and nonnegative. Duration is an optional positive finite budget of buffer seconds, including wraps of a looping buffer. A non-looping buffer ends at its natural end if that comes first. An offset at or past the end finishes a non-looping voice and wraps a looping voice. The delay starts when both the asset and the unlocked device are ready. The voice is playing once scheduled. A pause preserves the remaining delay and playing budget. Invalid parameters throw before a voice is retained or replaced.

Pass a fixed `playbackRate` to `game.audio.play` (default 1). The rate must stay positive and finite when converted to float32. Invalid values throw before retaining or replacing a voice. Both pitch and the rate of the unwrapped timeline change. Offset and duration count buffer seconds, while delay and fades count playing-clock seconds. For example, `{ playbackRate: 0.5, duration: 2, fadeOut: 1 }` plays two seconds of a sufficiently long buffer over four seconds and fades during the last second. Pauses preserve the remaining source position and budget.

Use `fadeIn` and `fadeOut` for optional linear ramps in nonnegative, finite seconds. Both default to zero. Each ramp is independent of the voice volume. Overlapping ramps shorten proportionally. Pausing preserves progress, including a pending delay. The fade ends at the earliest applicable limit (buffer end, fixed endpoint or playback budget). A loop without a duration has no scheduled fade-out until looping is disabled. Explicit stops are immediate.

`await voice.scheduled` resolves with the first mapping on scheduling, or undefined if the voice terminates first. Unlock audio from a user gesture. Waiting for this promise before unlocking can leave a pending voice waiting indefinitely. `voice.timeline` gives a fresh snapshot only while a source is scheduled on a running device. Project a timed edge with `mapping.at(edge.time)` after checking both values. The result includes the offset, can precede it during the delay and advances across loops without wrapping. Refresh after a pause or device interruption. A saved mapping extrapolates outside its segment. Web prefers recent output timestamps and otherwise samples the audio and performance clocks together. This fallback cannot compensate for every device's output latency.

## Play a generated sound from an icon button

Press the button to hear a short click. Create the buffer once and reuse it for each press.

```ts verify
import {
  CanvasButton,
  CanvasColumn,
  Game,
  type PcmSource,
} from "@simpludify/web";

const game = new Game();
const samples = new Float32Array(640);
for (let i = 0; i < samples.length; i++) {
  samples[i] = 0.25 * Math.sin(i * 0.19) * Math.exp(-i / 96);
}
const source: PcmSource = { sampleRate: 32000, channels: [samples] };
const click = game.assets.createPcm(source);
const button = CanvasButton({ text: "▶", accessibleName: "Play click" }, () => {
  game.audio.play(click, { group: "effects" });
});
game.canvasUI(CanvasColumn([button], { padding: 32 }));
await game.run();
```
