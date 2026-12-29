# Simpludify

**Simpludify 0.11.0** · [互換性](docs/ja/compatibility.md) · [Compatibility](docs/en/compatibility.md) · [パッケージ構成](docs/ja/specs/packages.md) · [最初のゲーム](docs/ja/getting-started.md) · [Packages](docs/en/specs/packages.md) · [First game](docs/en/getting-started.md)

[ブラウザで試す](https://github.oz-coden.com/Simpludify/playground.html) · [Open the TypeScript Playground](https://github.oz-coden.com/Simpludify/en/playground.html)

Grid 0.2.0 では `tryGet` で盤面の外側を安全に読み、`some`、`every`、`find` で条件に合うマスを検索できます。[Grid の検索を試す](https://github.oz-coden.com/Simpludify/playground.html?example=guides%2Fgrid-queries) · [盤面の描画と入力](https://github.oz-coden.com/Simpludify/playground.html?example=api-grid-view)

Try [Grid queries](https://github.oz-coden.com/Simpludify/en/playground.html?example=en%2Fgrid-queries) or [shape presets and tile picking](https://github.oz-coden.com/Simpludify/en/playground.html?example=en%2Fapi-grid-view) in the browser. Install [Web 0.10.0](https://www.npmjs.com/package/@simpludify/web/v/0.10.0) from npm or run the examples from this checkout.

[パッケージ別の仕様とコード例](docs/ja/specs/packages.md)では、経路探索、ステップ制御、履歴、保存、入力検証、通信、セッションの7機能と Web の画面制御を紹介しています。

Use [pathfinding, simulation, history, persistence, validation, networking and sessions](docs/en/specs/packages.md) independently or through Runtime. Web adds optional fullscreen, orientation requests, safe areas and responsive layout notifications.

[![Core](https://img.shields.io/npm/v/@simpludify/core?label=core)](https://www.npmjs.com/package/@simpludify/core)
[![Runtime](https://img.shields.io/npm/v/@simpludify/runtime?label=runtime)](https://www.npmjs.com/package/@simpludify/runtime)
[![Web](https://img.shields.io/npm/v/@simpludify/web?label=web)](https://www.npmjs.com/package/@simpludify/web)
[![CI](https://github.com/oz-coden/Simpludify/actions/workflows/ci.yml/badge.svg)](https://github.com/oz-coden/Simpludify/actions/workflows/ci.yml)
[![Downloads](https://img.shields.io/npm/dm/@simpludify/web?label=downloads%2Fmonth)](https://www.npmjs.com/package/@simpludify/web)
[![License](https://img.shields.io/github/license/oz-coden/Simpludify)](https://github.com/oz-coden/Simpludify/blob/main/LICENSE)
[![Stars](https://img.shields.io/github/stars/oz-coden/Simpludify)](https://github.com/oz-coden/Simpludify/stargazers)

[公式ドキュメント・サンプル](https://oz-coden.github.io/Simpludify/) · [日本語ガイド](docs/ja/index.md) · [English Guide](docs/en/index.md) · [API](docs/en/api.md) · [CHANGELOG](CHANGELOG.md)

TypeScript でゲームの動作・表示・入力を定義できる実験的な 2D ゲームエンジンです。ブラウザ向けの一括導入と、必要な機能だけを使う構成に対応しています。

A code-first TypeScript 2D game engine. Create a visible character, responsive UI, and scene navigation using ordinary code and browser tooling.

[Core / Hostの責務と移植性](docs/ja/host-boundary.md) · [作業報告・検証結果](docs/work-reports/README.md) · [変更履歴](CHANGELOG.md)

**Status: experimental Web engine with a composition-based Core.** The API can change before a stable release. Electron/Tauri/Android packaging is pending. The npm release includes Core and Web 0.10.0, Graphics, Spatial, Grid and Time 0.2.0, Input, UI and Tilemap 0.2.1, Collision World 0.1.4, Animation, Character and Pointer 0.1.3, four packages at 0.1.2, three at 0.1.1 and seven at 0.1.0.

v0.4.0 で `GameOptions.onError` を廃止しました。起動前に `game.logger.subscribe()` で診断を受け取ってください。詳しくは[変更履歴](CHANGELOG.md)を参照してください。

Version 0.4.0 removes `GameOptions.onError`. Subscribe to `game.logger` before startup. See the [changelog](CHANGELOG.md) for migration details.

## Choose an entry point

最小構成は `@simpludify/core`、入力・乱数・リプレイを備えた標準構成は `@simpludify/runtime`、ブラウザゲームは `@simpludify/web` を使います。旧 Core の一括 import は Runtime に移します。[最小構成と標準構成の実行例](docs/ja/specs/packages.md)を参照してください。

In the development snapshot, use `@simpludify/core` for a minimal engine, `@simpludify/runtime` for the standard portable SDK and `@simpludify/web` for browser games. To migrate aggregate Core 0.10 imports, switch them to Runtime. See [architecture](docs/en/architecture.md) and [移行方法](docs/ja/architecture.md).

## Quick start

In a Vite project, install Web to get the browser runtime and the portable API. Follow the [npm guide](docs/en/npm.md) for the HTML and TypeScript entry points.

```sh
npm install --save-exact @simpludify/web@0.10.0
```

For a standalone grid or random stream, run only the line you need.

```sh
npm install --save-exact @simpludify/grid@0.2.0
npm install --save-exact @simpludify/random@0.1.0
```

### Run a repository example

Use Node.js **22.12 or later** and npm. Node 24 is used by the initial CI configuration. The verified rendering path uses WebGL in a modern browser with ResizeObserver and ES2022 support; Chromium is the automated browser test target. Other browsers have not yet been verified. The pinned Pixi version can select a fallback renderer; Character startup, Triangle and Prism Raid have Canvas2D fixtures, while general fallback compatibility remains unverified.

```sh
npm ci
npm run dev -- --example character
```

Run these commands from the root of this checkout. Open **http://127.0.0.1:4173**, click the game or focus it with Tab, then use WASD. The sample HTML supplies a full-height `#app` element. The equivalent SDK code is below.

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

The browser entry imports the default stylesheet automatically. With no parent specified, the game is appended to `document.body`. Give the page and parent a height for a full-screen game; the supplied example HTML already does this. Click or Tab into the game to grant keyboard focus. The rounded placeholder character needs no image asset or visual editor. Call `game.dispose()` when removing the game from a page.

## Actors, Components and the sample game

Game objects are generic Actors composed from reusable Components. Transform, Renderable, Motion and an explicitly injected ActionMovement implement the Character preset. Typed events and simulation timers can be scoped to Scenes, Actors or Components. [Typed Action input](docs/en/specs/action-input.md) separates game controls from keyboard bindings, combines touch/program sources, retains short presses and supports runtime rebinding. Camera, Viewport, logical resolution and physical pixels are separate concepts.

```sh
npm run dev -- --example composition
```

**Beacon field** demonstrates custom Components, WASD collection, typed events, runtime spawning/removal, simulation timers, pointer-to-world conversion and zoom. The same collection logic also runs in a headless test. See [API and migration notes](docs/en/api.md) · [APIリファレンス](docs/ja/api.md) for low-level extension APIs and changes to the experimental storage/renderer contracts.

```sh
npm run dev -- --example signal-run
```

**[Signal Run](examples/signal-run/README.md)** is a complete short game: collect six signals before the timer expires, avoid hazards, track HP, pause, restart and replay. It exercises circle/rotated-box Trigger and Solid contacts, independent keyboard/touch input, typed state events and live visual properties. The same round logic runs without a browser. Blue walls use inverse-mass position correction; items and hazards remain nonblocking Triggers. Camera tracking follows the player within world bounds when zoomed. The solver does not simulate rigid-body forces or continuous collisions.

```sh
npm run dev -- --example blockfall
```

**[Blockfall](examples/blockfall/README.md)** is a complete falling-block puzzle with a 10×20 grid, seven-piece bags, rotation and simple kicks, line scoring, levels, hold, ghost, pause and restart. Keyboard and touch controls share the same model. Integer grid rules and seeded headless tests remain game code; Actor/Renderable supply presentation without Collider physics. The sample guide documents its rotation, lock-delay and scoring rules.

```sh
npm run dev -- --example prism-raid
```

**[Prism Raid](examples/prism-raid/README.md)** uses Triangle ships, circle Trigger approximations, twin shots and three enemy waves. It supports keyboard/touch movement and continuous fire, HP/invulnerability, pause, restart and an input-only autopilot. Game rules run headlessly; [API usability and validation](./docs/archive/shooter-validation.md) records concrete findings and measurement limits.

## Sprite sheets and animation

```sh
npm run dev -- --example sprites
```

[Sprite garden](examples/sprites/README.md) demonstrates SpriteSheet frames, typed SpriteAnimation clips, WASD idle/walk switching, shared images and independent playback. See [the sprite API contracts](docs/en/specs/sprites.md).

## Tilemap terrain

```sh
npm run dev -- --example tilemap
```

[Tile trail](examples/tilemap/README.md) places copied Grid/row data with SpriteSheet frames, independent layers, camera follow and live cell edits. [Tilemap contracts](docs/en/specs/tilemap.md) and [measured limits](./docs/benchmarks/tilemap-performance.md) describe the finite-map foundation. Optional [Tilemap collision](docs/en/specs/tilemap-collision.md) adds typed cell contacts, Solid walls and Trigger terrain through the same CollisionWorld.

## Tile geometry

```sh
npm run dev -- --example tile-geometry
```

[Tile geometry lab](examples/tile-geometry/README.md) compares square, diamond (source checkout), triangle and both axial hex orientations, with pointer painting, neighbor highlights and Camera controls. [GeometryTilemap](docs/en/specs/tile-geometry.md) draws real polygon color fills and supports local cell updates; `Shape.Hexagon` is also available for ordinary Actors. Polygon image masks and polygon Colliders are not included.

## Canvas UI and Pointer input

```sh
npm run dev -- --example canvas-ui
```

The **Settings lab** builds sound/grid checkboxes, volume/speed sliders, difficulty Select, player-name TextInput, synchronized volume NumberInput and Apply/Reset using [standard Canvas value controls](docs/en/specs/canvas-controls.md). [Native editing contracts](docs/en/specs/text-input-design.md) explain draft/commit behavior and unverified OS IME/mobile targets.

The **UI list lab** in Canvas trail builds dynamic lists with `@simpludify/ui`, including touch/mouse dragging, per-viewport inertia, draggable overlay bars, nested content and live policy switches. It is shared with headless tests; [scroll contracts](docs/en/specs/scrolling.md) define ownership and limits.

[Canvas trail](examples/canvas-ui/README.md) combines Action keyboard/touch input, Canvas title/HUD/buttons, a bounded Flex layout, SpriteAnimation, Tilemap collision, Pause and Scene recreation. [Canvas UI contracts](docs/en/specs/canvas-ui.md) explain screen coordinates, fixed pointer ownership, native keyboard mirrors and how the existing DOM UI remains available.

## Create a separate game workspace

From the initialized repository, run the following commands. The destination must be new and outside this repository.

```sh
npm run create -- ../my-game
cd ../my-game
npm install
npm run dev
```

Edit `main.ts`. The project includes Vite tooling and local SDK archives under `.sdk/`. Keep the archives and the generated lockfile together. See [npm and Vite](docs/en/npm.md) or [npm導入ガイド](docs/ja/npm.md).

To use selected modules in a minimal ESM project, run `npm run create -- ../logic --packages gameplay,animation`. This includes the selected archives and their dependencies. See the [module-only example](docs/en/specs/packages.md).

## Commands

| Command                                             | Purpose                                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                       | Start the UI/scenes example on localhost:4173                                                                 |
| `npm run check`                                     | Strict typechecking, DOM-free SDK check, lint/format, boundary/file validation, dependency license validation |
| `npm test`                                          | Node-only unit and CLI contract tests                                                                         |
| `npm run test:build:game`                           | Build and smoke-test Signal Run under `/Simpludify/` at both viewport sizes                                   |
| `npm run test:build`                                | Build and smoke-test production output under `/Simpludify/` at two viewport sizes                             |
| `npm run test:browser`                              | Playwright integration tests at two viewport sizes                                                            |
| `npm run build -- --target web`                     | Static Web output in `dist/`, including dependency notices and inventory                                      |
| `npm run build -- --target web --example character` | Build the minimal example                                                                                     |
| `npm run doctor -- --json`                          | Machine-readable tooling diagnostics                                                                          |
| `npm run bench`                                     | Runtime, collision and grid budgets with [local comparisons](docs/benchmarks/performance.md)                  |
| `npm run bench:browser`                             | Browser workload measurements as JSON                                                                         |
| `npm run bench:practical`                           | Contact workloads, accelerated sessions and forced-GC disposal observations                                   |
| `npm run bench:response`                            | Trigger/Solid costs, pair churn and memory; browser mode separates simulation and draw CPU                    |
| `npm run licenses -- --out dist`                    | Regenerate dependency notices/inventory                                                                       |
| `npm run format`                                    | Apply Biome formatting and safe lint fixes                                                                    |

Before running browser tests for the first time:

```sh
npx playwright install --with-deps chromium
npm run test:browser
```

On a machine with an existing compatible Chromium binary, `CHROMIUM_PATH` can select it. CI installs the Playwright-pinned version. A finite CLI command supports `--json`, for example `node scripts/cli.mjs check --json` or `node scripts/cli.mjs test --json`. Exit codes: **0** success, **1** validation/build/runtime command failure, **2** invalid arguments or unsupported target. The persistent development server uses text logging.

## Static hosting

```sh
npm run build -- --target web --base /Simpludify/
```

Upload **all files in `dist/`**, including `LICENSE.txt`, `THIRD-PARTY-NOTICES.txt` and `sbom.json`, to the static host. The default base is `./`; use an explicit base for GitHub Pages project paths. Put images and local fonts in the selected example's `public/` directory, or import assets through Vite. For subpath-safe public assets use `import.meta.env.BASE_URL + 'player.svg'`. No cloud service or AI provider is required at runtime. Hosting is not enabled automatically.

## Official site development

```sh
npm run site:build -- --base /Simpludify/
npm run site:check
npm run site:serve
```

This integrates documentation and all browser examples into `site-dist/`, independently of the existing game-only `dist/`. Use `--base /` for root/custom-domain hosting. `npm run test:site` validates production pages, gallery controls and cleanup at desktop/narrow sizes. [Site build, deployment and validation](./docs/archive/site-validation.md) explains Pages Actions and language coverage. No domain or DNS settings are changed by the build.

The [Playground](apps/playground/README.md) is a private workspace. Run `npm test --workspace=simpludify-playground` for the compiler and staging tests. After building the site, run `npm run test:playground` with Playwright Chromium to exercise the editor and all TypeScript examples. With `SITE_URL` set to a deployed site root ending in `/`, the same command runs the editor workflow against that deployment.

## Documentation

- [English onboarding and guide index](docs/en/index.md) · [日本語ガイド](docs/ja/index.md)
- [Gamepad/source contracts](docs/en/specs/gamepads.md) · [two-player unified input lab](examples/unified-input/README.md)

- [Fixed-size Grid data and placement example](docs/en/specs/grid.md)
- [Live rendering, shared images and readiness](docs/en/specs/rendering.md)
- [Movement composition and sprint](docs/en/specs/movement.md)
- [Tween and animation: Scene clocks, Actor/UI adapters and Slider display values](docs/en/specs/tween.md)
- [Random, Replay and fixed steps](docs/en/specs/replay.md)
- [API and defaults](docs/en/api.md)
- [Architecture and lifecycle decisions](docs/en/architecture.md)
- [Tilemap collision API and lifetime](docs/en/specs/tilemap-collision.md)
- [Collision design review (historical evidence)](./docs/archive/collision-review/README.md)
- [Performance methodology and recorded limitations](./docs/benchmarks/performance.md)
- [Roadmap (English)](docs/en/roadmap.md) · [開発ロードマップ（日本語）](docs/ja/roadmap.md)
- [Practical game validation](./docs/archive/practical-validation.md)
- [Licensing and dependency policy](docs/en/licensing.md) · [ライセンス規約](docs/ja/licensing.md)
- [初期仕様書（アーカイブ） / Initial specification (archive)](docs/archive/initial-spec.md)
- [CHANGELOG / リリース変更履歴](CHANGELOG.md)
- [Contributor and coding-agent instructions](AGENTS.md)

## License

Original engine code and included example assets are [MIT licensed](LICENSE). Games' original code and assets do not have to use MIT. Bundled dependencies retain their own licenses; see [licensing](docs/en/licensing.md) · [ライセンス詳細](docs/ja/licensing.md).
