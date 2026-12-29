# @simpludify/web

Experimental v0.11.0 browser SDK for Simpludify, a code-first TypeScript 2D engine. APIs may change between 0.x releases. Includes Game, PixiJS rendering, browser input and Canvas/DOM UI adapters; re-exports the standard Runtime API. Runtime and PixiJS are installed as runtime dependencies, not bundled into this package.

For timed playback, `game.audio.play(handle, { offset: 1, delay: 0.25, duration: 2, fadeOut: 0.08 })` schedules a clip after the audio device and buffer are ready. Times are in seconds. Use the returned voice’s `timeline` to project live input timestamps into the buffer.

Read `voice.position` in buffer seconds and call `voice.seek(seconds)` to move the playhead. Refresh `voice.timeline` after each seek. Use `waveformPeaks(buffer, 256)` on a decoded AudioBuffer to obtain up to 256 absolute peaks without starting playback.

For generated sound effects, pass normalized samples to `game.assets.createPcm({ sampleRate: 32000, channels: [samples] })`. Each channel is a Float32Array. Play the returned handle with `game.audio.play` and release it with its owning scope.

For a local development build, follow the [source instructions](https://github.com/oz-coden/Simpludify/blob/main/docs/en/npm.md).

In the unreleased source build, set `renderMode: "event-driven"` to sleep between interactions. During playback, call `const release = game.requestContinuousFrames()` once and call `release()` when playback stops. Scene tweens wake automatically. For a small board, size the parent in CSS and set `--s-min-height: 0` on it.

In the unreleased source build, `game.audio.play(handle, { offset: 10, endAt: 15 })` keeps the end at buffer second 15 across seeks. Use `endAt` only for non-looping playback without a `duration` budget.

```sh
npm install @simpludify/web@0.11.0
npm install --save-dev vite typescript
```

```ts
import { Game, Character } from "@simpludify/web";
const parent = document.querySelector<HTMLElement>("#app");
if (!parent) throw new Error("Missing #app");
const game = new Game({ parent });
game.add(Character());
await game.run();
// Call game.dispose() when removing the game.
```

Use a browser bundler such as Vite, with an HTML module entry and a parent such as `<main id="app" style="height:100dvh"></main>`. The entry automatically imports scoped CSS. It can also be imported explicitly with `import "@simpludify/web/style.css"`. Do not configure CSS as side-effect-free. No repository CLI, example assets or global stylesheet reset is included.

ESM only, ES2022. Tooling requires Node >=22.12; Chromium/WebGL is the automated rendering target. This browser package is not a Node/SSR entry; use `@simpludify/runtime` for portable gameplay or `@simpludify/core` for a minimal simulation. Source maps embed original sources. [Complete Vite setup](https://github.oz-coden.com/Simpludify/guides/npm.html) · [Repository/API](https://github.com/oz-coden/Simpludify). MIT.
